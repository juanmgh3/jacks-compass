import { describe, expect, it } from "vitest";

import { normalizeTerm } from "./normalize-term";

describe("normalizeTerm", () => {
  it("lowercases, strips diacritics, trims, and collapses inner whitespace", () => {
    expect(normalizeTerm("  Farmacía  ")).toBe("farmacia");
    expect(normalizeTerm("FARMACIA")).toBe("farmacia");
    expect(normalizeTerm("volver   a   casa")).toBe("volver a casa");
  });

  it("returns an empty string for blank input", () => {
    expect(normalizeTerm("")).toBe("");
    expect(normalizeTerm("   ")).toBe("");
  });
});
