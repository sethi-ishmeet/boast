import type { GameInput, GameScore, MatchOutcome, RuleSet, ScoreCheck } from "./types";

const DASH = "–";

function isEmpty(game: GameInput | undefined): boolean {
  return !game || (game[0] === null && game[1] === null);
}

function isPoints(value: number | null): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

function points(count: number): string {
  return count === 1 ? "1 point" : `${count} points`;
}

export function checkScore(games: GameInput[], rules: RuleSet): ScoreCheck {
  const { bestOf, pointsToWin, winBy } = rules.match;
  const gamesToWin = Math.floor(bestOf / 2) + 1;
  const tiePoint = pointsToWin - winBy + 1;

  const played: GameScore[] = [];
  let gamesA = 0;
  let gamesB = 0;
  let decidedIn = 0;

  for (let i = 0; i < games.length; i++) {
    const game = games[i];
    const n = i + 1;

    if (decidedIn > 0) {
      if (!isEmpty(game)) {
        return {
          status: "invalid",
          message: `The match was over after game ${decidedIn}. Clear game ${n}.`,
        };
      }
      continue;
    }

    if (isEmpty(game)) {
      const laterGameEntered = games.slice(i + 1).some((later) => !isEmpty(later));
      if (laterGameEntered) {
        return { status: "invalid", message: `Enter the games in order. Game ${n} is empty.` };
      }
      continue;
    }

    const [a, b] = game;
    if (!isPoints(a) || !isPoints(b) || Math.max(a, b) < pointsToWin) {
      return {
        status: "invalid",
        message: `Game ${n} is not finished. Games are played to ${pointsToWin}.`,
      };
    }

    const high = Math.max(a, b);
    const margin = Math.abs(a - b);
    const entered = `${a}${DASH}${b}`;

    if (high === pointsToWin && margin < winBy) {
      return {
        status: "invalid",
        message: `Game ${n} can't end ${entered}. A game is won by ${points(winBy)}.`,
      };
    }
    if (high > pointsToWin && margin !== winBy) {
      return {
        status: "invalid",
        message: `Game ${n} can't end ${entered}. Past ${tiePoint}${DASH}${tiePoint}, a game ends ${points(winBy)} ahead.`,
      };
    }

    played.push([a, b]);
    if (a > b) gamesA += 1;
    else gamesB += 1;
    if (gamesA === gamesToWin || gamesB === gamesToWin) decidedIn = n;
  }

  if (decidedIn === 0) {
    return { status: "incomplete", hint: `A match is the best of ${bestOf} games.` };
  }
  return { status: "valid", games: played, gamesA, gamesB };
}

export function walkoverResult(
  winner: "a" | "b",
  kind: "no_show" | "cancelled",
  rules: RuleSet,
): { outcome: MatchOutcome; gamesA: number; gamesB: number } {
  const { gamesAwarded, cancelledIsProvisional } = rules.walkover;
  const outcome: MatchOutcome =
    kind === "cancelled" && cancelledIsProvisional ? "walkover_provisional" : "walkover_final";
  return {
    outcome,
    gamesA: winner === "a" ? gamesAwarded : 0,
    gamesB: winner === "b" ? gamesAwarded : 0,
  };
}
