import type { Movement, NextSpot, Pairing, RoundResult, RuleSet, Standing } from "./types";

const SIX_PLAYER_DRAW: Array<Array<[number, number]>> = [
  [[1, 2], [3, 4], [5, 6]],
  [[1, 3], [2, 5], [4, 6]],
  [[1, 4], [2, 6], [3, 5]],
  [[1, 5], [2, 4], [3, 6]],
  [[1, 6], [2, 3], [4, 5]],
];

function circleDraw(players: number, weeks: number): Pairing[] {
  if (players < 2) return [];

  // An odd level gets a phantom spot; whoever draws it sits that week out.
  const size = players % 2 === 0 ? players : players + 1;
  const ring = Array.from({ length: size }, (_, i) => i + 1);
  const pairings: Pairing[] = [];

  for (let week = 1; week <= Math.min(weeks, size - 1); week++) {
    const pairs: Pairing[] = [];
    for (let i = 0; i < size / 2; i++) {
      const x = ring[i];
      const y = ring[size - 1 - i];
      if (x > players || y > players) continue;
      pairs.push({ week, a: Math.min(x, y), b: Math.max(x, y) });
    }
    pairs.sort((p, q) => p.a - q.a);
    pairings.push(...pairs);
    ring.splice(1, 0, ring.pop()!);
  }
  return pairings;
}

export function drawRound(rules: RuleSet): Pairing[] {
  const { playersPerLevel, weeks } = rules.round;
  if (playersPerLevel !== 6) return circleDraw(playersPerLevel, weeks);

  return SIX_PLAYER_DRAW.slice(0, Math.max(weeks, 0)).flatMap((pairs, i) =>
    pairs.map(([a, b]) => ({ week: i + 1, a, b })),
  );
}

export function closeRound(
  levels: Array<{ level: number; standings: Standing[] }>,
  rules: RuleSet,
): { results: RoundResult[]; next: NextSpot[] } {
  const { moveUp, moveDown } = rules.round;
  const ordered = [...levels]
    .sort((x, y) => x.level - y.level)
    .map(({ level, standings }) => ({
      level,
      standings: [...standings].sort((x, y) => x.place - y.place),
    }));

  const results: RoundResult[] = [];
  const cameDown = new Map<number, RoundResult[]>();
  const stayed = new Map<number, RoundResult[]>();
  const cameUp = new Map<number, RoundResult[]>();
  const add = (map: Map<number, RoundResult[]>, level: number, result: RoundResult) => {
    map.set(level, [...(map.get(level) ?? []), result]);
  };

  ordered.forEach(({ level, standings }, index) => {
    const above = ordered[index - 1]?.level;
    const below = ordered[index + 1]?.level;
    const count = standings.length;
    const upCount = above === undefined ? 0 : Math.min(moveUp, count);
    const downCount = below === undefined || count < 2 ? 0 : Math.min(moveDown, count - upCount);

    standings.forEach((standing, i) => {
      let movement: Movement = "stay";
      if (i < upCount) movement = "up";
      else if (i >= count - downCount) movement = "down";

      const result: RoundResult = { level, spot: standing.spot, place: standing.place, movement };
      results.push(result);

      if (movement === "up") add(cameUp, above!, result);
      else if (movement === "down") add(cameDown, below!, result);
      else add(stayed, level, result);
    });
  });

  const next: NextSpot[] = [];
  for (const { level } of ordered) {
    const arrivals = [
      ...(cameDown.get(level) ?? []),
      ...(stayed.get(level) ?? []),
      ...(cameUp.get(level) ?? []),
    ];
    arrivals.forEach((from, i) => {
      next.push({ level, position: i + 1, fromLevel: from.level, fromSpot: from.spot });
    });
  }

  return { results, next };
}

export function isRoundOver(lastNight: string, today: string): boolean {
  return today > lastNight;
}
