import { getDb } from "@/db";
import { Club, League, Match, Player, Round, Spot } from "@/db/entities";
import { computeRatings, startingRating } from "@/rules";
import type { PlayerRating, RatedMatch } from "@/rules";

export type LeagueData = {
  leagues: League[];
  clubs: Club[];
  rounds: Round[];
  spots: Spot[];
  matches: Match[];
  players: Player[];
};

export async function loadLeagueData(): Promise<LeagueData> {
  const db = await getDb();
  const [leagues, clubs, rounds, spots, matches, players] = await Promise.all([
    db.manager.find(League),
    db.manager.find(Club),
    db.manager.find(Round),
    db.manager.find(Spot),
    db.manager.find(Match),
    db.manager.find(Player),
  ]);
  return { leagues, clubs, rounds, spots, matches, players };
}

export function spotHolders(spots: Spot[]): Map<string, string> {
  const holders = new Map<string, string>();
  for (const spot of spots) {
    if (spot.playerId) holders.set(`${spot.roundId}:${spot.level}:${spot.position}`, spot.playerId);
  }
  return holders;
}

// Ratings are not stored. They are worked out from every match with a score
// each time, so entering or changing a score moves them straight away.
export function ratingsFrom(data: LeagueData): Map<string, PlayerRating> {
  const firstNight = new Map(data.rounds.map((round) => [round.id, round.nights[0] ?? ""]));
  const holders = spotHolders(data.spots);

  // a player starts at the rating of the first level they held a spot in
  const first = new Map<string, { night: string; level: number }>();
  for (const spot of data.spots) {
    if (!spot.playerId) continue;
    const night = firstNight.get(spot.roundId) ?? "";
    const seen = first.get(spot.playerId);
    if (!seen || night < seen.night) first.set(spot.playerId, { night, level: spot.level });
  }
  const starts = new Map([...first].map(([player, { level }]) => [player, startingRating(level)]));

  const rated: RatedMatch[] = [];
  for (const match of data.matches) {
    // every match with a score is rated, walkovers included
    if (!match.outcome || match.outcome === "no_game") continue;
    const a = holders.get(`${match.roundId}:${match.level}:${match.spotA}`);
    const b = holders.get(`${match.roundId}:${match.level}:${match.spotB}`);
    if (!a || !b) continue;
    rated.push({ id: match.id, date: match.playedOn, a, b, gamesA: match.gamesA, gamesB: match.gamesB });
  }
  return computeRatings(starts, rated);
}

export async function ratingOf(playerId: string): Promise<number | null> {
  return ratingsFrom(await loadLeagueData()).get(playerId)?.rating ?? null;
}
