"use client";

import { useContinuousAngle } from "@/hooks/use-continuous-angle";
import { useDeviceOrientation } from "@/hooks/use-device-orientation";

import { Compass } from "./compass";

type LiveCompassProps = {
  size?: number | string;
  degradedHint?: string;
};

export function LiveCompass({ size, degradedHint }: LiveCompassProps) {
  const { heading } = useDeviceOrientation();

  // The rose counter-rotates against the heading so its N keeps pointing at
  // true north as the device turns.
  const roseAngle = useContinuousAngle(heading === null ? null : -heading);

  return <Compass size={size} roseAngle={roseAngle} degradedHint={degradedHint} />;
}
