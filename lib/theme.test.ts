import { describe, expect, it } from "vitest";

import {
  isThemePreference,
  resolveTheme,
  THEME_INIT_SCRIPT,
  THEME_STORAGE_KEY,
} from "./theme";

describe("resolveTheme — explicit preferences ignore the system scheme", () => {
  it("returns the chosen theme regardless of prefersDark", () => {
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("light", false)).toBe("light");
    expect(resolveTheme("dark", true)).toBe("dark");
    expect(resolveTheme("dark", false)).toBe("dark");
  });
});

describe("resolveTheme — system follows the OS scheme", () => {
  it("maps prefersDark to dark/light", () => {
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme("system", false)).toBe("light");
  });
});

describe("isThemePreference — narrows stored/raw values", () => {
  it("accepts the three valid preferences", () => {
    expect(isThemePreference("system")).toBe(true);
    expect(isThemePreference("light")).toBe(true);
    expect(isThemePreference("dark")).toBe(true);
  });

  it("rejects anything else, including null and unrelated strings", () => {
    expect(isThemePreference(null)).toBe(false);
    expect(isThemePreference("")).toBe(false);
    expect(isThemePreference("Dark")).toBe(false);
    expect(isThemePreference("auto")).toBe(false);
  });
});

describe("THEME_INIT_SCRIPT — the no-flash inline script", () => {
  it("references the storage key and sets data-theme", () => {
    expect(THEME_INIT_SCRIPT).toContain(JSON.stringify(THEME_STORAGE_KEY));
    expect(THEME_INIT_SCRIPT).toContain("e.dataset.theme=t");
  });

  it("is a self-contained, guarded IIFE (safe to inline)", () => {
    expect(THEME_INIT_SCRIPT.startsWith("(function(){try{")).toBe(true);
    expect(THEME_INIT_SCRIPT.endsWith("}catch(_){}})();")).toBe(true);
  });
});
