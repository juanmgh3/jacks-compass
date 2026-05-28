import { describe, expect, it } from "vitest";

import { translateWish } from "./joke-dictionary";

const FIXED_NOON = new Date(2026, 0, 1, 12, 0, 0);

function expectRecognized(input: string, conceptId: string, now = FIXED_NOON) {
  const result = translateWish(input, now);
  expect(result.status).toBe("recognized");
  if (result.status === "recognized") {
    expect(result.conceptId).toBe(conceptId);
    expect(result.tags.length).toBeGreaterThan(0);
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

  it("returns the static tags for amor verbatim", () => {
    const result = translateWish("amor", FIXED_NOON);
    expect(result.status).toBe("recognized");
    if (result.status !== "recognized") return;
    expect(result.tags).toEqual([
      { key: "amenity", value: "bar" },
      { key: "amenity", value: "pub" },
      { key: "shop", value: "wine" },
      { key: "shop", value: "alcohol" },
    ]);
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
  function tagsAt(hour: number, minute = 0): { key: string; value: string }[] {
    const result = translateWish(
      "puerto",
      new Date(2026, 0, 1, hour, minute, 0),
    );
    expect(result.status).toBe("recognized");
    if (result.status !== "recognized") return [];
    return result.tags;
  }

  it("madrugada [00:00, 06:00) → hotel + convenience", () => {
    expect(tagsAt(0)).toEqual([
      { key: "tourism", value: "hotel" },
      { key: "shop", value: "convenience" },
    ]);
    expect(tagsAt(5, 59)).toEqual([
      { key: "tourism", value: "hotel" },
      { key: "shop", value: "convenience" },
    ]);
  });

  it("mañana [06:00, 12:00) → cafe", () => {
    expect(tagsAt(6)).toEqual([{ key: "amenity", value: "cafe" }]);
    expect(tagsAt(11, 59)).toEqual([{ key: "amenity", value: "cafe" }]);
  });

  it("tarde [12:00, 20:00) → park + square", () => {
    expect(tagsAt(12)).toEqual([
      { key: "leisure", value: "park" },
      { key: "place", value: "square" },
    ]);
    expect(tagsAt(19, 59)).toEqual([
      { key: "leisure", value: "park" },
      { key: "place", value: "square" },
    ]);
  });

  it("noche [20:00, 24:00) → bar + pub", () => {
    expect(tagsAt(20)).toEqual([
      { key: "amenity", value: "bar" },
      { key: "amenity", value: "pub" },
    ]);
    expect(tagsAt(23, 59)).toEqual([
      { key: "amenity", value: "bar" },
      { key: "amenity", value: "pub" },
    ]);
  });
});

describe("joke dictionary collision invariant", () => {
  it("loads without throwing (no synonym collisions across concepts)", () => {
    expect(() => translateWish("amor", FIXED_NOON)).not.toThrow();
  });
});
