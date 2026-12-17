import { describe, expect, it } from "vitest";
import {
  computeRatings,
  expectedShare,
  formatChange,
  formatRating,
  rankByRating,
  ratingChange,
  ratingRules,
  startingRating,
} from "./rating";

describe("ratings", () => {
  it("shows ratings on the 1.5 to 7 scale with two decimals", () => {
    expect(formatRating(452)).toBe("4.52");
    expect(formatRating(500)).toBe("5.00");
    expect(formatChange(8)).toBe("+0.08");
    expect(formatChange(-16)).toBe("−0.16");
    expect(formatChange(0)).toBe("0.00");
  });

  it("starts a player at their level's rating", () => {
    expect(formatRating(startingRating(1))).toBe("5.00");
    expect(formatRating(startingRating(2))).toBe("4.50");
    expect(formatRating(startingRating(6))).toBe("2.50");
    expect(startingRating(9)).toBe(startingRating(6));
  });

  it("expects equal players to share the games and a favourite to win more", () => {
    expect(expectedShare(400, 400)).toBe(0.5);
    expect(expectedShare(600, 400)).toBeCloseTo(10 / 11, 5);
    expect(expectedShare(400, 600)).toBeCloseTo(1 / 11, 5);
  });

  it("moves a rating by how the games went against what was expected", () => {
    expect(ratingChange(400, 400, 3, 0)).toBe(8);
    expect(ratingChange(400, 400, 3, 2)).toBe(2);
    expect(ratingChange(400, 400, 0, 3)).toBe(-8);
    // one match never moves a rating by more than 0.16
    expect(ratingChange(250, 700, 3, 0)).toBeLessThanOrEqual(ratingRules.k);
    // a strong favourite who drops games loses a little even when winning
    expect(ratingChange(600, 400, 3, 2)).toBeLessThan(0);
    // an underdog who takes games gains even when losing
    expect(ratingChange(400, 600, 2, 3)).toBeGreaterThan(0);
  });

  it("replays matches in date order and keeps the total unchanged", () => {
    const starts = new Map([["ana", 400], ["ben", 400], ["cy", 400]]);
    const ratings = computeRatings(starts, [
      { id: "2", date: "2026-12-09", a: "ana", b: "cy", gamesA: 3, gamesB: 1 },
      { id: "1", date: "2026-12-02", a: "ana", b: "ben", gamesA: 3, gamesB: 0 },
    ]);
    const ana = ratings.get("ana");
    expect(ana?.history.map((step) => [step.opponent, step.before, step.after])).toEqual([
      ["ben", 400, 408],
      ["cy", 408, 408 + ratingChange(408, 400, 3, 1)],
    ]);
    expect(ratings.get("ben")?.rating).toBe(392);
    const total = [...ratings.values()].reduce((sum, entry) => sum + entry.rating, 0);
    expect(total).toBe(1200);
  });

  it("keeps a rating inside the scale", () => {
    const starts = new Map([["top", ratingRules.max], ["low", ratingRules.min]]);
    const ratings = computeRatings(starts, [{ id: "1", date: "2026-12-02", a: "top", b: "low", gamesA: 3, gamesB: 0 }]);
    expect(ratings.get("top")?.rating).toBeLessThanOrEqual(ratingRules.max);
    expect(ratings.get("low")?.rating).toBeGreaterThanOrEqual(ratingRules.min);
  });

  it("marks a rating provisional until enough matches are rated", () => {
    const starts = new Map([["ana", 400], ["ben", 400]]);
    const five = Array.from({ length: ratingRules.provisionalUntil }, (_, i) => ({
      id: String(i),
      date: `2026-12-0${i + 1}`,
      a: "ana",
      b: "ben",
      gamesA: 3,
      gamesB: 1,
    }));
    expect(computeRatings(starts, five.slice(0, 4)).get("ana")).toMatchObject({ rated: 4, provisional: true });
    expect(computeRatings(starts, five).get("ana")).toMatchObject({ rated: 5, provisional: false });
    expect(computeRatings(starts, []).get("ana")).toMatchObject({ rating: 400, rated: 0, provisional: true });
  });

  it("ranks players by rating, highest first", () => {
    const ratings = computeRatings(new Map([["ana", 400], ["ben", 450], ["cy", 400]]), []);
    expect(rankByRating(["ana", "ben", "cy"], ratings)).toEqual(["ben", "ana", "cy"]);
  });
});
