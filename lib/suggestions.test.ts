import { describe, expect, it } from "vitest";

import {
  SUGGESTION_MAX_RESULTS,
  SUGGESTION_MIN_QUERY_LENGTH,
  matchSuggestions,
} from "./suggestions";
import { classifyWish } from "./wish-classification";

const FIXED_NOON = new Date(2026, 0, 1, 12, 0, 0);

const terms = (query: string, limit?: number): string[] =>
  matchSuggestions(query, limit).map((suggestion) => suggestion.term);

describe("matchSuggestions — minimum query length", () => {
  it("returns nothing until the normalized query reaches the minimum length", () => {
    expect(matchSuggestions("ba")).toEqual([]);
    expect(matchSuggestions("  b  ")).toEqual([]);
  });

  it("starts matching exactly at the minimum length", () => {
    expect(SUGGESTION_MIN_QUERY_LENGTH).toBe(3);
    expect(terms("bar")).toContain("bar");
  });
});

describe("matchSuggestions — prefix matching on the normalized form", () => {
  it("matches literal keywords by prefix", () => {
    const result = terms("res");
    expect(result).toContain("restaurant");
    expect(result).toContain("restaurante");
  });

  it("matches joke synonyms by prefix, ignoring accents", () => {
    expect(terms("carin")).toContain("cariño");
    expect(terms("ale")).toContain("alegría");
  });

  it("does not match on a non-prefix substring", () => {
    expect(terms("afe")).not.toContain("cafe");
  });
});

describe("matchSuggestions — ordering and limit", () => {
  it("lists literal keywords before joke synonyms for a shared prefix", () => {
    const result = terms("par");
    expect(result).toContain("parque");
    expect(result.indexOf("park")).toBeLessThan(result.indexOf("pareja"));
  });

  it("caps the number of results at the requested limit", () => {
    expect(terms("res", 1)).toHaveLength(1);
  });

  it("never returns more than the default maximum", () => {
    expect(terms("res").length).toBeLessThanOrEqual(SUGGESTION_MAX_RESULTS);
  });
});

describe("matchSuggestions — every suggestion is a real, classifiable search", () => {
  it("returns only terms the classifier recognizes", () => {
    const samplePrefixes = ["bar", "res", "par", "cas", "ale", "gas"];
    for (const prefix of samplePrefixes) {
      for (const term of terms(prefix)) {
        expect(classifyWish(term, FIXED_NOON).kind).not.toBe("unrecognized");
      }
    }
  });
});
