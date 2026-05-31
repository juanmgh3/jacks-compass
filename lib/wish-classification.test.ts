import { describe, expect, it } from "vitest";

import { classifyWish, literalKeywords } from "./wish-classification";

const NOON = new Date(2026, 0, 1, 12, 0, 0);

describe("classifyWish — joke path", () => {
  it("routes a joke synonym to the joke path with its concept id and filters", () => {
    const result = classifyWish("amor", NOON);
    expect(result.kind).toBe("joke");
    if (result.kind !== "joke") return;
    expect(result.conceptId).toBe("amor");
    expect(result.categoryIds).toEqual(["bar", "wine", "liquor"]);
    expect(result.filters).toEqual([
      [{ key: "amenity", value: "bar" }],
      [{ key: "amenity", value: "pub" }],
      [{ key: "shop", value: "wine" }],
      [{ key: "shop", value: "alcohol" }],
    ]);
  });

  it("honors the joke dictionary's time-of-day branch for casa", () => {
    const morning = classifyWish("casa", new Date(2026, 0, 1, 8, 0, 0));
    expect(morning.kind).toBe("joke");
    if (morning.kind === "joke") expect(morning.categoryIds).toEqual(["cafe"]);
  });
});

describe("classifyWish — literal path", () => {
  it("matches a literal keyword regardless of case, accents, and surrounding space", () => {
    for (const term of ["farmacia", "Farmacía", "FARMACIA", "  pharmacy  "]) {
      const result = classifyWish(term, NOON);
      expect(result.kind).toBe("literal");
      if (result.kind === "literal") expect(result.categoryId).toBe("pharmacy");
    }
  });

  it("resolves church literal to the conjunctive christian filter", () => {
    const result = classifyWish("iglesia", NOON);
    expect(result.kind).toBe("literal");
    if (result.kind !== "literal") return;
    expect(result.filters).toEqual([
      [
        { key: "amenity", value: "place_of_worship" },
        { key: "religion", value: "christian" },
      ],
    ]);
  });

  it("resolves a multi-tag literal category to all its filters", () => {
    const result = classifyWish("atm", NOON);
    expect(result.kind).toBe("literal");
    if (result.kind !== "literal") return;
    expect(result.filters).toEqual([
      [{ key: "amenity", value: "atm" }],
      [{ key: "amenity", value: "bank" }],
    ]);
  });
});

describe("classifyWish — unrecognized", () => {
  it.each([["una farmacia"], ["nearest bar"], ["xyzzy"], [""], ["   "]])(
    'falls through "%s" to unrecognized (no network)',
    (term) => {
      expect(classifyWish(term, NOON).kind).toBe("unrecognized");
    },
  );
});

describe("literalKeywords — single locale", () => {
  it("returns only the active locale's keywords", () => {
    expect(literalKeywords("en")).toContain("coffee");
    expect(literalKeywords("en")).not.toContain("farmacia");
    expect(literalKeywords("es")).toContain("farmacia");
    expect(literalKeywords("es")).not.toContain("coffee");
  });

  it("returns terms that all classify as literal in both locales", () => {
    for (const locale of ["en", "es"] as const) {
      for (const term of literalKeywords(locale)) {
        expect(classifyWish(term, NOON).kind).toBe("literal");
      }
    }
  });
});
