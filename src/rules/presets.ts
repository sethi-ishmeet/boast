import type { RuleSet } from "./types";

export const northgate: RuleSet = {
  id: "northgate",
  name: "Northgate box league",
  match: { bestOf: 5, pointsToWin: 11, winBy: 2 },
  ranking: { by: "gamesWon", tieBreak: ["headToHead", "fewerGamesLost"] },
  walkover: { gamesAwarded: 3, lateAfterMinutes: 30, cancelledIsProvisional: true },
  round: { weeks: 5, playersPerLevel: 6, moveUp: 1, moveDown: 1 },
};

const ruleSets: Record<string, RuleSet> = {
  [northgate.id]: northgate,
};

export function getRuleSet(id: string): RuleSet {
  return ruleSets[id] ?? northgate;
}
