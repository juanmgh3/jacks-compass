import { describe, expect, it } from "vitest";

import { IDLE_SUGGESTIONS } from "./idle-suggestions";
import { classifyWish } from "./wish-classification";

describe("IDLE_SUGGESTIONS", () => {
  it("loads without throwing the recognized-wish invariant", () => {
    expect(Array.isArray(IDLE_SUGGESTIONS)).toBe(true);
  });

  it("every chip term resolves to a recognized wish in both locales", () => {
    for (const { en, es } of IDLE_SUGGESTIONS) {
      expect(classifyWish(en).kind).not.toBe("unrecognized");
      expect(classifyWish(es).kind).not.toBe("unrecognized");
    }
  });
});
