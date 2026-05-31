import { describe, expect, it } from "vitest";

import { swapLocaleInPath } from "./locale-path";

describe("swapLocaleInPath — replaces the leading locale segment", () => {
  it("swaps the bare locale root", () => {
    expect(swapLocaleInPath("/en", "es")).toBe("/es");
    expect(swapLocaleInPath("/es", "en")).toBe("/en");
  });

  it("preserves the rest of the path", () => {
    expect(swapLocaleInPath("/en/list/123", "es")).toBe("/es/list/123");
    expect(swapLocaleInPath("/es/foo", "en")).toBe("/en/foo");
  });

  it("preserves a trailing slash", () => {
    expect(swapLocaleInPath("/en/", "es")).toBe("/es/");
  });

  it("is a no-op when the target equals the current locale", () => {
    expect(swapLocaleInPath("/en/list", "en")).toBe("/en/list");
  });
});

describe("swapLocaleInPath — defensive no-prefix fallback", () => {
  it("prepends the locale when the path has no locale segment", () => {
    expect(swapLocaleInPath("/foo", "es")).toBe("/es/foo");
  });

  it("maps the bare root to the locale root", () => {
    expect(swapLocaleInPath("/", "es")).toBe("/es");
  });
});
