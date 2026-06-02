"use client";

import { useDeviceOrientation } from "@/hooks/use-device-orientation";
import { degradedModeFrom, type DegradedMode } from "@/lib/degraded-mode";
import { detectSettingsTarget } from "@/lib/platform";

// The single live read of "position but no heading", derived from the same
// orientation singleton the gate watches. Returns null when a heading is present
// (or pending) — i.e. the normal compass. Client-only: every call site sits
// behind the geolocation gate, and the server snapshot is `idle` → null, so no
// hydration mismatch.
export function useDegradedMode(): DegradedMode | null {
  const { status } = useDeviceOrientation();
  return degradedModeFrom(status, detectSettingsTarget());
}
