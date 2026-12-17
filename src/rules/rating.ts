// Player ratings, on the 1.5 to 7 scale squash clubs use. They are this app's
// own ratings, worked out as below, and are not Club Locker ratings.
//
// One number per player moves with every match that has a score: the share of
// games a player won is compared with the share expected from the two ratings,
// and the difference moves both ratings by the same amount in opposite
// directions. A match with no score is not rated.
//
// Ratings are kept as whole hundredths, so 4.52 is stored as 452.

export type RatingRules = {
  // rating a new player starts with, by the level they first join (level 1 first)
  startByLevel: number[];
  // the most one match can move a rating
  k: number;
  // rating gap at which the higher-rated player is expected to win 10 games in 11
  scale: number;
  // rated matches before a rating stops being provisional
  provisionalUntil: number;
  // a rating never leaves this range
  min: number;
  max: number;
};

export const ratingRules: RatingRules = {
  startByLevel: [500, 450, 400, 350, 300, 250],
  k: 16,
  scale: 200,
  provisionalUntil: 5,
  min: 150,
  max: 750,
};

// 452 -> "4.52"
export function formatRating(rating: number): string {
  return (rating / 100).toFixed(2);
}

// 8 -> "+0.08", -16 -> "−0.16", 0 -> "0.00"
export function formatChange(change: number): string {
  const size = (Math.abs(change) / 100).toFixed(2);
  return change > 0 ? `+${size}` : change < 0 ? `−${size}` : size;
}

export type RatedMatch = { id: string; date: string; a: string; b: string; gamesA: number; gamesB: number };

export type RatingStep = {
  matchId: string;
  date: string;
  opponent: string;
  gamesFor: number;
  gamesAgainst: number;
  before: number;
  after: number;
  change: number;
};

export type PlayerRating = { rating: number; rated: number; provisional: boolean; history: RatingStep[] };

export function startingRating(level: number, rules: RatingRules = ratingRules): number {
  const index = Math.min(Math.max(Math.trunc(level), 1), rules.startByLevel.length) - 1;
  return rules.startByLevel[index];
}

// Share of games a player is expected to win against an opponent, 0 to 1.
export function expectedShare(rating: number, opponent: number, rules: RatingRules = ratingRules): number {
  return 1 / (1 + 10 ** ((opponent - rating) / rules.scale));
}

// How far a result moves the first player's rating. The opponent moves the same amount the other way.
export function ratingChange(
  rating: number,
  opponent: number,
  gamesFor: number,
  gamesAgainst: number,
  rules: RatingRules = ratingRules,
): number {
  const total = gamesFor + gamesAgainst;
  if (total <= 0) return 0;
  return Math.round(rules.k * (gamesFor / total - expectedShare(rating, opponent, rules)));
}

// Replays every scored match in date order from each player's starting rating.
export function computeRatings(
  starts: Map<string, number>,
  matches: RatedMatch[],
  rules: RatingRules = ratingRules,
): Map<string, PlayerRating> {
  const fallback = rules.startByLevel[rules.startByLevel.length - 1];
  const ratings = new Map<string, PlayerRating>();
  const get = (player: string): PlayerRating => {
    let entry = ratings.get(player);
    if (!entry) {
      entry = { rating: starts.get(player) ?? fallback, rated: 0, provisional: true, history: [] };
      ratings.set(player, entry);
    }
    return entry;
  };
  for (const player of starts.keys()) get(player);

  const ordered = [...matches].sort((x, y) => x.date.localeCompare(y.date) || x.id.localeCompare(y.id));
  for (const match of ordered) {
    if (match.a === match.b || match.gamesA + match.gamesB <= 0) continue;
    const a = get(match.a);
    const b = get(match.b);
    const change = ratingChange(a.rating, b.rating, match.gamesA, match.gamesB, rules);
    a.history.push({
      matchId: match.id,
      date: match.date,
      opponent: match.b,
      gamesFor: match.gamesA,
      gamesAgainst: match.gamesB,
      before: a.rating,
      after: a.rating + change,
      change,
    });
    b.history.push({
      matchId: match.id,
      date: match.date,
      opponent: match.a,
      gamesFor: match.gamesB,
      gamesAgainst: match.gamesA,
      before: b.rating,
      after: b.rating - change,
      change: -change,
    });
    a.rating = Math.min(rules.max, Math.max(rules.min, a.rating + change));
    b.rating = Math.min(rules.max, Math.max(rules.min, b.rating - change));
    a.rated += 1;
    b.rated += 1;
  }
  for (const entry of ratings.values()) entry.provisional = entry.rated < rules.provisionalUntil;
  return ratings;
}

// Players ordered by rating, highest first. Ties keep the order given.
export function rankByRating(players: string[], ratings: Map<string, PlayerRating>): string[] {
  return players
    .map((player, index) => ({ player, index, rating: ratings.get(player)?.rating ?? 0 }))
    .sort((x, y) => y.rating - x.rating || x.index - y.index)
    .map((entry) => entry.player);
}
