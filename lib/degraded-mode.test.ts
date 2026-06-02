import { describe, expect, it } from "vitest";

import { degradedModeFrom } from "./degraded-mode";

describe("degradedModeFrom", () => {
  it("returns null while a heading is present or pending", () => {
    expect(degradedModeFrom("granted", "iosBrowser")).toBeNull();
    expect(degradedModeFrom("idle", "desktop")).toBeNull();
    expect(degradedModeFrom("awaiting-gesture", "iosBrowser")).toBeNull();
    expect(degradedModeFrom("prompting", "android")).toBeNull();
  });

  it("treats desktop with no heading as map-read", () => {
    expect(degradedModeFrom("unsupported", "desktop")).toBe("mapRead");
    expect(degradedModeFrom("denied", "desktop")).toBe("mapRead");
  });

  it("treats any handheld with no heading as honest", () => {
    expect(degradedModeFrom("unsupported", "android")).toBe("honest");
    expect(degradedModeFrom("denied", "android")).toBe("honest");
    expect(degradedModeFrom("denied", "iosBrowser")).toBe("honest");
    expect(degradedModeFrom("unsupported", "iosStandalone")).toBe("honest");
  });

  it("defaults an unknown target to honest", () => {
    expect(degradedModeFrom("unsupported", "unknown")).toBe("honest");
  });
});
