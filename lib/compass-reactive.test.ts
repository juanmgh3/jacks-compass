import { describe, expect, it } from "vitest";

import {
  aheadRepresentative,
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

describe("aheadRepresentative", () => {
  it("picks the target representative just ahead in the positive direction", () => {
    // From 350°, target 10° (≡ 370°) lies 20° ahead going forward — never a 340°
    // unwind backward.
    const result = aheadRepresentative(350, 10, 1);
    expect(result).toBe(370);
    expect(wrap180(result - 10)).toBeCloseTo(0, 10);
    expect(result).toBeGreaterThan(350);
    expect(result).toBeLessThanOrEqual(350 + 360);
  });

  it("advances a full turn when the target coincides with the current angle (positive)", () => {
    // Exact-target edge: the interval is (angle, angle + 360], so an on-angle target
    // continues one full turn rather than locking instantly.
    expect(aheadRepresentative(10, 10, 1)).toBe(370);
    expect(aheadRepresentative(10, 370, 1)).toBe(370);
  });

  it("picks the representative behind in the negative direction", () => {
    // From 10°, target 350° (≡ -10°) lies 20° behind going backward.
    const result = aheadRepresentative(10, 350, -1);
    expect(result).toBe(-10);
    expect(wrap180(result - 350)).toBeCloseTo(0, 10);
    expect(result).toBeLessThan(10);
    expect(result).toBeGreaterThanOrEqual(10 - 360);
  });

  it("advances a full turn back when the target coincides (negative)", () => {
    expect(aheadRepresentative(10, 10, -1)).toBe(-350);
  });
});

describe("spin hand-off (aheadRepresentative + stepSpring)", () => {
  const STIFFNESS = 90;
  const DAMPING = 9.5;

  it("carries the spin velocity into the lock: overshoots then settles on target", () => {
    // Release the spin at 350° with the target at 10° and forward velocity carried.
    const target = 10;
    let state: SpringState = {
      angle: aheadRepresentative(350, target, 400),
      velocity: 400,
    };
    const seatedAngle = state.angle; // 370°
    let maxAngle = seatedAngle;
    const dt = 1 / 60;
    for (let i = 0; i < 1200; i += 1) {
      state = stepSpring(state, target, dt, STIFFNESS, DAMPING);
      maxAngle = Math.max(maxAngle, state.angle);
      if (state.velocity === 0 && state.angle === target) break;
    }
    // The carried velocity pushes the needle PAST the seated representative before
    // the spring pulls it back — a real overshoot/bounce, not an instant clamp.
    expect(maxAngle).toBeGreaterThan(seatedAngle);
    // Zero steady-state error: settles exactly on the target (mod-360 identical to
    // the wound representative, so no visual snap).
    expect(state.angle).toBe(target);
    expect(state.velocity).toBe(0);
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
