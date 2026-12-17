import { describe, expect, it } from "vitest";
import { distanceKm, formatDistance } from "./geo";

const toronto = { lat: 43.6532, lng: -79.3832 };
const montreal = { lat: 45.5019, lng: -73.5674 };

describe("distance", () => {
  it("measures Toronto to Montreal at about 504 km", () => {
    expect(Math.round(distanceKm(toronto, montreal))).toBeGreaterThan(498);
    expect(Math.round(distanceKm(toronto, montreal))).toBeLessThan(510);
  });

  it("is zero for the same point and the same in both directions", () => {
    expect(distanceKm(toronto, toronto)).toBe(0);
    expect(distanceKm(toronto, montreal)).toBeCloseTo(distanceKm(montreal, toronto), 6);
  });

  it("formats short, medium and long distances", () => {
    expect(formatDistance(0.84)).toBe("850 m");
    expect(formatDistance(4.23)).toBe("4.2 km");
    expect(formatDistance(37.6)).toBe("38 km");
  });
});
