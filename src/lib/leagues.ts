import { In } from "typeorm";
import type { AvatarPlayer } from "@/components/avatar";
import { getDb } from "@/db";
import { Club, League, Match, Player, Round, Spot } from "@/db/entities";
import type { RoundStatus } from "@/db/entities";
import { LEVELS, closeCurrentRound, isCatchUp, levelRecords, levelStandings, matchIsOn, spotKey } from "@/db/rounds";
import { getRuleSet, isRoundOver } from "@/rules";
import type { GameScore, MatchOutcome, MatchRecord, Movement } from "@/rules";
import { formatShort, todayIn } from "./dates";
import { loadLeagueData, ratingsFrom } from "./ratings";

export type LeagueCard = {
  slug: string;
  name: string;
  club: string;
  area: string;
  city: string;
  lat: number | null;
  lng: number | null;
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
        city: club.city,
        lat: club.latitude,
        lng: club.longitude,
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
        matchIsOn(m, byKey.get(spotKey(m.level, m.spotA)), byKey.get(spotKey(m.level, m.spotB))) &&
        !isCatchUp(m, byKey.get(spotKey(m.level, m.spotA)), byKey.get(spotKey(m.level, m.spotB))),
    ).length;
    result.push({ slug: league.slug, name: league.name, level: spot.level, toEnter });
  }
  return result.sort((a, b) => a.name.localeCompare(b.name));
}

export type LevelRow = { level: number; spotsLeft: number };

export type JoinView = {
  slug: string;
  name: string;
  club: string;
  round: number;
  week: number;
  weeks: number;
  levels: LevelRow[];
  joinedLevel: number | null;
};

export async function getJoinView(slug: string, playerId: string): Promise<JoinView | null> {
  await rollRounds();
  const db = await getDb();
  const league = await db.manager.findOne(League, { where: { slug } });
  if (!league) return null;
  const club = await db.manager.findOneOrFail(Club, { where: { id: league.clubId } });
  const round = await db.manager.findOne(Round, { where: { leagueId: league.id, status: "current" } });
  if (!round) return null;
  const spots = await db.manager.find(Spot, { where: { roundId: round.id } });
  const levels = Array.from({ length: LEVELS }, (_, i) => ({
    level: i + 1,
    spotsLeft: spots.filter((s) => s.level === i + 1 && !s.playerId).length,
  }));
  return {
    slug: league.slug,
    name: league.name,
    club: club.name,
    round: round.number,
    week: weekOf(round.nights, todayIn(club.timezone)),
    weeks: getRuleSet(league.ruleSet).round.weeks,
    levels,
    joinedLevel: spots.find((s) => s.playerId === playerId)?.level ?? null,
  };
}

export type JoinResult = { ok: true; level: number } | { ok: false; error: string };

// Takes the first open spot in the level. The round's spots are locked so two
// people cannot take the same one.
export async function joinLevel(slug: string, level: number, playerId: string): Promise<JoinResult> {
  const db = await getDb();
  const league = await db.manager.findOne(League, { where: { slug } });
  if (!league) return { ok: false, error: "This league could not be found." };
  const club = await db.manager.findOneOrFail(Club, { where: { id: league.clubId } });
  const today = todayIn(club.timezone);

  return db.transaction(async (em): Promise<JoinResult> => {
    const round = await em.findOne(Round, { where: { leagueId: league.id, status: "current" } });
    if (!round) return { ok: false, error: "This league has no round to join yet." };
    const rows: { id: string; level: number; position: number; player_id: string | null }[] = await em.query(
      "select id, level, position, player_id from spot where round_id = $1 order by level, position for update",
      [round.id],
    );
    const mine = rows.find((row) => row.player_id === playerId);
    if (mine) return { ok: true, level: mine.level };
    const open = rows.find((row) => row.level === level && !row.player_id);
    if (!open) return { ok: false, error: `Level ${level} is now full. Pick another level.` };
    await em.update(Spot, { id: open.id }, { playerId, joinedOn: today });
    return { ok: true, level };
  });
}

export type RoundOption = { number: number; status: RoundStatus; label: string };

export type StandingRow = {
  place: number;
  position: number;
  playerId: string;
  name: string;
  face: AvatarPlayer;
  // in hundredths, so 452 is 4.52
  rating: number | null;
  isMe: boolean;
  played: number;
  gamesWon: number;
  move: "up" | "down" | null;
};

export type GridCell = {
  score: string;
  note?: string;
  // the match behind the cell, with the row's player first
  detail: {
    players: [string, string];
    date: string;
    court: string;
    outcome: MatchOutcome;
    games: GameScore[] | null;
    enteredBy: string | null;
  };
} | null;

export type MyMatch = {
  id: string;
  week: number;
  date: string;
  startTime: string;
  court: string;
  opponent: string | null;
  opponentId: string | null;
  side: "a" | "b";
  opponentPosition: number;
  outcome: MatchOutcome | null;
  mine: number;
  theirs: number;
  games: GameScore[] | null;
  enteredBy: string | null;
  when: "past" | "today" | "future";
  // its night passed before one of the two players joined the level
  catchUp: boolean;
  // the date it was first drawn for, when a player has moved it
  rescheduledFrom: string | null;
};

export type LeagueView = {
  slug: string;
  name: string;
  club: string;
  ruleSet: string;
  today: string;
  levels: number;
  rounds: RoundOption[];
  round: { number: number; status: RoundStatus; nights: string[]; week: number };
  currentRound: { number: number; lastNight: string } | null;
  me: { level: number; position: number; finalPlace: number | null; movement: Movement | null } | null;
  matches: MyMatch[];
  myLevel: { positions: number[]; records: MatchRecord[] } | null;
  level: number;
  standings: StandingRow[];
  grid: GridCell[][];
  spotsLeft: number;
};

export async function getLeagueView(
  slug: string,
  playerId: string,
  want: { round?: number; level?: number },
): Promise<LeagueView | null> {
  await rollRounds();
  const db = await getDb();
  const league = await db.manager.findOne(League, { where: { slug } });
  if (!league) return null;
  const club = await db.manager.findOneOrFail(Club, { where: { id: league.clubId } });
  const rules = getRuleSet(league.ruleSet);
  const today = todayIn(club.timezone);

  const allRounds = await db.manager.find(Round, { where: { leagueId: league.id }, order: { number: "ASC" } });
  const current = allRounds.find((r) => r.status === "current") ?? null;
  const round = allRounds.find((r) => r.number === want.round) ?? current ?? allRounds[allRounds.length - 1];
  if (!round) return null;

  const spots = await db.manager.find(Spot, { where: { roundId: round.id } });
  const playerIds = spots.flatMap((s) => (s.playerId ? [s.playerId] : []));
  const players = playerIds.length ? await db.manager.find(Player, { where: { id: In(playerIds) } }) : [];
  const names = new Map(players.map((p) => [p.id, p.name]));
  const faceOf = (id: string): AvatarPlayer => {
    const found = players.find((p) => p.id === id);
    return { id, name: found?.name ?? "", imageUrl: found?.imageUrl ?? null, illustrated: found?.clerkUserId === null };
  };
  const mySpot = spots.find((s) => s.playerId === playerId) ?? null;
  const level = Math.min(Math.max(Math.trunc(want.level || mySpot?.level || 1), 1), LEVELS);
  const matches = spots.length
    ? await db.manager.find(Match, {
        where: { roundId: round.id, level: In([...new Set([level, mySpot?.level ?? level])]) },
        order: { week: "ASC" },
      })
    : [];
  const byKey = new Map(spots.map((s) => [spotKey(s.level, s.position), s]));
  const nameAt = (lvl: number, position: number) => {
    const id = byKey.get(spotKey(lvl, position))?.playerId;
    return id ? (names.get(id) ?? null) : null;
  };

  const ratings = ratingsFrom(await loadLeagueData());
  const ranked = levelStandings(league, level, spots, matches);
  const standings: StandingRow[] = ranked.map((row) => {
    const spot = byKey.get(spotKey(level, row.spot));
    let move: StandingRow["move"] = null;
    if (round.status === "finished") {
      move = spot?.movement === "up" || spot?.movement === "down" ? spot.movement : null;
    } else if (level > 1 && row.place <= rules.round.moveUp) {
      move = "up";
    } else if (level < LEVELS && ranked.length > 1 && row.place > ranked.length - rules.round.moveDown) {
      move = "down";
    }
    return {
      place: row.place,
      position: row.spot,
      playerId: spot?.playerId ?? "",
      name: nameAt(level, row.spot) ?? "",
      face: faceOf(spot?.playerId ?? ""),
      rating: ratings.get(spot?.playerId ?? "")?.rating ?? null,
      isMe: spot?.playerId === playerId,
      played: row.played,
      gamesWon: row.gamesWon,
      move,
    };
  });

  const inLevel = matches.filter((m) => m.level === level);
  const grid: GridCell[][] = standings.map((row) =>
    standings.map((column) => {
      if (row.position === column.position) return null;
      const match = inLevel.find(
        (m) =>
          (m.spotA === row.position && m.spotB === column.position) ||
          (m.spotA === column.position && m.spotB === row.position),
      );
      if (!match?.outcome) return null;
      if (!matchIsOn(match, byKey.get(spotKey(level, match.spotA)), byKey.get(spotKey(level, match.spotB)))) return null;
      const rowIsA = match.spotA === row.position;
      const detail = {
        players: [row.isMe ? "You" : row.name, column.isMe ? "You" : column.name] as [string, string],
        date: match.playedOn,
        court: match.court,
        outcome: match.outcome,
        games: match.games ? match.games.map(([a, b]) => (rowIsA ? [a, b] : [b, a]) as GameScore) : null,
        enteredBy: match.enteredBy ? (match.enteredBy === playerId ? "You" : (names.get(match.enteredBy) ?? null)) : null,
      };
      if (match.outcome === "no_game") return { score: "No game", detail };
      const score = rowIsA ? `${match.gamesA}–${match.gamesB}` : `${match.gamesB}–${match.gamesA}`;
      return match.outcome === "played" ? { score, detail } : { score, note: "walkover", detail };
    }),
  );

  const myMatches: MyMatch[] = [];
  if (mySpot) {
    for (const match of matches) {
      if (match.level !== mySpot.level) continue;
      if (match.spotA !== mySpot.position && match.spotB !== mySpot.position) continue;
      const side = match.spotA === mySpot.position ? "a" : "b";
      const opponentPosition = side === "a" ? match.spotB : match.spotA;
      const opponent = byKey.get(spotKey(mySpot.level, opponentPosition));
      myMatches.push({
        id: match.id,
        week: match.week,
        date: match.playedOn,
        startTime: match.startTime,
        court: match.court,
        opponent: opponent?.playerId ? (names.get(opponent.playerId) ?? null) : null,
        opponentId: opponent?.playerId ?? null,
        side,
        opponentPosition,
        outcome: opponent?.playerId ? match.outcome : null,
        mine: side === "a" ? match.gamesA : match.gamesB,
        theirs: side === "a" ? match.gamesB : match.gamesA,
        games: match.games ? match.games.map(([a, b]) => (side === "a" ? [a, b] : [b, a]) as GameScore) : null,
        enteredBy: match.enteredBy ? (match.enteredBy === playerId ? "You" : (names.get(match.enteredBy) ?? null)) : null,
        when: match.playedOn < today ? "past" : match.playedOn === today ? "today" : "future",
        catchUp: isCatchUp(match, mySpot, opponent),
        rescheduledFrom: match.rescheduledFrom && match.rescheduledFrom !== match.playedOn ? match.rescheduledFrom : null,
      });
    }
  }

  myMatches.sort((x, y) => x.date.localeCompare(y.date) || x.startTime.localeCompare(y.startTime) || x.week - y.week);

  const fmt = (r: Round) =>
    r.status === "upcoming"
      ? `Round ${r.number} · starts ${formatShort(r.nights[0])}`
      : `Round ${r.number} · ${formatShort(r.nights[0])} to ${formatShort(r.nights[r.nights.length - 1])}`;

  return {
    slug: league.slug,
    name: league.name,
    club: club.name,
    ruleSet: league.ruleSet,
    today,
    levels: LEVELS,
    rounds: allRounds.map((r) => ({ number: r.number, status: r.status, label: fmt(r) })),
    round: { number: round.number, status: round.status, nights: round.nights, week: weekOf(round.nights, today) },
    currentRound: current ? { number: current.number, lastNight: current.nights[current.nights.length - 1] } : null,
    me: mySpot
      ? { level: mySpot.level, position: mySpot.position, finalPlace: mySpot.finalPlace, movement: mySpot.movement }
      : null,
    matches: myMatches,
    myLevel: mySpot ? levelRecords(mySpot.level, spots, matches) : null,
    level,
    standings,
    grid,
    spotsLeft: spots.filter((s) => s.level === level && !s.playerId).length,
  };
}

export type PublicStandings = {
  league: string;
  level: number;
  round: number;
  rows: {
    place: number;
    name: string;
    face: AvatarPlayer;
    rating: number | null;
    played: number;
    gamesWon: number;
    move: "up" | "down" | null;
  }[];
};

// Standings shown to signed-out visitors: the league playing next. Names are
// shortened to a first name and an initial because the page is public.
export async function getPublicStandings(level = 2): Promise<PublicStandings | null> {
  const cards = await listLeagues(null);
  cards.sort((a, b) => a.nextNight.localeCompare(b.nextNight) || a.startTime.localeCompare(b.startTime));
  const card = cards[0];
  if (!card) return null;
  const view = await getLeagueView(card.slug, "", { level });
  if (!view || view.standings.length === 0) return null;
  const short = (name: string) => {
    const [first, ...rest] = name.trim().split(/\s+/);
    const last = rest[rest.length - 1];
    return last ? `${first} ${last[0]}.` : first;
  };
  return {
    league: view.name,
    level: view.level,
    round: view.round.number,
    rows: view.standings.map((row) => ({
      place: row.place,
      name: short(row.name),
      face: row.face,
      rating: row.rating,
      played: row.played,
      gamesWon: row.gamesWon,
      move: row.move,
    })),
  };
}
