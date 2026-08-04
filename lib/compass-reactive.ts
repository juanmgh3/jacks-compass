import { shortestRotation } from "@/lib/angles";

// Pure math for the reactive compass layer (the rAF engine lives in
// hooks/use-compass-reactive.ts). Kept side-effect-free and unit-tested so the
// human can retune the tuning constants on-device against predictable behaviour.

// Shortest signed wrap into [-180, 180). `wrap180(x)` is exactly
// `shortestRotation(0, x)`; named here to match the reactive spec's vocabulary
// (angular distance, spring error). Reuses the tested implementation in angles.ts.
export function wrap180(deg: number): number {
  return shortestRotation(0, deg);
}

// The confused-wish spin hand-off. When the spring-owned spin releases, the needle
// must resume toward the live target WITHOUT unwinding — keep turning the way it was
// spinning until it reaches the target, then let the spring decelerate into it
// (overshoot + bounce = "magnetic recapture"). This returns the mod-360
// representative of `target` that lies AHEAD of `angle` in the spin direction: for
// positive `direction` the representative in the half-open interval
// (angle, angle + 360]; for negative direction, in [angle - 360, angle).
export function aheadRepresentative(
  angle: number,
  target: number,
  direction: number,
): number {
  const raw = (((target - angle) % 360) + 360) % 360; // [0, 360)
  if (direction >= 0) {
    return angle + (raw === 0 ? 360 : raw);
  }
  return angle + (raw === 0 ? -360 : raw - 360);
}

// Unnormalized gaussian falloff peaking at 1 when d === 0. `sigma` is the
// half-width in degrees; the reactive layer feeds it the angular distance from a
// tick to the needle.
export function gaussian(distanceDeg: number, sigma: number): number {
  return Math.exp(-(distanceDeg * distanceDeg) / (2 * sigma * sigma));
}

// The empty-search "horizon scan": a driven target OFFSET (degrees) added on top
// of the needle's live base over a normalized 0→1 progress. One sine cycle sweeps
// the offset out to +peak, back through neutral to −peak, and home to 0 — "looked
// across the horizon, nothing there". The follower spring turns this clean curve
// into something organic (lag + a little overshoot); the residual end velocity is
// part of that release, not a glitch.
export function sweepOffset(progress: number, peakDeg: number): number {
  const t = progress < 0 ? 0 : progress > 1 ? 1 : progress;
  return Math.sin(2 * Math.PI * t) * peakDeg;
}

export type SpringState = {
  angle: number;
  velocity: number;
};

// Below these thresholds the spring is treated as at rest and snapped exactly
// onto the target — a real orientation tool must have zero steady-state error,
// never wandering a fraction of a degree off the bearing it points at.
const SETTLE_ANGLE_EPSILON = 0.05; // degrees
const SETTLE_VELOCITY_EPSILON = 0.5; // degrees / second
// Cap the integration step so a long frame (tab refocus, GC pause) can't make
// semi-implicit Euler explode; longer frames are split into stable substeps.
const MAX_SUBSTEP_SECONDS = 1 / 120;

// Advance a damped-spring follower one frame toward `target`. Uses shortest-arc
// error so it crosses the 0°/360° seam the short way, and semi-implicit Euler
// (substepped) for stability. `stiffness`/`damping` come from the effect module;
// damping below 2·sqrt(stiffness) is underdamped — it overshoots then settles.
export function stepSpring(
  state: SpringState,
  target: number,
  dtSeconds: number,
  stiffness: number,
  damping: number,
): SpringState {
  if (dtSeconds <= 0) return state;

  let { angle, velocity } = state;
  let remaining = dtSeconds;

  while (remaining > 0) {
    const step = Math.min(remaining, MAX_SUBSTEP_SECONDS);
    const error = wrap180(target - angle);
    const acceleration = stiffness * error - damping * velocity;
    velocity += acceleration * step;
    angle += velocity * step;
    remaining -= step;
  }

  if (
    Math.abs(wrap180(target - angle)) < SETTLE_ANGLE_EPSILON &&
    Math.abs(velocity) < SETTLE_VELOCITY_EPSILON
  ) {
    return { angle: target, velocity: 0 };
  }

  return { angle, velocity };
}

export type Rgb = {
  r: number;
  g: number;
  b: number;
};

// Parse a `#rgb` or `#rrggbb` hex string. Custom properties read back via
// getComputedStyle().getPropertyValue return the authored value verbatim, and the
// dial colour tokens (--brass, --ink-tertiary, --ink-secondary) are all hex.
export function hexToRgb(hex: string): Rgb {
  const value = hex.trim().replace(/^#/, "");
  const full =
    value.length === 3
      ? value
          .split("")
          .map((c) => c + c)
          .join("")
      : value;
  return {
    r: parseInt(full.slice(0, 2), 16),
    g: parseInt(full.slice(2, 4), 16),
    b: parseInt(full.slice(4, 6), 16),
  };
}

// Linear RGB interpolation. `t` clamped to [0, 1]; t=0 → a, t=1 → b.
export function lerpRgb(a: Rgb, b: Rgb, t: number): Rgb {
  const clamped = t < 0 ? 0 : t > 1 ? 1 : t;
  return {
    r: Math.round(a.r + (b.r - a.r) * clamped),
    g: Math.round(a.g + (b.g - a.g) * clamped),
    b: Math.round(a.b + (b.b - a.b) * clamped),
  };
}

export function rgbString({ r, g, b }: Rgb): string {
  return `rgb(${r}, ${g}, ${b})`;
}
