import type { MatchRecord, RuleSet, Standing } from "./types";

type Totals = { spot: number; played: number; gamesWon: number; gamesLost: number };
type RankKey = "gamesWon" | "headToHead" | "fewerGamesLost";

function counts(match: MatchRecord): boolean {
  return (
    match.outcome === "played" ||
    match.outcome === "walkover_final" ||
    match.outcome === "walkover_provisional"
  );
}

// Higher score ranks higher.
function scoresFor(key: RankKey, group: Totals[], matches: MatchRecord[]): Map<number, number> {
  const scores = new Map<number, number>();
  for (const row of group) scores.set(row.spot, 0);

  if (key === "gamesWon") {
    for (const row of group) scores.set(row.spot, row.gamesWon);
  } else if (key === "fewerGamesLost") {
    for (const row of group) scores.set(row.spot, -row.gamesLost);
  } else {
    for (const match of matches) {
      if (!scores.has(match.a) || !scores.has(match.b)) continue;
      scores.set(match.a, (scores.get(match.a) ?? 0) + match.gamesA);
      scores.set(match.b, (scores.get(match.b) ?? 0) + match.gamesB);
    }
  }
  return scores;
}

function order(group: Totals[], keys: RankKey[], matches: MatchRecord[]): Totals[] {
  if (group.length < 2) return group;
  if (keys.length === 0) return [...group].sort((x, y) => x.spot - y.spot);

  const [key, ...rest] = keys;
  const scores = scoresFor(key, group, matches);
  const score = (row: Totals) => scores.get(row.spot) ?? 0;
  const sorted = [...group].sort((x, y) => score(y) - score(x));

  const ordered: Totals[] = [];
  let start = 0;
  for (let i = 1; i <= sorted.length; i++) {
    if (i === sorted.length || score(sorted[i]) !== score(sorted[start])) {
      ordered.push(...order(sorted.slice(start, i), rest, matches));
      start = i;
    }
  }
  return ordered;
}

export function rankLevel(spots: number[], matches: MatchRecord[], rules: RuleSet): Standing[] {
  const totals = new Map<number, Totals>();
  for (const spot of spots) {
    totals.set(spot, { spot, played: 0, gamesWon: 0, gamesLost: 0 });
  }

  const counted = matches.filter(
    (match) => counts(match) && match.a !== match.b && totals.has(match.a) && totals.has(match.b),
  );

  for (const match of counted) {
    const a = totals.get(match.a)!;
    const b = totals.get(match.b)!;
    a.played += 1;
    a.gamesWon += match.gamesA;
    a.gamesLost += match.gamesB;
    b.played += 1;
    b.gamesWon += match.gamesB;
    b.gamesLost += match.gamesA;
  }

  const keys: RankKey[] = [rules.ranking.by, ...rules.ranking.tieBreak];
  return order([...totals.values()], keys, counted).map((row, index) => ({
    spot: row.spot,
    place: index + 1,
    played: row.played,
    gamesWon: row.gamesWon,
    gamesLost: row.gamesLost,
  }));
}

function samePair(x: MatchRecord, y: MatchRecord): boolean {
  return (x.a === y.a && x.b === y.b) || (x.a === y.b && x.b === y.a);
}

export function placeAfter(
  spot: number,
  spots: number[],
  matches: MatchRecord[],
  result: MatchRecord,
  rules: RuleSet,
): { before: number; after: number } {
  const placeIn = (list: MatchRecord[]) =>
    rankLevel(spots, list, rules).find((row) => row.spot === spot)?.place ?? 0;

  const withResult = [...matches.filter((match) => !samePair(match, result)), result];
  return { before: placeIn(matches), after: placeIn(withResult) };
}
