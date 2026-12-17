import type { EntityManager } from "typeorm";
import { closeRound, drawRound, getRuleSet, rankLevel } from "../rules";
import type { MatchRecord, Standing } from "../rules";
import { addDays } from "../lib/dates";
import { League, Match, Round, Spot } from "./entities";

export const LEVELS = 6;

export function spotKey(level: number, position: number): string {
  return `${level}:${position}`;
}

// A match is on when both spots have a player. An empty spot means no match.
export function matchIsOn(_match: Match, a: Spot | undefined, b: Spot | undefined): boolean {
  return Boolean(a?.playerId && b?.playerId);
}

// A match whose night passed before one of its players joined the level. It can
// still be played and scored any time before the round ends.
export function isCatchUp(match: Match, a: Spot | undefined, b: Spot | undefined): boolean {
  return Boolean((a?.joinedOn && match.playedOn < a.joinedOn) || (b?.joinedOn && match.playedOn < b.joinedOn));
}

export function levelRecords(level: number, spots: Spot[], matches: Match[]): { positions: number[]; records: MatchRecord[] } {
  const inLevel = new Map(spots.filter((s) => s.level === level).map((s) => [s.position, s]));
  const positions = [...inLevel.values()].filter((s) => s.playerId).map((s) => s.position);
  const records = matches
    .filter((m) => m.level === level && matchIsOn(m, inLevel.get(m.spotA), inLevel.get(m.spotB)))
    .map((m) => ({ a: m.spotA, b: m.spotB, outcome: m.outcome, gamesA: m.gamesA, gamesB: m.gamesB }));
  return { positions, records };
}

export function levelStandings(league: League, level: number, spots: Spot[], matches: Match[]): Standing[] {
  const { positions, records } = levelRecords(level, spots, matches);
  return rankLevel(positions, records, getRuleSet(league.ruleSet));
}

// Creates every spot of a round and draws its matches. `players` maps
// "level:position" to the player who holds that spot.
export async function createRoundDraw(
  em: EntityManager,
  league: League,
  round: Round,
  players: Map<string, string>,
): Promise<void> {
  const rules = getRuleSet(league.ruleSet);
  const spots: Partial<Spot>[] = [];
  const matches: Partial<Match>[] = [];
  const draw = drawRound(rules);

  for (let level = 1; level <= LEVELS; level++) {
    for (let position = 1; position <= rules.round.playersPerLevel; position++) {
      spots.push({ roundId: round.id, level, position, playerId: players.get(spotKey(level, position)) ?? null });
    }
    const slot = new Map<number, number>();
    for (const pairing of draw) {
      const index = slot.get(pairing.week) ?? 0;
      slot.set(pairing.week, index + 1);
      matches.push({
        roundId: round.id,
        level,
        week: pairing.week,
        spotA: pairing.a,
        spotB: pairing.b,
        playedOn: round.nights[pairing.week - 1],
        startTime: league.startTimes[index % league.startTimes.length],
        court: `Court ${level}`,
      });
    }
  }
  await em.insert(Spot, spots);
  await em.insert(Match, matches);
}

// Ends the league's current round: unplayed matches become "no game", every
// level is ranked, players move, and the next round is drawn.
export async function closeCurrentRound(em: EntityManager, league: League): Promise<void> {
  const rules = getRuleSet(league.ruleSet);
  const current = await em.findOne(Round, { where: { leagueId: league.id, status: "current" } });
  const upcoming = await em.findOne(Round, { where: { leagueId: league.id, status: "upcoming" } });
  if (!current || !upcoming) return;

  const spots = await em.find(Spot, { where: { roundId: current.id } });
  const matches = await em.find(Match, { where: { roundId: current.id } });
  const byKey = new Map(spots.map((s) => [spotKey(s.level, s.position), s]));

  const unplayed = matches.filter(
    (m) => !m.outcome && matchIsOn(m, byKey.get(spotKey(m.level, m.spotA)), byKey.get(spotKey(m.level, m.spotB))),
  );
  for (const match of unplayed) match.outcome = "no_game";
  if (unplayed.length) await em.upsert(Match, unplayed, ["id"]);

  const levels = Array.from({ length: LEVELS }, (_, i) => ({
    level: i + 1,
    standings: levelStandings(league, i + 1, spots, matches),
  }));
  const { results, next } = closeRound(levels, rules);

  for (const result of results) {
    const spot = byKey.get(spotKey(result.level, result.spot));
    if (!spot) continue;
    spot.finalPlace = result.place;
    spot.movement = result.movement;
  }
  await em.upsert(Spot, spots, ["id"]);

  const players = new Map<string, string>();
  for (const spot of next) {
    const from = byKey.get(spotKey(spot.fromLevel, spot.fromSpot));
    if (from?.playerId) players.set(spotKey(spot.level, spot.position), from.playerId);
  }

  await em.update(Round, { id: current.id }, { status: "finished" });
  await em.update(Round, { id: upcoming.id }, { status: "current" });
  await createRoundDraw(em, league, upcoming, players);

  const lastNight = upcoming.nights[upcoming.nights.length - 1];
  await em.insert(Round, {
    leagueId: league.id,
    number: upcoming.number + 1,
    status: "upcoming",
    nights: Array.from({ length: rules.round.weeks }, (_, i) => addDays(lastNight, 7 * (i + 1))),
  });
}
