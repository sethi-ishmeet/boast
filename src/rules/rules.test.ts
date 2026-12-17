import { describe, it, expect } from "vitest";
import {
  checkScore,
  closeRound,
  drawRound,
  getRuleSet,
  isRoundOver,
  northgate,
  placeAfter,
  rankLevel,
  walkoverResult,
} from "./index";
import type { GameInput, MatchRecord, RuleSet, Standing } from "./index";

function card(...entered: GameInput[]): GameInput[] {
  const games: GameInput[] = [...entered];
  while (games.length < northgate.match.bestOf) games.push([null, null]);
  return games;
}

function played(a: number, b: number, gamesA: number, gamesB: number): MatchRecord {
  return { a, b, outcome: "played", gamesA, gamesB };
}

const empty: GameInput = [null, null];

describe("presets", () => {
  it("returns the Northgate rules by id and for unknown ids", () => {
    expect(getRuleSet("northgate")).toBe(northgate);
    expect(getRuleSet("somewhere-else")).toBe(northgate);
    expect(northgate.match).toEqual({ bestOf: 5, pointsToWin: 11, winBy: 2 });
    expect(northgate.ranking.tieBreak).toEqual(["headToHead", "fewerGamesLost"]);
    expect(northgate.walkover).toEqual({
      gamesAwarded: 3,
      lateAfterMinutes: 30,
      cancelledIsProvisional: true,
    });
    expect(northgate.round).toEqual({ weeks: 5, playersPerLevel: 6, moveUp: 1, moveDown: 1 });
  });
});

describe("checkScore", () => {
  it("accepts a 3–0 match", () => {
    expect(checkScore(card([11, 5], [11, 7], [11, 9]), northgate)).toEqual({
      status: "valid",
      games: [
        [11, 5],
        [11, 7],
        [11, 9],
      ],
      gamesA: 3,
      gamesB: 0,
    });
  });

  it("accepts a 3–1 match with a 12–10 game", () => {
    expect(checkScore(card([11, 5], [10, 12], [11, 0], [12, 10]), northgate)).toEqual({
      status: "valid",
      games: [
        [11, 5],
        [10, 12],
        [11, 0],
        [12, 10],
      ],
      gamesA: 3,
      gamesB: 1,
    });
  });

  it("accepts a 3–2 match won by side B", () => {
    expect(checkScore(card([11, 5], [7, 11], [11, 9], [13, 15], [9, 11]), northgate)).toEqual({
      status: "valid",
      games: [
        [11, 5],
        [7, 11],
        [11, 9],
        [13, 15],
        [9, 11],
      ],
      gamesA: 2,
      gamesB: 3,
    });
  });

  it("is incomplete until someone has won three games", () => {
    const incomplete = { status: "incomplete", hint: "A match is the best of 5 games." };
    expect(checkScore(card(), northgate)).toEqual(incomplete);
    expect(checkScore(card([11, 5], [11, 7]), northgate)).toEqual(incomplete);
    expect(checkScore(card([11, 5], [7, 11], [11, 9], [9, 11]), northgate)).toEqual(incomplete);
  });

  it("asks for games in order", () => {
    expect(checkScore(card([11, 5], empty, [11, 7]), northgate)).toEqual({
      status: "invalid",
      message: "Enter the games in order. Game 2 is empty.",
    });
    expect(checkScore(card(empty, empty, [11, 7]), northgate)).toEqual({
      status: "invalid",
      message: "Enter the games in order. Game 1 is empty.",
    });
  });

  it("rejects a game nobody has won yet", () => {
    const message = "Game 3 is not finished. Games are played to 11.";
    expect(checkScore(card([11, 5], [11, 7], [8, 6]), northgate)).toEqual({
      status: "invalid",
      message,
    });
    expect(checkScore(card([11, 5], [11, 7], [11, null]), northgate)).toEqual({
      status: "invalid",
      message,
    });
    expect(checkScore(card([11, 5], [11, 7], [null, 4]), northgate)).toEqual({
      status: "invalid",
      message,
    });
  });

  it("treats negative and fractional points as not finished", () => {
    const message = "Game 3 is not finished. Games are played to 11.";
    expect(checkScore(card([11, 5], [11, 7], [11, -1]), northgate)).toEqual({
      status: "invalid",
      message,
    });
    expect(checkScore(card([11, 5], [11, 7], [11.5, 3]), northgate)).toEqual({
      status: "invalid",
      message,
    });
  });

  it("rejects a game won by one point at 11", () => {
    expect(checkScore(card([11, 5], [11, 7], [11, 10]), northgate)).toEqual({
      status: "invalid",
      message: "Game 3 can't end 11–10. A game is won by 2 points.",
    });
  });

  it("prints the score as entered, side A first", () => {
    expect(checkScore(card([10, 11]), northgate)).toEqual({
      status: "invalid",
      message: "Game 1 can't end 10–11. A game is won by 2 points.",
    });
  });

  it("rejects extended games that do not end exactly 2 ahead", () => {
    expect(checkScore(card([11, 5], [14, 11]), northgate)).toEqual({
      status: "invalid",
      message: "Game 2 can't end 14–11. Past 10–10, a game ends 2 points ahead.",
    });
    expect(checkScore(card([11, 5], [13, 12]), northgate)).toEqual({
      status: "invalid",
      message: "Game 2 can't end 13–12. Past 10–10, a game ends 2 points ahead.",
    });
  });

  it("accepts 12–10 and 15–13", () => {
    const check = checkScore(card([12, 10], [15, 13], [11, 9]), northgate);
    expect(check.status).toBe("valid");
  });

  it("rejects games entered after the match was decided", () => {
    expect(checkScore(card([11, 5], [7, 11], [11, 9], [11, 3], [11, 8]), northgate)).toEqual({
      status: "invalid",
      message: "The match was over after game 4. Clear game 5.",
    });
    expect(checkScore(card([11, 5], [11, 7], [11, 9], empty, [4, null]), northgate)).toEqual({
      status: "invalid",
      message: "The match was over after game 3. Clear game 5.",
    });
  });

  it("reports the first problem only", () => {
    expect(checkScore(card([11, 10], empty, [14, 11]), northgate)).toEqual({
      status: "invalid",
      message: "Game 1 can't end 11–10. A game is won by 2 points.",
    });
  });

  it("prints the numbers of the rule set in use", () => {
    const short: RuleSet = {
      ...northgate,
      id: "short",
      match: { bestOf: 3, pointsToWin: 15, winBy: 2 },
    };
    const games = (...entered: GameInput[]): GameInput[] =>
      [...entered, empty, empty, empty].slice(0, 3);

    expect(checkScore(games(), short)).toEqual({
      status: "incomplete",
      hint: "A match is the best of 3 games.",
    });
    expect(checkScore(games([11, 5]), short)).toEqual({
      status: "invalid",
      message: "Game 1 is not finished. Games are played to 15.",
    });
    expect(checkScore(games([15, 14]), short)).toEqual({
      status: "invalid",
      message: "Game 1 can't end 15–14. A game is won by 2 points.",
    });
    expect(checkScore(games([18, 15]), short)).toEqual({
      status: "invalid",
      message: "Game 1 can't end 18–15. Past 14–14, a game ends 2 points ahead.",
    });
    expect(checkScore(games([15, 9], [16, 14], [15, 2]), short)).toEqual({
      status: "invalid",
      message: "The match was over after game 2. Clear game 3.",
    });
    expect(checkScore(games([15, 9], [16, 14]), short)).toEqual({
      status: "valid",
      games: [
        [15, 9],
        [16, 14],
      ],
      gamesA: 2,
      gamesB: 0,
    });
  });
});

describe("walkoverResult", () => {
  it("is final when the opponent did not show", () => {
    expect(walkoverResult("a", "no_show", northgate)).toEqual({
      outcome: "walkover_final",
      gamesA: 3,
      gamesB: 0,
    });
    expect(walkoverResult("b", "no_show", northgate)).toEqual({
      outcome: "walkover_final",
      gamesA: 0,
      gamesB: 3,
    });
  });

  it("is provisional when the opponent cancelled", () => {
    expect(walkoverResult("b", "cancelled", northgate)).toEqual({
      outcome: "walkover_provisional",
      gamesA: 0,
      gamesB: 3,
    });
  });

  it("is final for a cancellation when the rules do not allow provisional walkovers", () => {
    const strict: RuleSet = {
      ...northgate,
      walkover: { gamesAwarded: 2, lateAfterMinutes: 15, cancelledIsProvisional: false },
    };
    expect(walkoverResult("a", "cancelled", strict)).toEqual({
      outcome: "walkover_final",
      gamesA: 2,
      gamesB: 0,
    });
  });
});

describe("rankLevel", () => {
  it("orders by games won", () => {
    const matches = [played(1, 3, 0, 3), played(2, 3, 1, 3), played(1, 2, 2, 3)];
    expect(rankLevel([1, 2, 3], matches, northgate)).toEqual([
      { spot: 3, place: 1, played: 2, gamesWon: 6, gamesLost: 1 },
      { spot: 2, place: 2, played: 2, gamesWon: 4, gamesLost: 5 },
      { spot: 1, place: 3, played: 2, gamesWon: 2, gamesLost: 6 },
    ]);
  });

  it("lists every spot in spot order before any match is played", () => {
    expect(rankLevel([4, 2, 6], [], northgate)).toEqual([
      { spot: 2, place: 1, played: 0, gamesWon: 0, gamesLost: 0 },
      { spot: 4, place: 2, played: 0, gamesWon: 0, gamesLost: 0 },
      { spot: 6, place: 3, played: 0, gamesWon: 0, gamesLost: 0 },
    ]);
  });

  it("breaks a two-way tie on the match between the two", () => {
    // 1 and 2 both have 5 games; 1 has lost fewer, but 2 won their match.
    const matches = [played(1, 2, 2, 3), played(1, 3, 3, 0), played(2, 3, 2, 3)];
    const standings = rankLevel([1, 2, 3], matches, northgate);
    expect(standings.map((row) => row.spot)).toEqual([2, 1, 3]);
    expect(standings.map((row) => row.gamesWon)).toEqual([5, 5, 3]);
    expect(standings.map((row) => row.place)).toEqual([1, 2, 3]);
  });

  it("falls back to fewer games lost when the tied players have not met", () => {
    const matches = [played(1, 3, 3, 2), played(2, 4, 3, 0)];
    const standings = rankLevel([1, 2, 3, 4], matches, northgate);
    expect(standings.map((row) => row.spot)).toEqual([2, 1, 3, 4]);
  });

  it("ranks on total games even when players have played different numbers of matches", () => {
    // 1 lost twice but took 4 games; 2 won its only match 3–0.
    const matches = [played(1, 3, 2, 3), played(1, 4, 2, 3), played(2, 3, 3, 0)];
    const standings = rankLevel([1, 2, 3, 4], matches, northgate);
    expect(standings[0]).toEqual({ spot: 1, place: 1, played: 2, gamesWon: 4, gamesLost: 6 });
    expect(standings[1]).toEqual({ spot: 2, place: 2, played: 1, gamesWon: 3, gamesLost: 0 });
    // 2, 3 and 4 are level on 3: 2 leads the games between them, then 4 has lost fewer than 3.
    expect(standings.map((row) => row.spot)).toEqual([1, 2, 4, 3]);
  });

  it("counts walkovers and ignores matches that were not played", () => {
    const matches: MatchRecord[] = [
      { a: 1, b: 2, outcome: "walkover_final", gamesA: 3, gamesB: 0 },
      { a: 1, b: 3, outcome: "walkover_provisional", gamesA: 0, gamesB: 3 },
      { a: 2, b: 3, outcome: "no_game", gamesA: 3, gamesB: 0 },
      { a: 2, b: 4, outcome: null, gamesA: 3, gamesB: 0 },
    ];
    expect(rankLevel([1, 2, 3, 4], matches, northgate)).toEqual([
      { spot: 3, place: 1, played: 1, gamesWon: 3, gamesLost: 0 },
      { spot: 1, place: 2, played: 2, gamesWon: 3, gamesLost: 3 },
      { spot: 4, place: 3, played: 0, gamesWon: 0, gamesLost: 0 },
      { spot: 2, place: 4, played: 1, gamesWon: 0, gamesLost: 3 },
    ]);
  });

  it("ignores matches against an empty spot", () => {
    const matches = [played(1, 2, 3, 1), played(1, 6, 0, 3)];
    expect(rankLevel([1, 2], matches, northgate)).toEqual([
      { spot: 1, place: 1, played: 1, gamesWon: 3, gamesLost: 1 },
      { spot: 2, place: 2, played: 1, gamesWon: 1, gamesLost: 3 },
    ]);
  });

  it("follows the tie-break order of the rule set", () => {
    const lostFirst: RuleSet = {
      ...northgate,
      ranking: { by: "gamesWon", tieBreak: ["fewerGamesLost", "headToHead"] },
    };
    const matches = [played(1, 2, 2, 3), played(1, 3, 3, 0), played(2, 3, 2, 3)];
    expect(rankLevel([1, 2, 3], matches, lostFirst).map((row) => row.spot)).toEqual([1, 2, 3]);
  });
});

describe("placeAfter", () => {
  const spots = [1, 2, 3];
  const matches = [played(1, 2, 3, 0), played(1, 3, 3, 1), played(2, 3, 3, 1)];

  it("replaces an existing result between the same two spots", () => {
    const corrected = played(2, 1, 3, 1);
    expect(placeAfter(2, spots, matches, corrected, northgate)).toEqual({ before: 2, after: 1 });
    expect(placeAfter(1, spots, matches, corrected, northgate)).toEqual({ before: 1, after: 2 });
    expect(placeAfter(3, spots, matches, corrected, northgate)).toEqual({ before: 3, after: 3 });
  });

  it("adds the result when the two have not played yet", () => {
    const soFar = [played(1, 2, 3, 0), played(1, 3, 3, 1)];
    const result = played(2, 3, 3, 0);
    expect(placeAfter(2, spots, soFar, result, northgate)).toEqual({ before: 3, after: 2 });
    expect(placeAfter(3, spots, soFar, result, northgate)).toEqual({ before: 2, after: 3 });
  });

  it("does not change the matches it was given", () => {
    const copy = matches.map((match) => ({ ...match }));
    placeAfter(2, spots, matches, played(2, 1, 3, 1), northgate);
    expect(matches).toEqual(copy);
  });
});

describe("drawRound", () => {
  it("returns the Northgate table for six players over five weeks", () => {
    const table: Record<number, Array<[number, number]>> = {
      1: [[1, 2], [3, 4], [5, 6]],
      2: [[1, 3], [2, 5], [4, 6]],
      3: [[1, 4], [2, 6], [3, 5]],
      4: [[1, 5], [2, 4], [3, 6]],
      5: [[1, 6], [2, 3], [4, 5]],
    };
    const expected = Object.entries(table).flatMap(([week, pairs]) =>
      pairs.map(([a, b]) => ({ week: Number(week), a, b })),
    );
    expect(drawRound(northgate)).toEqual(expected);
  });

  it("has every pair of the six spots meet exactly once", () => {
    const draw = drawRound(northgate);
    const met = draw.map(({ a, b }) => `${Math.min(a, b)}v${Math.max(a, b)}`);
    expect(met).toHaveLength(15);
    expect(new Set(met).size).toBe(15);
    for (let a = 1; a <= 6; a++) {
      for (let b = a + 1; b <= 6; b++) expect(met).toContain(`${a}v${b}`);
    }
  });

  it("gives every spot one match a week", () => {
    const draw = drawRound(northgate);
    for (let week = 1; week <= 5; week++) {
      const playing = draw.filter((p) => p.week === week).flatMap((p) => [p.a, p.b]);
      expect([...playing].sort()).toEqual([1, 2, 3, 4, 5, 6]);
    }
  });

  it("draws a round robin for other level sizes", () => {
    const four: RuleSet = {
      ...northgate,
      round: { weeks: 3, playersPerLevel: 4, moveUp: 1, moveDown: 1 },
    };
    const draw = drawRound(four);
    const met = draw.map(({ a, b }) => `${a}v${b}`);
    expect(new Set(met)).toEqual(new Set(["1v2", "1v3", "1v4", "2v3", "2v4", "3v4"]));
    expect(met).toHaveLength(6);
    for (let week = 1; week <= 3; week++) {
      const playing = draw.filter((p) => p.week === week).flatMap((p) => [p.a, p.b]);
      expect([...playing].sort()).toEqual([1, 2, 3, 4]);
    }
  });

  it("limits the draw to the weeks in the round", () => {
    const short: RuleSet = {
      ...northgate,
      round: { weeks: 3, playersPerLevel: 8, moveUp: 1, moveDown: 1 },
    };
    const draw = drawRound(short);
    expect(Math.max(...draw.map((p) => p.week))).toBe(3);
    expect(draw).toHaveLength(12);
    expect(new Set(draw.map(({ a, b }) => `${a}v${b}`)).size).toBe(12);
  });

  it("gives one spot a week off when the level size is odd", () => {
    const five: RuleSet = {
      ...northgate,
      round: { weeks: 5, playersPerLevel: 5, moveUp: 1, moveDown: 1 },
    };
    const draw = drawRound(five);
    expect(draw).toHaveLength(10);
    expect(new Set(draw.map(({ a, b }) => `${a}v${b}`)).size).toBe(10);
    for (let week = 1; week <= 5; week++) {
      expect(draw.filter((p) => p.week === week)).toHaveLength(2);
    }
  });
});

describe("closeRound", () => {
  // Place 1 is held by spot 6, place 2 by spot 5, and so on.
  function fullLevel(): Standing[] {
    return [6, 5, 4, 3, 2, 1].map((spot, i) => ({
      spot,
      place: i + 1,
      played: 5,
      gamesWon: 15 - i * 2,
      gamesLost: i * 2,
    }));
  }

  const threeLevels = [1, 2, 3].map((level) => ({ level, standings: fullLevel() }));

  it("moves one player up and one down between three full levels", () => {
    const { results } = closeRound(threeLevels, northgate);
    expect(results).toHaveLength(18);

    const movementOf = (level: number, place: number) =>
      results.find((r) => r.level === level && r.place === place)?.movement;

    expect(movementOf(1, 1)).toBe("stay");
    expect(movementOf(1, 6)).toBe("down");
    expect(movementOf(2, 1)).toBe("up");
    expect(movementOf(2, 6)).toBe("down");
    expect(movementOf(3, 1)).toBe("up");
    expect(movementOf(3, 6)).toBe("stay");

    expect(results.filter((r) => r.movement === "up")).toEqual([
      { level: 2, spot: 6, place: 1, movement: "up" },
      { level: 3, spot: 6, place: 1, movement: "up" },
    ]);
    expect(results.filter((r) => r.movement === "down")).toEqual([
      { level: 1, spot: 1, place: 6, movement: "down" },
      { level: 2, spot: 1, place: 6, movement: "down" },
    ]);
    expect(results.filter((r) => r.movement === "stay")).toHaveLength(14);
  });

  it("seats the next round: down from above, then stayed, then up from below", () => {
    const { next } = closeRound(threeLevels, northgate);
    expect(next).toEqual([
      { level: 1, position: 1, fromLevel: 1, fromSpot: 6 },
      { level: 1, position: 2, fromLevel: 1, fromSpot: 5 },
      { level: 1, position: 3, fromLevel: 1, fromSpot: 4 },
      { level: 1, position: 4, fromLevel: 1, fromSpot: 3 },
      { level: 1, position: 5, fromLevel: 1, fromSpot: 2 },
      { level: 1, position: 6, fromLevel: 2, fromSpot: 6 },

      { level: 2, position: 1, fromLevel: 1, fromSpot: 1 },
      { level: 2, position: 2, fromLevel: 2, fromSpot: 5 },
      { level: 2, position: 3, fromLevel: 2, fromSpot: 4 },
      { level: 2, position: 4, fromLevel: 2, fromSpot: 3 },
      { level: 2, position: 5, fromLevel: 2, fromSpot: 2 },
      { level: 2, position: 6, fromLevel: 3, fromSpot: 6 },

      { level: 3, position: 1, fromLevel: 2, fromSpot: 1 },
      { level: 3, position: 2, fromLevel: 3, fromSpot: 5 },
      { level: 3, position: 3, fromLevel: 3, fromSpot: 4 },
      { level: 3, position: 4, fromLevel: 3, fromSpot: 3 },
      { level: 3, position: 5, fromLevel: 3, fromSpot: 2 },
      { level: 3, position: 6, fromLevel: 3, fromSpot: 1 },
    ]);
  });

  it("keeps everyone in place when there is only one level", () => {
    const { results, next } = closeRound([{ level: 1, standings: fullLevel() }], northgate);
    expect(results.every((r) => r.movement === "stay")).toBe(true);
    expect(next.map((n) => n.fromSpot)).toEqual([6, 5, 4, 3, 2, 1]);
  });

  it("lets a lone player move up but never down", () => {
    const lone = (spot: number): Standing[] => [
      { spot, place: 1, played: 0, gamesWon: 0, gamesLost: 0 },
    ];
    const { results, next } = closeRound(
      [
        { level: 1, standings: lone(2) },
        { level: 2, standings: lone(4) },
        { level: 3, standings: fullLevel().slice(0, 3) },
      ],
      northgate,
    );
    expect(results.slice(0, 2)).toEqual([
      { level: 1, spot: 2, place: 1, movement: "stay" },
      { level: 2, spot: 4, place: 1, movement: "up" },
    ]);
    expect(next).toEqual([
      { level: 1, position: 1, fromLevel: 1, fromSpot: 2 },
      { level: 1, position: 2, fromLevel: 2, fromSpot: 4 },
      { level: 2, position: 1, fromLevel: 3, fromSpot: 6 },
      { level: 3, position: 1, fromLevel: 3, fromSpot: 5 },
      { level: 3, position: 2, fromLevel: 3, fromSpot: 4 },
    ]);
  });
});

describe("isRoundOver", () => {
  it("is over only once the last night has passed", () => {
    expect(isRoundOver("2026-12-15", "2026-12-16")).toBe(true);
    expect(isRoundOver("2026-12-15", "2026-12-15")).toBe(false);
    expect(isRoundOver("2026-12-15", "2026-12-14")).toBe(false);
    expect(isRoundOver("2026-12-31", "2027-01-01")).toBe(true);
    expect(isRoundOver("2026-09-30", "2026-10-01")).toBe(true);
  });
});
