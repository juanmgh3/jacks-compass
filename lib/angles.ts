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
