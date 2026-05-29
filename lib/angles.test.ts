import { describe, expect, it } from "vitest";

import { relativeBearing, shortestRotation } from "./angles";

describe("shortestRotation", () => {
  it("returns 0 for identical angles", () => {
    expect(shortestRotation(45, 45)).toBe(0);
  });

  it("crosses the 0°/360° seam forward without a full spin", () => {
    expect(shortestRotation(359, 1)).toBe(2);
  });

  it("crosses the seam backward without a full spin", () => {
    expect(shortestRotation(1, 359)).toBe(-2);
  });

  it("takes the short way instead of the long arc", () => {
    expect(shortestRotation(10, 200)).toBe(-170);
  });

  it("returns a half turn for opposite angles", () => {
    expect(Math.abs(shortestRotation(0, 180))).toBe(180);
  });

  it("normalizes an unbounded accumulator value", () => {
    expect(shortestRotation(725, 6)).toBe(1);
  });

  it("handles a negative starting angle", () => {
    expect(shortestRotation(-10, 10)).toBe(20);
  });
});

describe("relativeBearing", () => {
  it("points straight up when facing the bearing", () => {
    expect(relativeBearing(0, 0)).toBe(0);
    expect(relativeBearing(90, 90)).toBe(0);
  });

  it("swings left (270°) when the target is north and you face east", () => {
    expect(relativeBearing(0, 90)).toBe(270);
  });

  it("swings right (90°) when the target is east and you face north", () => {
    expect(relativeBearing(90, 0)).toBe(90);
  });

  it("points down-left for a southwest target while facing north", () => {
    expect(relativeBearing(225, 0)).toBe(225);
  });

  it("wraps across the 0°/360° seam", () => {
    expect(relativeBearing(10, 350)).toBe(20);
    expect(relativeBearing(350, 10)).toBe(340);
  });

  it("normalizes a negative difference into [0, 360)", () => {
    expect(relativeBearing(0, 10)).toBe(350);
  });
});
