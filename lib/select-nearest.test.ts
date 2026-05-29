import { describe, expect, it } from "vitest";

import { type OverpassCandidate } from "./overpass";
import { selectNearest } from "./select-nearest";

function candidate(distanceMeters: number, name: string): OverpassCandidate {
  return { lat: 0, lon: 0, distanceMeters, name, osmTags: {} };
}

describe("selectNearest", () => {
  it("returns null for an empty set", () => {
    expect(selectNearest([])).toBeNull();
  });

  it("picks the minimum-distance candidate from an unsorted set", () => {
    const nearest = candidate(120, "Near");
    const result = selectNearest([
      candidate(900, "Far"),
      nearest,
      candidate(450, "Mid"),
    ]);
    expect(result).toBe(nearest);
  });
});
