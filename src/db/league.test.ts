import "reflect-metadata";
import { Client } from "pg";
import { DataSource, In } from "typeorm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getDb } from "@/db";
import { formatRating } from "@/rules";
import { addDays, todayIn } from "@/lib/dates";
import { getJoinView, getLeagueView, joinLevel, listLeagues, rollRounds } from "@/lib/leagues";
import { answerHit, askToHit, cancelHit, getPartnerView, setOpenToHit, withdrawAsk } from "@/lib/partners";
import { getProfile } from "@/lib/profiles";
import { rescheduleMatch } from "@/lib/reschedule";
import { recordScore, recordScoreWithRating } from "@/lib/scores";
import { Email, League, Match, Player, Round, Spot, entities } from "./entities";
import { SEEDED_OPEN_SPOTS, fillSeededSpots, seedLeagues } from "./seed-leagues";

// These tests run against a scratch database beside the local one from
// docker-compose.yml. They are skipped when that Postgres is not running.
const LOCAL = "postgres://boast:boast@localhost:54320";
const TEST_URL = process.env.TEST_DATABASE_URL ?? `${LOCAL}/boast_test`;
process.env.DATABASE_URL = TEST_URL;

async function prepare(): Promise<boolean> {
  if (process.env.TEST_DATABASE_URL) return true;
  const admin = new Client({ connectionString: `${LOCAL}/boast`, connectionTimeoutMillis: 1500 });
  try {
    await admin.connect();
    const found = await admin.query("select 1 from pg_database where datname = 'boast_test'");
    if (!found.rowCount) await admin.query("create database boast_test");
    return true;
  } catch {
    return false;
  } finally {
    await admin.end().catch(() => undefined);
  }
}

const available = await prepare();
const NORTHGATE = "northgate-box-league";
const today = todayIn("America/Toronto");

describe.skipIf(!available)("leagues in the database", () => {
  let db: DataSource;

  beforeAll(async () => {
    const setup = new DataSource({
      type: "postgres",
      url: TEST_URL,
      entities,
      dropSchema: true,
      synchronize: true,
    });
    await setup.initialize();
    await setup.destroy();
    db = await getDb();
  });

  afterAll(async () => {
    await db?.destroy();
  });

  async function reseed(asOf: string = today): Promise<void> {
    await db.query("truncate club, league, league_round, player, spot, league_match, outbox_email, hit_request");
    await seedLeagues(db, asOf);
  }

  async function newPlayer(name: string): Promise<Player> {
    return db.manager.save(db.manager.create(Player, { name, clerkUserId: `user_${name.toLowerCase()}` }));
  }

  async function currentRound(slug: string): Promise<Round> {
    const league = await db.manager.findOneOrFail(League, { where: { slug } });
    return db.manager.findOneOrFail(Round, { where: { leagueId: league.id, status: "current" } });
  }

  async function matchBetween(roundId: string, level: number, a: number, b: number): Promise<Match> {
    return db.manager.findOneOrFail(Match, { where: { roundId, level, spotA: a, spotB: b } });
  }

  it("seeds six leagues, each with a finished, a current and an upcoming round", async () => {
    await reseed();
    const leagues = await db.manager.find(League);
    expect(leagues).toHaveLength(6);

    for (const league of leagues) {
      const rounds = await db.manager.find(Round, { where: { leagueId: league.id }, order: { number: "ASC" } });
      expect(rounds.filter((r) => r.status === "current")).toHaveLength(1);
      expect(rounds.filter((r) => r.status === "upcoming")).toHaveLength(1);
      expect(rounds.filter((r) => r.status === "finished").length).toBeGreaterThanOrEqual(1);

      const current = rounds.find((r) => r.status === "current") as Round;
      expect(current.nights[current.nights.length - 1] >= today).toBe(true);
      const spots = await db.manager.find(Spot, { where: { roundId: current.id } });
      expect(spots).toHaveLength(36);
      expect(spots.filter((s) => !s.playerId)).toHaveLength(SEEDED_OPEN_SPOTS[league.slug]);
    }

    const cards = await listLeagues(null);
    expect(cards.find((c) => c.slug === NORTHGATE)).toMatchObject({ round: 2, week: 4, weeks: 5, spotsLeft: 7 });
    // a database seeded this way has nothing left to fill
    expect(await fillSeededSpots(db)).toBe(0);
  });

  it("gives a new member a match on the current match night in every level with a spot", async () => {
    await reseed();
    let checked = 0;
    for (const card of await listLeagues(null)) {
      const join = await getJoinView(card.slug, "00000000-0000-4000-8000-000000000000");
      for (const row of join?.levels ?? []) {
        if (row.spotsLeft === 0) continue;
        const member = await newPlayer(`New${checked}`);
        expect(await joinLevel(card.slug, row.level, member.id)).toEqual({ ok: true, level: row.level });
        const view = await getLeagueView(card.slug, member.id, {});
        const tonight = view?.matches.find((m) => m.date === card.nextNight);
        expect(tonight?.opponent, `${card.name} level ${row.level}`).toBeTruthy();
        checked += 1;
      }
    }
    expect(checked).toBeGreaterThan(10);
  });

  it("gives a new member the open spot and every match in the level", async () => {
    await reseed();
    const ana = await newPlayer("Ana");

    expect(await joinLevel(NORTHGATE, 1, ana.id)).toEqual({
      ok: false,
      error: "Level 1 is now full. Pick another level.",
    });
    expect(await joinLevel(NORTHGATE, 2, ana.id)).toEqual({ ok: true, level: 2 });
    // joining again does not take a second spot
    expect(await joinLevel(NORTHGATE, 4, ana.id)).toEqual({ ok: true, level: 2 });

    const view = await getLeagueView(NORTHGATE, ana.id, {});
    expect(view?.me).toMatchObject({ level: 2, position: 1 });
    expect(view?.matches.map((m) => m.opponent)).toEqual([
      "Sam Whitfield",
      "Kenji Mori",
      "Priya Nair",
      "Hannah Clarke",
      "Omar Haddad",
    ]);
    // weeks before the join date can still be played
    expect(view?.matches.filter((m) => m.catchUp)).toHaveLength(3);
    expect(view?.standings.map((row) => [row.name, row.gamesWon])).toEqual([
      ["Sam Whitfield", 6],
      ["Kenji Mori", 6],
      ["Priya Nair", 5],
      ["Hannah Clarke", 5],
      ["Omar Haddad", 3],
      ["Ana", 0],
    ]);
  });

  it("lets only one of two players take the last spot in a level", async () => {
    await reseed();
    const [ana, ben] = await Promise.all([newPlayer("Ana"), newPlayer("Ben")]);
    const results = await Promise.all([joinLevel(NORTHGATE, 2, ana.id), joinLevel(NORTHGATE, 2, ben.id)]);

    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.find((r) => !r.ok)).toEqual({ ok: false, error: "Level 2 is now full. Pick another level." });
    const round = await currentRound(NORTHGATE);
    expect(await db.manager.count(Spot, { where: { roundId: round.id, level: 2, playerId: In([ana.id, ben.id]) } })).toBe(1);
  });

  it("checks, saves and changes a score, for the two players only", async () => {
    await reseed();
    const [ana, ben] = await Promise.all([newPlayer("Ana"), newPlayer("Ben")]);
    await joinLevel(NORTHGATE, 2, ana.id);
    const round = await currentRound(NORTHGATE);
    const match = await matchBetween(round.id, 2, 1, 6);

    expect(
      await recordScore(ana.id, { matchId: match.id, mode: "played", games: [[11, 10], [null, null], [null, null], [null, null], [null, null]] }),
    ).toEqual({ ok: false, error: "Game 1 can't end 11–10. A game is won by 2 points." });

    const games = [[11, 7], [9, 11], [11, 5], [12, 10], [null, null]] as [number | null, number | null][];
    expect(await recordScore(ben.id, { matchId: match.id, mode: "played", games })).toEqual({
      ok: false,
      error: "Only the two players in a match can enter its score.",
    });
    expect(await recordScore(ana.id, { matchId: match.id, mode: "played", games })).toEqual({
      ok: true,
      message: "Score saved. You beat Omar Haddad 3–1.",
    });

    let view = await getLeagueView(NORTHGATE, ana.id, {});
    expect(view?.standings.find((row) => row.isMe)).toMatchObject({ played: 1, gamesWon: 3 });
    expect(view?.matches[4]).toMatchObject({ outcome: "played", mine: 3, theirs: 1, enteredBy: "You" });

    const reversed = games.map(([a, b]) => [b, a]) as [number | null, number | null][];
    expect(await recordScore(ana.id, { matchId: match.id, mode: "played", games: reversed })).toEqual({
      ok: true,
      message: "Score changed. You lost to Omar Haddad 1–3.",
    });
    view = await getLeagueView(NORTHGATE, ana.id, {});
    expect(view?.standings.find((row) => row.isMe)).toMatchObject({ played: 1, gamesWon: 1 });
  });

  it("records a walkover as final or for now", async () => {
    await reseed();
    const ana = await newPlayer("Ana");
    await joinLevel(NORTHGATE, 2, ana.id);
    const round = await currentRound(NORTHGATE);
    const match = await matchBetween(round.id, 2, 1, 6);

    expect(await recordScore(ana.id, { matchId: match.id, mode: "walkover", absent: "opponent", reason: "cancelled" })).toEqual({
      ok: true,
      message: "Walkover saved. You get a 3–0 against Omar Haddad for now.",
    });
    expect(await db.manager.findOneOrFail(Match, { where: { id: match.id } })).toMatchObject({
      outcome: "walkover_provisional",
      gamesA: 3,
      gamesB: 0,
    });

    expect(await recordScore(ana.id, { matchId: match.id, mode: "walkover", absent: "me", reason: "no_show" })).toEqual({
      ok: true,
      message: "Walkover saved. Omar Haddad gets a 3–0.",
    });
    expect(await db.manager.findOneOrFail(Match, { where: { id: match.id } })).toMatchObject({
      outcome: "walkover_final",
      gamesA: 0,
      gamesB: 3,
    });
  });

  it("moves both ratings when a score or a walkover is saved or changed", async () => {
    await reseed();
    const ana = await newPlayer("Ana");
    await joinLevel(NORTHGATE, 2, ana.id);
    const round = await currentRound(NORTHGATE);
    const match = await matchBetween(round.id, 2, 1, 6);
    const omarId = (await db.manager.findOneOrFail(Spot, { where: { roundId: round.id, level: 2, position: 6 } })).playerId as string;

    const before = await getProfile(ana.id);
    const omarBefore = await getProfile(omarId);
    expect(before).toMatchObject({ rating: 450, rated: 0, provisional: true });
    expect(before?.leagues[0]).toMatchObject({ level: 2, place: 6, inLevel: 6 });

    const win = [[11, 7], [11, 5], [11, 9], [null, null], [null, null]] as [number | null, number | null][];
    const saved = await recordScoreWithRating(ana.id, { matchId: match.id, mode: "played", games: win });
    const after = await getProfile(ana.id);
    const omarAfter = await getProfile(omarId);
    expect(after?.rating).toBeGreaterThan(450);
    expect(saved).toEqual({
      ok: true,
      message: `Score saved. You beat Omar Haddad 3–0. Your rating: 4.50 → ${formatRating(after?.rating ?? 0)}.`,
    });
    expect((after?.rating ?? 0) - 450).toBe((omarBefore?.rating ?? 0) - (omarAfter?.rating ?? 0));
    expect(after?.matches[0]).toMatchObject({ mine: 3, theirs: 0, change: (after?.rating ?? 0) - 450 });
    expect(after?.matches[0].opponent).toMatchObject({ name: "Omar Haddad", illustrated: true });
    expect(after?.player).toMatchObject({ name: "Ana", illustrated: false });
    expect(after?.record).toEqual({ won: 1, lost: 0, gamesWon: 3, gamesLost: 0 });
    // head-to-head is from the viewer's side, and absent on your own profile or when signed out
    expect((await getProfile(omarId, ana.id))?.headToHead).toMatchObject({ won: 1, lost: 0, gamesWon: 3, gamesLost: 0, next: null });
    expect((await getProfile(ana.id, omarId))?.headToHead).toMatchObject({ won: 0, lost: 1, gamesWon: 0, gamesLost: 3 });
    expect((await getProfile(ana.id, ana.id))?.headToHead).toBeNull();
    expect((await getProfile(omarId))?.headToHead).toBeNull();

    const loss = win.map(([a, b]) => [b, a]) as [number | null, number | null][];
    await recordScoreWithRating(ana.id, { matchId: match.id, mode: "played", games: loss });
    expect((await getProfile(ana.id))?.rating).toBeLessThan(450);

    // a walkover is a 3–0 like any other, so it rates the same as the 3–0 win above
    const walkover = await recordScoreWithRating(ana.id, { matchId: match.id, mode: "walkover", absent: "opponent", reason: "no_show" });
    const afterWalkover = await getProfile(ana.id);
    expect(afterWalkover?.rating).toBe(after?.rating);
    expect(afterWalkover?.rated).toBe(1);
    expect(walkover.ok && walkover.message.startsWith("Walkover saved. You get a 3–0 against Omar Haddad.")).toBe(true);
  });

  it("moves a match for its two players only, inside the round, and queues an email to both", async () => {
    await reseed();
    const [ana, ben] = await Promise.all([newPlayer("Ana"), newPlayer("Ben")]);
    await joinLevel(NORTHGATE, 2, ana.id);
    const round = await currentRound(NORTHGATE);
    const lastNight = round.nights[round.nights.length - 1];
    const match = await matchBetween(round.id, 2, 1, 6);
    const original = match.playedOn;
    const moveTo = addDays(lastNight, -1);

    expect(await rescheduleMatch(ben.id, { matchId: match.id, date: moveTo, time: "19:00" })).toEqual({
      ok: false,
      error: "Only the two players in a match can move it.",
    });
    expect((await rescheduleMatch(ana.id, { matchId: match.id, date: addDays(today, -1), time: "19:00" })).ok).toBe(false);
    expect((await rescheduleMatch(ana.id, { matchId: match.id, date: addDays(lastNight, 1), time: "19:00" })).ok).toBe(false);

    const moved = await rescheduleMatch(ana.id, { matchId: match.id, date: moveTo, time: "19:00" });
    expect(moved.ok && moved.message.endsWith("We sent an updated calendar invite.")).toBe(true);
    expect(await db.manager.findOneOrFail(Match, { where: { id: match.id } })).toMatchObject({
      playedOn: moveTo,
      startTime: "19:00",
      rescheduledFrom: original,
    });
    const view = await getLeagueView(NORTHGATE, ana.id, {});
    expect(view?.matches.find((m) => m.id === match.id)).toMatchObject({ date: moveTo, rescheduledFrom: original });

    const emails = await db.manager.find(Email, { where: { matchId: match.id } });
    expect(emails).toHaveLength(2);
    expect(emails.map((e) => e.sentAt)).toEqual([null, null]);
    expect(emails.find((e) => e.playerId === ana.id)?.body).toContain("You moved your Northgate Box League match against Omar Haddad.");
    expect(emails.find((e) => e.playerId !== ana.id)?.body).toContain("Ana moved your Northgate Box League match against Ana.");

    // moving it again keeps the first date as the original, and a scored match cannot move
    await rescheduleMatch(ana.id, { matchId: match.id, date: moveTo, time: "20:00" });
    expect((await db.manager.findOneOrFail(Match, { where: { id: match.id } })).rescheduledFrom).toBe(original);
    await recordScore(ana.id, { matchId: match.id, mode: "walkover", absent: "opponent", reason: "no_show" });
    expect(await rescheduleMatch(ana.id, { matchId: match.id, date: moveTo, time: "18:00" })).toEqual({
      ok: false,
      error: "This match already has a score, so it can't be moved.",
    });
  });

  it("lists open players in the same city by rating, and carries one ask to one answer", async () => {
    await reseed();
    const [ana, ben] = await Promise.all([newPlayer("Ana"), newPlayer("Ben")]);
    expect((await getPartnerView(ana.id)).inLeague).toBe(false);

    // both start on Level 4's rating, so each is the other's closest match
    await joinLevel(NORTHGATE, 4, ana.id);
    await joinLevel(NORTHGATE, 4, ben.id);
    const view = await getPartnerView(ana.id);
    expect(view.inLeague).toBe(true);
    expect(view.partners.length).toBeGreaterThan(3);
    // closest rating first, never the viewer, and nobody from a Montreal club
    const gaps = view.partners.map((p) => Math.abs(p.gap));
    expect(gaps).toEqual([...gaps].sort((x, y) => x - y));
    expect(view.partners.some((p) => p.face.id === ana.id)).toBe(false);
    expect(view.partners.some((p) => ["Elmwood Community Centre", "Campus Sports Centre"].includes(p.club))).toBe(false);
    expect(view.partners.some((p) => p.face.id === ben.id)).toBe(false);
    // the list covers every rating, not only players close to the viewer
    expect(Math.max(...gaps)).toBeGreaterThan(50);
    // three recommendations, and none is a worse fit than a player left out of them
    expect(view.recommended).toHaveLength(3);
    const fit = (p: { gap: number; sameClub: boolean }) => Math.abs(p.gap) + (p.sameClub ? 0 : 25);
    const worstPicked = Math.max(...view.recommended.map(fit));
    expect(view.partners.filter((p) => !view.recommended.includes(p)).every((p) => fit(p) >= worstPicked)).toBe(true);

    const tomorrow = addDays(today, 1);
    expect((await askToHit(ana.id, { toId: ben.id, date: tomorrow, time: "19:00", note: "" })).ok).toBe(false);
    expect(await setOpenToHit(ben.id, true, "Thu evenings")).toEqual({ ok: true, message: "You are open to a hit." });
    expect((await getPartnerView(ana.id)).partners.find((p) => p.face.id === ben.id)).toMatchObject({ note: "Thu evenings", asked: false });

    expect((await askToHit(ana.id, { toId: ben.id, date: addDays(today, -1), time: "19:00", note: "" })).ok).toBe(false);
    expect((await askToHit(ana.id, { toId: ben.id, date: tomorrow, time: "19:00", note: "Court 3" })).ok).toBe(true);
    expect(await askToHit(ana.id, { toId: ben.id, date: tomorrow, time: "20:00", note: "" })).toEqual({
      ok: false,
      error: "You already have an ask waiting with Ben.",
    });

    const incoming = (await getPartnerView(ben.id)).incoming;
    expect(incoming).toHaveLength(1);
    expect(incoming[0]).toMatchObject({ date: tomorrow, time: "19:00", note: "Court 3", status: "pending" });
    expect(incoming[0].other.name).toBe("Ana");
    expect((await getPartnerView(ana.id)).outgoing[0]).toMatchObject({ status: "pending" });

    // only the player who was asked can answer, and only once
    expect((await answerHit(ana.id, incoming[0].id, true)).ok).toBe(false);
    expect((await answerHit(ben.id, incoming[0].id, true)).ok).toBe(true);
    expect((await answerHit(ben.id, incoming[0].id, false)).ok).toBe(false);
    expect((await getPartnerView(ana.id)).arranged).toHaveLength(1);
    expect((await getPartnerView(ben.id)).arranged[0].other.name).toBe("Ana");
    expect((await getPartnerView(ben.id)).incoming).toHaveLength(0);

    // either player can cancel an arranged hit; an outsider cannot
    const arranged = (await getPartnerView(ben.id)).arranged[0];
    const cy = await newPlayer("Cy");
    expect((await cancelHit(cy.id, arranged.id)).ok).toBe(false);
    expect(await cancelHit(ben.id, arranged.id)).toEqual({ ok: true, message: "Hit with Ana cancelled." });
    expect((await getPartnerView(ana.id)).arranged).toHaveLength(0);
    expect((await getPartnerView(ana.id)).outgoing[0]).toMatchObject({ status: "cancelled" });

    // only the sender can withdraw an ask, and only while it is waiting
    expect((await askToHit(ana.id, { toId: ben.id, date: tomorrow, time: "18:00", note: "" })).ok).toBe(true);
    const waitingAsk = (await getPartnerView(ben.id)).incoming[0];
    expect((await withdrawAsk(ben.id, waitingAsk.id)).ok).toBe(false);
    expect(await withdrawAsk(ana.id, waitingAsk.id)).toEqual({ ok: true, message: "Ask withdrawn." });
    expect((await getPartnerView(ben.id)).incoming).toHaveLength(0);
    expect((await withdrawAsk(ana.id, waitingAsk.id)).ok).toBe(false);
  });

  it("ends rounds whose last night has passed and draws the next one", async () => {
    // seeded as it stood ten weeks ago, so every league has rounds to close
    await reseed(addDays(today, -70));
    const ana = await newPlayer("Ana");
    await joinLevel(NORTHGATE, 2, ana.id);
    const before = await currentRound(NORTHGATE);
    const matchToRefuse = await matchBetween(before.id, 2, 1, 6);

    await rollRounds();

    for (const league of await db.manager.find(League)) {
      const rounds = await db.manager.find(Round, { where: { leagueId: league.id }, order: { number: "ASC" } });
      const current = rounds.filter((r) => r.status === "current");
      expect(current).toHaveLength(1);
      expect(rounds.filter((r) => r.status === "upcoming")).toHaveLength(1);
      expect(current[0].nights[current[0].nights.length - 1] >= today).toBe(true);
      expect(await db.manager.count(Match, { where: { roundId: current[0].id } })).toBe(90);
    }

    // the round that was open is now finished, with places and movements
    const closed = await db.manager.findOneOrFail(Round, { where: { id: before.id } });
    expect(closed.status).toBe("finished");
    const closedSpots = await db.manager.find(Spot, { where: { roundId: closed.id } });
    expect(closedSpots.filter((s) => s.playerId).every((s) => s.finalPlace !== null && s.movement !== null)).toBe(true);

    // unplayed matches between two players became "no game"
    const held = new Set(closedSpots.filter((s) => s.playerId).map((s) => `${s.level}:${s.position}`));
    const closedMatches = await db.manager.find(Match, { where: { roundId: closed.id } });
    const on = closedMatches.filter((m) => held.has(`${m.level}:${m.spotA}`) && held.has(`${m.level}:${m.spotB}`));
    expect(on.every((m) => m.outcome !== null)).toBe(true);
    expect(on.some((m) => m.outcome === "no_game")).toBe(true);

    // top of Level 3 plays in Level 2 next round, bottom of Level 2 in Level 3
    const next = await db.manager.findOneOrFail(Round, { where: { leagueId: closed.leagueId, number: closed.number + 1 } });
    const nextSpots = await db.manager.find(Spot, { where: { roundId: next.id } });
    const levelOf = (playerId: string | null) => nextSpots.find((s) => s.playerId === playerId)?.level;
    const top3 = closedSpots.find((s) => s.level === 3 && s.finalPlace === 1) as Spot;
    expect(top3.movement).toBe("up");
    expect(levelOf(top3.playerId)).toBe(2);
    const level2 = closedSpots.filter((s) => s.level === 2 && s.playerId);
    const bottom2 = level2.find((s) => s.finalPlace === level2.length) as Spot;
    expect(bottom2.movement).toBe("down");
    expect(levelOf(bottom2.playerId)).toBe(3);

    // a member keeps a spot in the new round, and a finished round takes no more scores
    expect(levelOf(ana.id)).toBeDefined();
    expect(await recordScore(ana.id, { matchId: matchToRefuse.id, mode: "walkover", absent: "opponent", reason: "no_show" })).toEqual({
      ok: false,
      error: `Round ${closed.number} has ended. Its scores can't be changed.`,
    });
  });
});
