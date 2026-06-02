import { describe, expect, it } from "vitest";

import {
  gaussian,
  hexToRgb,
  lerpRgb,
  rgbString,
  stepSpring,
  sweepOffset,
  wrap180,
  type SpringState,
} from "./compass-reactive";

describe("wrap180", () => {
  it("leaves an in-range angle untouched", () => {
    expect(wrap180(170)).toBe(170);
    expect(wrap180(-170)).toBe(-170);
  });

  it("wraps just past the seam to a small negative", () => {
    expect(wrap180(190)).toBe(-170);
  });

  it("normalizes an unbounded accumulator value", () => {
    expect(wrap180(720 + 30)).toBe(30);
  });
});

describe("gaussian", () => {
  it("peaks at 1 when the distance is zero", () => {
    expect(gaussian(0, 12.5)).toBe(1);
  });

  it("is symmetric about zero", () => {
    expect(gaussian(7, 10)).toBeCloseTo(gaussian(-7, 10), 12);
  });

  it("falls off monotonically with distance", () => {
    expect(gaussian(5, 10)).toBeGreaterThan(gaussian(15, 10));
  });

  it("a tighter sigma decays faster at the same distance", () => {
    expect(gaussian(10, 10)).toBeGreaterThan(gaussian(10, 5));
  });
});

describe("sweepOffset", () => {
  it("starts and ends at zero offset", () => {
    expect(sweepOffset(0, 70)).toBeCloseTo(0, 10);
    expect(sweepOffset(1, 70)).toBeCloseTo(0, 10);
  });

  it("peaks at +peak near the first quarter, -peak near the third", () => {
    expect(sweepOffset(0.25, 70)).toBeCloseTo(70, 10);
    expect(sweepOffset(0.75, 70)).toBeCloseTo(-70, 10);
  });

  it("passes back through neutral at the midpoint", () => {
    expect(sweepOffset(0.5, 70)).toBeCloseTo(0, 10);
  });

  it("scales linearly with the peak", () => {
    expect(sweepOffset(0.25, 40)).toBeCloseTo(40, 10);
  });

  it("clamps progress outside [0, 1]", () => {
    expect(sweepOffset(-1, 70)).toBeCloseTo(0, 10);
    expect(sweepOffset(2, 70)).toBeCloseTo(0, 10);
  });
});

describe("stepSpring", () => {
  const STIFFNESS = 90;
  const DAMPING = 9.5; // < 2*sqrt(90) ≈ 18.97 → underdamped

  function settle(target: number): {
    final: SpringState;
    maxAngle: number;
    frames: number;
  } {
    let state: SpringState = { angle: 0, velocity: 0 };
    let maxAngle = 0;
    let frames = 0;
    const dt = 1 / 60;
    for (let i = 0; i < 600; i += 1) {
      state = stepSpring(state, target, dt, STIFFNESS, DAMPING);
      maxAngle = Math.max(maxAngle, state.angle);
      frames += 1;
      if (state.velocity === 0 && state.angle === target) break;
    }
    return { final: state, maxAngle, frames };
  }

  it("converges exactly onto the target (zero steady-state error)", () => {
    const { final } = settle(90);
    expect(final.angle).toBe(90);
    expect(final.velocity).toBe(0);
  });

  it("overshoots the target before settling (underdamped)", () => {
    const { maxAngle } = settle(90);
    expect(maxAngle).toBeGreaterThan(90);
  });

  it("settles within a reasonable number of frames", () => {
    const { frames } = settle(90);
    expect(frames).toBeLessThan(120); // < ~2s at 60fps
  });

  it("takes the short arc across the seam (350° target ≈ -10°)", () => {
    let state: SpringState = { angle: 0, velocity: 0 };
    const dt = 1 / 60;
    let minAngle = 0;
    for (let i = 0; i < 600; i += 1) {
      state = stepSpring(state, 350, dt, STIFFNESS, DAMPING);
      minAngle = Math.min(minAngle, state.angle);
      if (state.velocity === 0 && state.angle === 350) break;
    }
    // Resolves to the 350 target but approached the short way (downward, < 0),
    // never winding up through +180.
    expect(state.angle).toBe(350);
    expect(minAngle).toBeLessThan(0);
  });

  it("holds still when dt is non-positive", () => {
    const state: SpringState = { angle: 12, velocity: 3 };
    expect(stepSpring(state, 90, 0, STIFFNESS, DAMPING)).toEqual(state);
  });
});

describe("hexToRgb", () => {
  it("parses a 6-digit hex (brass)", () => {
    expect(hexToRgb("#C9A961")).toEqual({ r: 201, g: 169, b: 97 });
  });

  it("parses a 3-digit shorthand", () => {
    expect(hexToRgb("#fff")).toEqual({ r: 255, g: 255, b: 255 });
  });

  it("tolerates surrounding whitespace from getPropertyValue", () => {
    expect(hexToRgb("  #0A0E14 ")).toEqual({ r: 10, g: 14, b: 20 });
  });
});

describe("lerpRgb / rgbString", () => {
  const a = { r: 0, g: 0, b: 0 };
  const b = { r: 200, g: 100, b: 50 };

  it("returns the endpoints at t=0 and t=1", () => {
    expect(lerpRgb(a, b, 0)).toEqual(a);
    expect(lerpRgb(a, b, 1)).toEqual(b);
  });

  it("interpolates the midpoint", () => {
    expect(lerpRgb(a, b, 0.5)).toEqual({ r: 100, g: 50, b: 25 });
  });

  it("clamps t outside [0, 1]", () => {
    expect(lerpRgb(a, b, -1)).toEqual(a);
    expect(lerpRgb(a, b, 2)).toEqual(b);
  });

  it("formats as a CSS rgb() string", () => {
    expect(rgbString({ r: 201, g: 169, b: 97 })).toBe("rgb(201, 169, 97)");
  });
});
