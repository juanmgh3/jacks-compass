import { describe, expect, it } from "vitest";

import { formatDistance } from "./format-distance";

describe("formatDistance — metres under 1 km", () => {
  it("rounds to the nearest 10 m and appends 'm'", () => {
    expect(formatDistance(320, "en")).toBe("320 m");
    expect(formatDistance(994, "en")).toBe("990 m");
    expect(formatDistance(5, "en")).toBe("10 m");
  });

  it("uses the same metre format in both locales", () => {
    expect(formatDistance(320, "es")).toBe("320 m");
  });
});

describe("formatDistance — kilometres at 1 km and above", () => {
  it("renders one decimal with the locale separator", () => {
    expect(formatDistance(1234, "en")).toBe("1.2 km");
    expect(formatDistance(1234, "es")).toBe("1,2 km");
  });

  it("crosses into km once rounding reaches 1000 m", () => {
    expect(formatDistance(996, "en")).toBe("1.0 km");
    expect(formatDistance(996, "es")).toBe("1,0 km");
  });

  it("formats larger distances with one decimal", () => {
    expect(formatDistance(24800, "en")).toBe("24.8 km");
  });
});
