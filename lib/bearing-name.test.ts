import { describe, expect, it } from "vitest";

import { bearingName } from "./bearing-name";

describe("bearingName — 8-point sectors", () => {
  it("names the cardinal centres", () => {
    expect(bearingName(0, "en")).toBe("N");
    expect(bearingName(90, "en")).toBe("E");
    expect(bearingName(180, "en")).toBe("S");
    expect(bearingName(270, "en")).toBe("W");
  });

  it("names the intercardinal centres", () => {
    expect(bearingName(45, "en")).toBe("NE");
    expect(bearingName(135, "en")).toBe("SE");
    expect(bearingName(225, "en")).toBe("SW");
    expect(bearingName(315, "en")).toBe("NW");
  });

  it("rounds to the nearest sector across its boundaries", () => {
    expect(bearingName(22.5, "en")).toBe("NE");
    expect(bearingName(67.5, "en")).toBe("E");
    expect(bearingName(81, "en")).toBe("E");
  });
});

describe("bearingName — normalization", () => {
  it("wraps cleanly across the 0/360 seam", () => {
    expect(bearingName(360, "en")).toBe("N");
    expect(bearingName(337.5, "en")).toBe("N");
  });

  it("normalizes out-of-range and negative bearings", () => {
    expect(bearingName(-90, "en")).toBe("W");
    expect(bearingName(450, "en")).toBe("E");
  });
});

describe("bearingName — Spanish localization", () => {
  it("uses O / SO / NO for the western points", () => {
    expect(bearingName(270, "es")).toBe("O");
    expect(bearingName(225, "es")).toBe("SO");
    expect(bearingName(315, "es")).toBe("NO");
  });

  it("keeps the shared points identical to English", () => {
    expect(bearingName(0, "es")).toBe("N");
    expect(bearingName(45, "es")).toBe("NE");
    expect(bearingName(90, "es")).toBe("E");
    expect(bearingName(135, "es")).toBe("SE");
    expect(bearingName(180, "es")).toBe("S");
  });
});
