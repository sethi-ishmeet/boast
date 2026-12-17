export type RuleSet = {
  id: string;
  name: string;
  match: { bestOf: number; pointsToWin: number; winBy: number };
  ranking: { by: "gamesWon"; tieBreak: Array<"headToHead" | "fewerGamesLost"> };
  walkover: { gamesAwarded: number; lateAfterMinutes: number; cancelledIsProvisional: boolean };
  round: { weeks: number; playersPerLevel: number; moveUp: number; moveDown: number };
};

// [points for side A, points for side B]
export type GameScore = [number, number];
export type GameInput = [number | null, number | null];

export type MatchOutcome = "played" | "walkover_final" | "walkover_provisional" | "no_game";

// a and b are spot positions inside one level (1..playersPerLevel)
export type MatchRecord = {
  a: number;
  b: number;
  outcome: MatchOutcome | null;
  gamesA: number;
  gamesB: number;
};

export type Standing = {
  spot: number;
  place: number;
  played: number;
  gamesWon: number;
  gamesLost: number;
};

export type ScoreCheck =
  | { status: "valid"; games: GameScore[]; gamesA: number; gamesB: number }
  | { status: "incomplete"; hint: string }
  | { status: "invalid"; message: string };

export type Pairing = { week: number; a: number; b: number };

export type Movement = "up" | "down" | "stay";

export type RoundResult = { level: number; spot: number; place: number; movement: Movement };

export type NextSpot = { level: number; position: number; fromLevel: number; fromSpot: number };
