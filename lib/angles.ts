const FULL_CIRCLE_DEGREES = 360;
const HALF_CIRCLE_DEGREES = 180;

// Signed delta in [-180, 180) to rotate from `fromDeg` to `toDeg` the short way.
// The double modulo normalizes any input magnitude (a continuous accumulator
// grows unbounded), so the result is correct across the 0°/360° seam.
export function shortestRotation(fromDeg: number, toDeg: number): number {
  const delta =
    (((toDeg - fromDeg + HALF_CIRCLE_DEGREES) % FULL_CIRCLE_DEGREES) +
      FULL_CIRCLE_DEGREES) %
    FULL_CIRCLE_DEGREES;
  return delta - HALF_CIRCLE_DEGREES;
}

// The needle's on-screen angle in [0, 360): a destination's true-north bearing
// rotated into the device frame. Facing the bearing (heading === bearing) points
// the needle straight up (0); turning the phone right (heading grows) swings the
// needle left, keeping it locked on the world target as the device rotates.
export function relativeBearing(bearingDeg: number, headingDeg: number): number {
  return (
    (((bearingDeg - headingDeg) % FULL_CIRCLE_DEGREES) + FULL_CIRCLE_DEGREES) %
    FULL_CIRCLE_DEGREES
  );
}
