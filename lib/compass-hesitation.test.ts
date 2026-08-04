import { describe, expect, it } from "vitest";

import { wrap180 } from "@/lib/compass-reactive";
import {
  cubicBezier01,
  HESITATION_LEAD_DEG,
  hesitationAngle,
  planHesitation,
  WOBBLE_AMP_DEG,
  WOBBLE_DURATION_MS,
  wobbleOffset,
} from "./compass-hesitation";

const fixedRandom = (value: number) => () => value;

describe("cubicBezier01", () => {
  it("hits the endpoints exactly", () => {
    expect(cubicBezier01(0, 0.16, 1, 0.3, 1)).toBe(0);
    expect(cubicBezier01(1, 0.16, 1, 0.3, 1)).toBe(1);
  });

  it("is monotonic for the frenado curve", () => {
    let last = 0;
    for (let t = 0; t <= 1.0001; t += 0.01) {
      const y = cubicBezier01(Math.min(t, 1), 0.16, 1, 0.3, 1);
      expect(y).toBeGreaterThanOrEqual(last - 1e-9);
      last = y;
    }
  });

  it("front-loads progress (ease-out): halfway in time is well past halfway in value", () => {
    expect(cubicBezier01(0.5, 0.16, 1, 0.3, 1)).toBeGreaterThan(0.85);
  });
});

describe("planHesitation", () => {
  it("lands the scripted end exactly LEAD short of the target, modulo 360", () => {
    for (const r of [0, 0.25, 0.5, 0.75, 0.999]) {
      for (const start of [-720, -33, 0, 123, 359, 1440]) {
        for (const target of [0, 17, 180, 355]) {
          const plan = planHesitation(start, target, fixedRandom(r));
          expect(
            Math.abs(wrap180(plan.endAngle + HESITATION_LEAD_DEG - target)),
          ).toBeLessThan(1e-9);
        }
      }
    }
  });

  it("keeps total rotation within the spec ranges (1.5 to 2.5 turns, ±half-turn rounding)", () => {
    for (const r of [0, 0.5, 0.999]) {
      const plan = planHesitation(0, 90, fixedRandom(r));
      const turns = (plan.endAngle - 0) / 360;
      expect(turns).toBeGreaterThanOrEqual(1);
      expect(turns).toBeLessThanOrEqual(3);
    }
  });

  it("randomizes durations inside the spec windows", () => {
    const low = planHesitation(0, 0, fixedRandom(0));
    const high = planHesitation(0, 0, fixedRandom(0.999));
    expect(low.phase1Ms).toBeGreaterThanOrEqual(500);
    expect(high.phase1Ms).toBeLessThanOrEqual(800);
    expect(low.phase2Ms).toBeGreaterThanOrEqual(600);
    expect(high.phase2Ms).toBeLessThanOrEqual(1100);
  });

  it("always rotates forward from the start", () => {
    for (const r of [0, 0.4, 0.999]) {
      const plan = planHesitation(100, 100, fixedRandom(r));
      expect(plan.endAngle).toBeGreaterThan(100 + 360);
    }
  });
});

describe("hesitationAngle", () => {
  const plan = planHesitation(0, 45, fixedRandom(0.5));

  it("starts at the start angle and ends at the planned end angle", () => {
    expect(hesitationAngle(0, plan).angle).toBe(0);
    const total = plan.phase1Ms + plan.phase2Ms;
    const end = hesitationAngle(total, plan);
    expect(end.angle).toBeCloseTo(plan.endAngle, 6);
    expect(end.done).toBe(true);
  });

  it("is continuous at the phase boundary", () => {
    const before = hesitationAngle(plan.phase1Ms - 1, plan).angle;
    const after = hesitationAngle(plan.phase1Ms + 1, plan).angle;
    expect(Math.abs(after - before)).toBeLessThan(10);
  });

  it("never rotates backwards", () => {
    let last = -Infinity;
    const total = plan.phase1Ms + plan.phase2Ms;
    for (let t = 0; t <= total; t += 16) {
      const { angle } = hesitationAngle(t, plan);
      expect(angle).toBeGreaterThanOrEqual(last - 1e-9);
      last = angle;
    }
  });

  it("decelerates: phase 2 covers most of its rotation early", () => {
    const startOfP2 = hesitationAngle(plan.phase1Ms, plan).angle;
    const midOfP2 = hesitationAngle(plan.phase1Ms + plan.phase2Ms / 2, plan).angle;
    const p2Rotation = plan.endAngle - startOfP2;
    expect(midOfP2 - startOfP2).toBeGreaterThan(0.8 * p2Rotation);
  });
});

describe("wobbleOffset", () => {
  it("is zero at start and end and bounded by the amplitude", () => {
    expect(wobbleOffset(0)).toBeCloseTo(0, 9);
    expect(wobbleOffset(WOBBLE_DURATION_MS)).toBeCloseTo(0, 9);
    for (let t = 0; t <= WOBBLE_DURATION_MS; t += 10) {
      expect(Math.abs(wobbleOffset(t))).toBeLessThanOrEqual(WOBBLE_AMP_DEG + 1e-9);
    }
  });

  it("reaches both signs of the oscillation", () => {
    const samples: number[] = [];
    for (let t = 0; t <= WOBBLE_DURATION_MS; t += 5) samples.push(wobbleOffset(t));
    expect(Math.max(...samples)).toBeGreaterThan(WOBBLE_AMP_DEG * 0.8);
    expect(Math.min(...samples)).toBeLessThan(-WOBBLE_AMP_DEG * 0.8);
  });

  it("clamps to zero outside the window", () => {
    expect(wobbleOffset(-5)).toBe(0);
    expect(wobbleOffset(WOBBLE_DURATION_MS + 5)).toBe(0);
  });
});
