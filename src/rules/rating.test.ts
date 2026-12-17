import { describe, expect, it } from "vitest";
import { computeRatings, expectedShare, rankByRating, ratingChange, ratingRules, startingRating } from "./rating";

describe("ratings", () => {
  it("starts a player at their level's rating", () => {
    expect(startingRating(1)).toBe(1750);
    expect(startingRating(6)).toBe(1250);
    expect(startingRating(9)).toBe(1250);
  });

  it("expects equal players to share the games and a favourite to win more", () => {
    expect(expectedShare(1500, 1500)).toBe(0.5);
    expect(expectedShare(1900, 1500)).toBeCloseTo(10 / 11, 5);
    expect(expectedShare(1500, 1900)).toBeCloseTo(1 / 11, 5);
  });

  it("moves a rating by how the games went against what was expected", () => {
    expect(ratingChange(1500, 1500, 3, 0)).toBe(16);
    expect(ratingChange(1500, 1500, 3, 2)).toBe(3);
    expect(ratingChange(1500, 1500, 0, 3)).toBe(-16);
    // a strong favourite who drops games loses a little even when winning
    expect(ratingChange(1900, 1500, 3, 2)).toBeLessThan(0);
    // an underdog who takes games gains even when losing
    expect(ratingChange(1500, 1900, 2, 3)).toBeGreaterThan(0);
  });

  it("replays matches in date order and keeps the total unchanged", () => {
    const starts = new Map([["ana", 1500], ["ben", 1500], ["cy", 1500]]);
    const ratings = computeRatings(starts, [
      { id: "2", date: "2026-12-09", a: "ana", b: "cy", gamesA: 3, gamesB: 1 },
      { id: "1", date: "2026-12-02", a: "ana", b: "ben", gamesA: 3, gamesB: 0 },
    ]);
    const ana = ratings.get("ana");
    expect(ana?.history.map((step) => [step.opponent, step.before, step.after])).toEqual([
      ["ben", 1500, 1516],
      ["cy", 1516, 1516 + ratingChange(1516, 1500, 3, 1)],
    ]);
    expect(ratings.get("ben")?.rating).toBe(1484);
    const total = [...ratings.values()].reduce((sum, entry) => sum + entry.rating, 0);
    expect(total).toBe(4500);
  });

  it("marks a rating provisional until enough matches are rated", () => {
    const starts = new Map([["ana", 1500], ["ben", 1500]]);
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
    expect(computeRatings(starts, []).get("ana")).toMatchObject({ rating: 1500, rated: 0, provisional: true });
  });

  it("ranks players by rating, highest first", () => {
    const ratings = computeRatings(new Map([["ana", 1500], ["ben", 1650], ["cy", 1500]]), []);
    expect(rankByRating(["ana", "ben", "cy"], ratings)).toEqual(["ben", "ana", "cy"]);
  });
});
