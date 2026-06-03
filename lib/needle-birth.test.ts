import { describe, expect, it } from "vitest";

import {
  armOpacityAt,
  crystallizeAt,
  EMBER_RGB,
  kindleAt,
  kindleFill,
  NEEDLE_FACETS,
  NEEDLE_FILLS,
  needlePathAt,
  restOpacityAt,
} from "./needle-birth";
import { ROMBO_FACETS } from "./rombo-art";

const NUMBER = /-?\d*\.?\d+/g;

function numbersOf(path: string): number[] {
  return (path.match(NUMBER) ?? []).map(Number);
}

// A built path is M(1 point) + three cubics(3 points each) + Z. Pull the anchors
// (M point, then each cubic's endpoint) and each cubic's two control points.
function decode(path: string) {
  const n = numbersOf(path);
  const point = (i: number) => [n[i], n[i + 1]] as const;
  return {
    anchors: [point(0), point(6), point(12)] as const,
    controls: [
      [point(2), point(4)],
      [point(8), point(10)],
      [point(14), point(16)],
    ] as const,
    endpoints: [point(6), point(12), point(18)] as const,
  };
}

// Perpendicular distance of c from the line a→b: zero when c lies on the chord.
// Distance (not raw cross product) so the threshold is in path units, independent
// of edge length — straight edges only ever drift by 3-decimal rounding (~1e-4).
function offChord(
  a: readonly number[],
  b: readonly number[],
  c: readonly number[],
): number {
  const cross = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return Math.abs(cross) / length;
}

const ON_CHORD_TOLERANCE = 0.01;

describe("NEEDLE_FACETS parsing", () => {
  it("parses facet 0 anchors and both curved edges from RomboArt", () => {
    const facet = NEEDLE_FACETS[0];
    expect(facet.anchors).toEqual([
      [993.5, 1263.89],
      [1120.46, 1157.699],
      [993.5, 1473.508],
    ]);
    expect(facet.edges[0]).toEqual([
      [1003.223, 1191.422],
      [1053.15, 1164.676],
    ]);
    expect(facet.edges[1]).toBeNull();
    expect(facet.edges[2]).toEqual([
      [978.295, 1402.915],
      [959.463, 1332.15],
    ]);
  });

  it("parses facet 3 as all-straight (it does not crystallise)", () => {
    expect(NEEDLE_FACETS[3].edges).toEqual([null, null, null]);
  });

  it("derives the canonical fills from RomboArt", () => {
    expect(NEEDLE_FILLS).toEqual([
      { r: 205, g: 149, b: 35 },
      { r: 214, g: 163, b: 59 },
      { r: 250, g: 220, b: 127 },
      { r: 240, g: 204, b: 105 },
    ]);
    expect(NEEDLE_FILLS.length).toBe(ROMBO_FACETS.length);
  });
});

describe("needlePathAt", () => {
  it("keeps every anchor fixed across the crystallisation (no translation)", () => {
    for (const facet of NEEDLE_FACETS) {
      const straight = decode(needlePathAt(facet, 0)).anchors;
      const mid = decode(needlePathAt(facet, 0.5)).anchors;
      const curved = decode(needlePathAt(facet, 1)).anchors;
      expect(mid).toEqual(straight);
      expect(curved).toEqual(straight);
    }
  });

  it("lands curved edges exactly on RomboArt's control points at c=1", () => {
    const facet0 = decode(needlePathAt(NEEDLE_FACETS[0], 1));
    expect(facet0.controls[0]).toEqual([
      [1003.223, 1191.422],
      [1053.15, 1164.676],
    ]);
    expect(facet0.controls[2]).toEqual([
      [978.295, 1402.915],
      [959.463, 1332.15],
    ]);
  });

  it("keeps straight edges on the chord at every c", () => {
    // Facet 0 edge 1 (A1→A2) is straight; facet 3 is straight everywhere.
    for (const c of [0, 0.5, 1]) {
      const f0 = decode(needlePathAt(NEEDLE_FACETS[0], c));
      const a1 = f0.anchors[1];
      const a2 = f0.anchors[2];
      expect(offChord(a1, a2, f0.controls[1][0])).toBeLessThan(ON_CHORD_TOLERANCE);
      expect(offChord(a1, a2, f0.controls[1][1])).toBeLessThan(ON_CHORD_TOLERANCE);

      const f3 = decode(needlePathAt(NEEDLE_FACETS[3], c));
      for (let edge = 0; edge < 3; edge += 1) {
        const from = f3.anchors[edge];
        const to = f3.endpoints[edge];
        expect(offChord(from, to, f3.controls[edge][0])).toBeLessThan(ON_CHORD_TOLERANCE);
        expect(offChord(from, to, f3.controls[edge][1])).toBeLessThan(ON_CHORD_TOLERANCE);
      }
    }
  });
});

describe("timeline", () => {
  it("starts lit-and-straight and ends faded-curved-canonical", () => {
    expect(armOpacityAt(0)).toBe(1);
    expect(restOpacityAt(0)).toBe(1);
    expect(crystallizeAt(0)).toBe(0);
    expect(kindleAt(0)).toBe(0);

    expect(armOpacityAt(1)).toBe(0);
    expect(restOpacityAt(1)).toBe(0);
    expect(crystallizeAt(1)).toBe(1);
    expect(kindleAt(1)).toBe(0);
  });

  it("never lets the rest fade before the kindle has begun", () => {
    // The wide arm is already fading while the 12 rest are still fully lit.
    expect(armOpacityAt(0.2)).toBeLessThan(1);
    expect(restOpacityAt(0.2)).toBe(1);
  });

  it("peaks the ember once, mid-morph", () => {
    expect(kindleAt(0.5)).toBeCloseTo(1, 5);
    expect(kindleAt(0.5)).toBeGreaterThan(kindleAt(0.2));
    expect(kindleAt(0.5)).toBeGreaterThan(kindleAt(0.64));
  });
});

describe("kindleFill", () => {
  it("is the canonical fill at rest and brightens toward the ember at peak", () => {
    const canonical = NEEDLE_FILLS[0];
    expect(kindleFill(canonical, 0)).toEqual(canonical);

    const peak = kindleFill(canonical, 1);
    expect(peak.r).toBeGreaterThan(canonical.r);
    expect(peak.g).toBeGreaterThan(canonical.g);
    expect(peak.b).toBeGreaterThan(canonical.b);
    // Brass-tinted, never the pure ember white.
    expect(peak.r).toBeLessThan(EMBER_RGB.r);
  });
});
