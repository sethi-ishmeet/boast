import { In } from "typeorm";
import { getDb } from "@/db";
import { Club, League, Match, Round, Spot } from "@/db/entities";
import { closeCurrentRound, matchIsOn, spotKey } from "@/db/rounds";
import { getRuleSet, isRoundOver } from "@/rules";
import { todayIn } from "./dates";

export type LeagueCard = {
  slug: string;
  name: string;
  club: string;
  area: string;
  matchDay: number;
  startTime: string;
  round: number;
  week: number;
  weeks: number;
  spotsLeft: number;
  nextNight: string;
  joinedLevel: number | null;
};

export type MyLeague = { slug: string; name: string; level: number; toEnter: number };

export function weekOf(nights: string[], today: string): number {
  const index = nights.findIndex((night) => night >= today);
  return index === -1 ? nights.length : index + 1;
}

// Rounds end by themselves: any round whose last match night has passed is
// closed here, before anything is read.
export async function rollRounds(): Promise<void> {
  const db = await getDb();
  const leagues = await db.manager.find(League);
  const clubs = new Map((await db.manager.find(Club)).map((c) => [c.id, c]));
  for (const league of leagues) {
    const today = todayIn(clubs.get(league.clubId)?.timezone ?? "UTC");
    for (let i = 0; i < 6; i++) {
      const current = await db.manager.findOne(Round, { where: { leagueId: league.id, status: "current" } });
      if (!current || !isRoundOver(current.nights[current.nights.length - 1], today)) break;
      await db.transaction(async (em) => {
        const locked = await em.query(
          "select id from league_round where id = $1 and status = 'current' for update",
          [current.id],
        );
        if (locked.length) await closeCurrentRound(em, league);
      });
    }
  }
}

export async function listLeagues(playerId: string | null): Promise<LeagueCard[]> {
  await rollRounds();
  const db = await getDb();
  const leagues = await db.manager.find(League);
  const clubs = new Map((await db.manager.find(Club)).map((c) => [c.id, c]));
  const rounds = await db.manager.find(Round, { where: { status: "current" } });
  const spots = rounds.length ? await db.manager.find(Spot, { where: { roundId: In(rounds.map((r) => r.id)) } }) : [];

  return leagues.flatMap((league) => {
    const club = clubs.get(league.clubId);
    const round = rounds.find((r) => r.leagueId === league.id);
    if (!club || !round) return [];
    const today = todayIn(club.timezone);
    const inRound = spots.filter((s) => s.roundId === round.id);
    const week = weekOf(round.nights, today);
    return [
      {
        slug: league.slug,
        name: league.name,
        club: club.name,
        area: club.area,
        matchDay: league.matchDay,
        startTime: league.startTimes[0],
        round: round.number,
        week,
        weeks: getRuleSet(league.ruleSet).round.weeks,
        spotsLeft: inRound.filter((s) => !s.playerId).length,
        nextNight: round.nights[week - 1],
        joinedLevel: (playerId && inRound.find((s) => s.playerId === playerId)?.level) || null,
      },
    ];
  });
}

// The leagues a player holds a spot in, with how many past matches still need a score.
export async function myLeagues(playerId: string): Promise<MyLeague[]> {
  const db = await getDb();
  const rounds = await db.manager.find(Round, { where: { status: "current" } });
  if (!rounds.length) return [];
  const mine = await db.manager.find(Spot, { where: { playerId, roundId: In(rounds.map((r) => r.id)) } });
  if (!mine.length) return [];
  const leagues = await db.manager.find(League, { where: { id: In(rounds.map((r) => r.leagueId)) } });
  const clubs = new Map((await db.manager.find(Club)).map((c) => [c.id, c]));

  const result: MyLeague[] = [];
  for (const spot of mine) {
    const round = rounds.find((r) => r.id === spot.roundId);
    const league = leagues.find((l) => l.id === round?.leagueId);
    if (!round || !league) continue;
    const today = todayIn(clubs.get(league.clubId)?.timezone ?? "UTC");
    const levelSpots = await db.manager.find(Spot, { where: { roundId: round.id, level: spot.level } });
    const byKey = new Map(levelSpots.map((s) => [spotKey(s.level, s.position), s]));
    const matches = await db.manager.find(Match, { where: { roundId: round.id, level: spot.level } });
    const toEnter = matches.filter(
      (m) =>
        (m.spotA === spot.position || m.spotB === spot.position) &&
        !m.outcome &&
        m.playedOn < today &&
        matchIsOn(m, byKey.get(spotKey(m.level, m.spotA)), byKey.get(spotKey(m.level, m.spotB))),
    ).length;
    result.push({ slug: league.slug, name: league.name, level: spot.level, toEnter });
  }
  return result.sort((a, b) => a.name.localeCompare(b.name));
}
