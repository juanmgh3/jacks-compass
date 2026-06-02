import type { OrientStatus } from "@/hooks/use-device-orientation";
import type { SettingsTarget } from "@/lib/platform";

// Degraded mode splits in two by who holds the device — the single source of
// truth for "we have a position but no heading". Pure + unit-tested; the gate's
// own `degradedCause` covers the disjoint `calibrationSkipped` case (heading is
// live there), so the two classifications can never contradict each other.

export type DegradedMode = "mapRead" | "honest";

// Only these orientation outcomes mean "no heading". granted/idle/prompting/
// awaiting-gesture all still have (or are about to have) a real heading.
const NO_ORIENTATION_STATUSES = new Set<OrientStatus>(["denied", "unsupported"]);

// Desktop never rotates a monitor → map-read: rose stays north-up and the needle
// aims the absolute azimuth (a valid map-convention compass). A handheld device
// is turned in the hand, so a north-up rose would assert an orientation we lack →
// honest: no bearing needle, distance + name only. Neither case recovers in-app —
// a WebKit orientation denial is remembered at the site level, clearable only
// from browser settings — so honest needs no further split. Unknown (SSR /
// unrecognized UA) defaults to honest: never assert an orientation we can't trust.
export function degradedModeFrom(
  status: OrientStatus,
  target: SettingsTarget,
): DegradedMode | null {
  if (!NO_ORIENTATION_STATUSES.has(status)) return null;
  return target === "desktop" ? "mapRead" : "honest";
}
