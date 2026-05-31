import { describe, expect, it } from "vitest";

import { type Locale } from "./i18n";
import {
  SUGGESTION_MAX_RESULTS,
  SUGGESTION_MIN_QUERY_LENGTH,
  matchSuggestions,
} from "./suggestions";
import { classifyWish } from "./wish-classification";

const FIXED_NOON = new Date(2026, 0, 1, 12, 0, 0);

const terms = (query: string, locale: Locale, limit?: number): string[] =>
  matchSuggestions(query, locale, limit).map((suggestion) => suggestion.term);

describe("matchSuggestions — minimum query length", () => {
  it("returns nothing until the normalized query reaches the minimum length", () => {
    expect(matchSuggestions("ba", "en")).toEqual([]);
    expect(matchSuggestions("  b  ", "en")).toEqual([]);
  });

  it("starts matching exactly at the minimum length", () => {
    expect(SUGGESTION_MIN_QUERY_LENGTH).toBe(3);
    expect(terms("bar", "en")).toContain("bar");
  });
});

describe("matchSuggestions — prefix matching on the normalized form", () => {
  it("matches literal keywords by prefix in the active locale", () => {
    expect(terms("res", "en")).toContain("restaurant");
    expect(terms("res", "es")).toContain("restaurante");
  });

  it("matches joke synonyms by prefix, ignoring accents", () => {
    expect(terms("carin", "es")).toContain("cariño");
    expect(terms("ale", "es")).toContain("alegría");
  });

  it("does not match on a non-prefix substring", () => {
    expect(terms("afe", "es")).not.toContain("cafe");
  });
});

describe("matchSuggestions — single locale only", () => {
  it("never mixes the other language's terms", () => {
    expect(terms("res", "en")).not.toContain("restaurante");
    expect(terms("res", "es")).not.toContain("restaurant");
  });

  it("hides a concept's English synonyms from the Spanish list and vice versa", () => {
    expect(terms("hap", "en")).toContain("happiness");
    expect(terms("hap", "es")).toEqual([]);
    expect(terms("fel", "es")).toContain("felicidad");
    expect(terms("fel", "en")).toEqual([]);
  });

  it("keeps cognates spelled the same in both lists", () => {
    expect(terms("bar", "en")).toContain("bar");
    expect(terms("bar", "es")).toContain("bar");
  });
});

describe("matchSuggestions — ordering and limit", () => {
  it("lists literal keywords before joke synonyms for a shared prefix", () => {
    const result = terms("par", "es");
    expect(result).toContain("parque");
    expect(result.indexOf("parque")).toBeLessThan(result.indexOf("pareja"));
  });

  it("caps the number of results at the requested limit", () => {
    expect(terms("res", "es", 1)).toHaveLength(1);
  });

  it("never returns more than the default maximum", () => {
    expect(terms("par", "es").length).toBeLessThanOrEqual(SUGGESTION_MAX_RESULTS);
  });
});

describe("matchSuggestions — every suggestion is a real, classifiable search", () => {
  it("returns only terms the classifier recognizes, in both locales", () => {
    const samplePrefixes = ["bar", "res", "par", "cas", "ale", "gas", "hap"];
    for (const locale of ["en", "es"] as const) {
      for (const prefix of samplePrefixes) {
        for (const term of terms(prefix, locale)) {
          expect(classifyWish(term, FIXED_NOON).kind).not.toBe("unrecognized");
        }
      }
    }
  });
});
