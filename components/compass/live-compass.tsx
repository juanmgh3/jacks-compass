"use client";

import { useState } from "react";
import type { ReactNode } from "react";

import { useContinuousAngle } from "@/hooks/use-continuous-angle";
import { useDeviceOrientation } from "@/hooks/use-device-orientation";
import { useGeolocation } from "@/hooks/use-geolocation";
import { relativeBearing } from "@/lib/angles";
import { initialBearing, type Coordinates } from "@/lib/bearing";
import { type DegradedMode } from "@/lib/degraded-mode";
import { NEUTRAL_ANGLE } from "@/lib/dial-geometry";

import { Compass } from "./compass";

type LiveCompassProps = {
  size?: number | string;
  destination?: Coordinates | null;
  confused?: boolean;
  // Deliberate return to rest: when true (outside a found/searching result) the
  // needle relaxes to screen-up (0°) rather than holding the last bearing.
  atRest?: boolean;
  arrived?: boolean;
  degradedMode?: DegradedMode;
  emptyNonce?: number;
  hesitationNonce?: number;
  wobbleNonce?: number;
  // The onboarding needle-birth overlay, and the flag that holds the live needle at
  // 0° rest underneath it until the morph lands and hands off.
  overlay?: ReactNode;
  birthActive?: boolean;
};

export function LiveCompass({
  size,
  destination = null,
  confused = false,
  atRest = false,
  arrived = false,
  degradedMode,
  emptyNonce = 0,
  hesitationNonce = 0,
  wobbleNonce = 0,
  overlay,
  birthActive = false,
}: LiveCompassProps) {
  const { heading } = useDeviceOrientation();
  const { coords } = useGeolocation();

  // The rose counter-rotates against the heading so its N keeps pointing at
  // true north as the device turns. In both degraded modes <Compass> pins the
  // rose north-up itself, so this held value is unused there.
  const roseAngle = useContinuousAngle(heading === null ? null : -heading);

  // Needle target, in priority order — the two rests outrank the reading mode,
  // since both mean "stop aiming":
  //  - honest: a fixed non-cardinal neutral — no heading, so no bearing; the
  //    gesture channel breathes/sweeps it instead. Unaffected by the rests below.
  //  - arrived: the same neutral. You are there; the compass has nothing left to
  //    point at. Outranks mapRead too, so a desktop that reaches the POI also rests.
  //  - atRest (mapRead/normal): screen-up rest (0°). In normal mode this is rest in
  //    the DEVICE frame by design — the needle relaxes straight up on the dial
  //    regardless of heading, rather than freezing on the last POI. Mutually
  //    exclusive with arrived in practice (that one lives inside a found result).
  //  - mapRead (desktop): the ABSOLUTE azimuth, no heading subtraction, since the
  //    rose is pinned north-up (screen-up = north).
  //  - normal: the bearing rotated into the device frame, tracking as it turns.
  // Null (no destination/coords/heading) holds the needle inert; useContinuousAngle
  // tracks seam-safe and survives a transient sensor dropout by holding the last value.
  const needleTarget =
    degradedMode === "honest"
      ? NEUTRAL_ANGLE
      : arrived
        ? NEUTRAL_ANGLE
        : atRest
          ? 0
          : degradedMode === "mapRead"
            ? coords && destination
              ? initialBearing(coords, destination)
              : null
            : coords && destination && heading !== null
              ? relativeBearing(initialBearing(coords, destination), heading)
              : null;
  const needleAngle = useContinuousAngle(needleTarget);

  // The lock eases the needle from its current angle to a freshly acquired
  // bearing once — the settle is the "found it" moment — then live tracking
  // updates the angle directly instead of lagging behind every reading. Each
  // new destination re-arms the one-shot lock. Adjust-state-during-render (the
  // same pattern useContinuousAngle uses) rather than an effect.
  const [needleSettled, setNeedleSettled] = useState(false);
  const [lockedDestination, setLockedDestination] =
    useState<Coordinates | null>(null);
  if (destination !== lockedDestination) {
    setLockedDestination(destination);
    if (destination !== null) setNeedleSettled(false);
  }

  return (
    <Compass
      size={size}
      roseAngle={roseAngle}
      needleAngle={needleAngle}
      // Honest mode has no bearing to lock onto — keep the needle truly static
      // (no one-shot ease) so only the gesture channel moves it. map-read aims a
      // real azimuth, so it keeps the lock-on settle.
      animateNeedle={!needleSettled && degradedMode !== "honest"}
      onNeedleSettled={() => setNeedleSettled(true)}
      spin={confused}
      // The lock-on pulse only belongs to a real aimed destination — rest states
      // also park the needle at top now, and homecoming is not a "found it".
      pulseEnabled={destination !== null}
      degradedMode={degradedMode}
      emptyNonce={emptyNonce}
      hesitationNonce={hesitationNonce}
      wobbleNonce={wobbleNonce}
      holdNeedleAtRest={birthActive}
      overlay={overlay}
    />
  );
}
