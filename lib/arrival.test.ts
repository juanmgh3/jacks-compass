import { describe, expect, it } from "vitest";

import { isArrived } from "./arrival";

describe("isArrived", () => {
  it("enters when the distance drops below the enter threshold", () => {
    expect(isArrived(19, false)).toBe(true);
  });

  it("does not enter while still in the 20-29 m hysteresis band", () => {
    expect(isArrived(20, false)).toBe(false);
    expect(isArrived(29, false)).toBe(false);
  });

  it("stays arrived inside the band once it has entered", () => {
    expect(isArrived(25, true)).toBe(true);
  });

  it("exits only above the exit threshold", () => {
    expect(isArrived(30, true)).toBe(true);
    expect(isArrived(31, true)).toBe(false);
  });

  it("holds the previous state when the distance is null", () => {
    expect(isArrived(null, true)).toBe(true);
    expect(isArrived(null, false)).toBe(false);
  });
});
