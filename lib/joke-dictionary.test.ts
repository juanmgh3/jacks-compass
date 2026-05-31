import { describe, expect, it } from "vitest";

import { jokeSynonyms, translateWish } from "./joke-dictionary";

const FIXED_NOON = new Date(2026, 0, 1, 12, 0, 0);

function expectRecognized(input: string, conceptId: string, now = FIXED_NOON) {
  const result = translateWish(input, now);
  expect(result.status).toBe("recognized");
  if (result.status === "recognized") {
    expect(result.conceptId).toBe(conceptId);
    expect(result.categoryIds.length).toBeGreaterThan(0);
  }
}

describe("translateWish — normalization", () => {
  it("treats casing, surrounding spaces, and diacritics as equivalent", () => {
    expectRecognized("Amór", "amor");
    expectRecognized("  AMOR  ", "amor");
    expectRecognized("amor ", "amor");
    expectRecognized("alegría", "felicidad");
    expectRecognized("ALEGRIA", "felicidad");
  });

  it("ignores extra whitespace between words", () => {
    expectRecognized("volver   a   casa", "puerto");
  });
});

describe("translateWish — seed concepts", () => {
  it("recognizes amor synonyms in both languages", () => {
    expectRecognized("amor", "amor");
    expectRecognized("love", "amor");
    expectRecognized("cariño", "amor");
    expectRecognized("pareja", "amor");
    expectRecognized("romance", "amor");
  });

  it("recognizes venganza synonyms", () => {
    expectRecognized("venganza", "venganza");
    expectRecognized("revenge", "venganza");
    expectRecognized("rencor", "venganza");
  });

  it("recognizes felicidad synonyms", () => {
    expectRecognized("felicidad", "felicidad");
    expectRecognized("happiness", "felicidad");
    expectRecognized("alegría", "felicidad");
    expectRecognized("joy", "felicidad");
  });

  it("recognizes respuestas synonyms", () => {
    expectRecognized("respuestas", "respuestas");
    expectRecognized("answers", "respuestas");
    expectRecognized("verdad", "respuestas");
    expectRecognized("truth", "respuestas");
    expectRecognized("sentido", "respuestas");
  });

  it("recognizes puerto single-word synonyms", () => {
    expectRecognized("puerto", "puerto");
    expectRecognized("casa", "puerto");
    expectRecognized("hogar", "puerto");
    expectRecognized("home", "puerto");
    expectRecognized("homeport", "puerto");
    expectRecognized("harbor", "puerto");
    expectRecognized("volver", "puerto");
  });

  it("returns the category ids for amor", () => {
    const result = translateWish("amor", FIXED_NOON);
    expect(result.status).toBe("recognized");
    if (result.status !== "recognized") return;
    expect(result.categoryIds).toEqual(["bar", "wine", "liquor"]);
  });
});

describe("translateWish — multi-word phrases", () => {
  it("matches a multi-word phrase as a whole inside a longer input", () => {
    expectRecognized("puedo volver a casa", "puerto");
    expectRecognized("back home", "puerto");
    expectRecognized("take me back home please", "puerto");
  });

  it("requires word boundaries on both sides of a phrase", () => {
    const stitched = translateWish("backhome", FIXED_NOON);
    expect(stitched.status).toBe("unrecognized");

    const tail = translateWish("back hometown", FIXED_NOON);
    expect(tail.status).toBe("unrecognized");
  });
});

describe("translateWish — unrecognized inputs", () => {
  it.each([
    ["armadura"],
    ["supermercado"],
    [""],
    ["   "],
    ["amores"],
    ["xyzzy"],
  ])('returns unrecognized for "%s"', (input) => {
    const result = translateWish(input, FIXED_NOON);
    expect(result.status).toBe("unrecognized");
  });
});

describe("translateWish — puerto time bands", () => {
  function categoriesAt(hour: number, minute = 0): string[] {
    const result = translateWish(
      "puerto",
      new Date(2026, 0, 1, hour, minute, 0),
    );
    expect(result.status).toBe("recognized");
    if (result.status !== "recognized") return [];
    return result.categoryIds;
  }

  it("madrugada [00:00, 06:00) → hotel + convenience", () => {
    expect(categoriesAt(0)).toEqual(["hotel", "convenience"]);
    expect(categoriesAt(5, 59)).toEqual(["hotel", "convenience"]);
  });

  it("mañana [06:00, 12:00) → cafe", () => {
    expect(categoriesAt(6)).toEqual(["cafe"]);
    expect(categoriesAt(11, 59)).toEqual(["cafe"]);
  });

  it("tarde [12:00, 20:00) → park + square", () => {
    expect(categoriesAt(12)).toEqual(["park", "square"]);
    expect(categoriesAt(19, 59)).toEqual(["park", "square"]);
  });

  it("noche [20:00, 24:00) → bar", () => {
    expect(categoriesAt(20)).toEqual(["bar"]);
    expect(categoriesAt(23, 59)).toEqual(["bar"]);
  });
});

describe("joke dictionary collision invariant", () => {
  it("loads without throwing (no synonym collisions across concepts)", () => {
    expect(() => translateWish("amor", FIXED_NOON)).not.toThrow();
  });
});

describe("jokeSynonyms — single locale", () => {
  it("returns only the active locale's display terms", () => {
    expect(jokeSynonyms("en")).toContain("love");
    expect(jokeSynonyms("en")).not.toContain("amor");
    expect(jokeSynonyms("es")).toContain("amor");
    expect(jokeSynonyms("es")).not.toContain("love");
  });

  it("returns terms that still classify (both languages reach their concept)", () => {
    for (const locale of ["en", "es"] as const) {
      for (const term of jokeSynonyms(locale)) {
        expect(translateWish(term, FIXED_NOON).status).toBe("recognized");
      }
    }
  });
});
