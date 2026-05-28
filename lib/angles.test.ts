import { describe, expect, it } from "vitest";

import { shortestRotation } from "./angles";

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
