"use client";

import { useState } from "react";

import { useContinuousAngle } from "@/hooks/use-continuous-angle";
import { useDeviceOrientation } from "@/hooks/use-device-orientation";
import { useGeolocation } from "@/hooks/use-geolocation";
import { relativeBearing } from "@/lib/angles";
import { initialBearing, type Coordinates } from "@/lib/bearing";

import { Compass } from "./compass";

type LiveCompassProps = {
  size?: number | string;
  degradedHint?: string;
  destination?: Coordinates | null;
};

export function LiveCompass({
  size,
  degradedHint,
  destination = null,
}: LiveCompassProps) {
  const { heading } = useDeviceOrientation();
  const { coords } = useGeolocation();

  // The rose counter-rotates against the heading so its N keeps pointing at
  // true north as the device turns.
  const roseAngle = useContinuousAngle(heading === null ? null : -heading);

  // Needle target is the destination's bearing rotated into the device frame,
  // recomputed each orientation update so it stays locked on the real-world
  // point as the phone turns. Null (no destination/coords/heading) holds the
  // needle inert; useContinuousAngle keeps tracking seam-safe and survives a
  // transient sensor dropout by holding the last value.
  const needleTarget =
    coords && destination && heading !== null
      ? relativeBearing(initialBearing(coords, destination), heading)
      : null;
  const needleAngle = useContinuousAngle(needleTarget);

  // The lock eases the needle from rest to the first acquired bearing once; the
  // transition is dropped on settle so live tracking updates the angle directly
  // instead of lagging behind every reading.
  const [needleSettled, setNeedleSettled] = useState(false);

  return (
    <Compass
      size={size}
      roseAngle={roseAngle}
      needleAngle={needleAngle}
      animateNeedle={!needleSettled}
      onNeedleSettled={() => setNeedleSettled(true)}
      degradedHint={degradedHint}
    />
  );
}
