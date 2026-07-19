// Pure math for the joke-search hesitation theater (the rAF engine consumes it in
// hooks/use-compass-reactive.ts). Phases 1-2 (descontrol, frenado) are scripted
// here; phase 3 (fijación) is deliberately NOT scripted — the plan ends
// HESITATION_LEAD_DEG short of the target and hands the needle to the live damped
// spring, whose underdamped settle provides the overshoot-and-lock. Spec ranges
// come from the design system (CLAUDE.md "Compass hesitation choreography").

const PHASE1_MS_MIN = 500;
const PHASE1_MS_MAX = 800;
const PHASE1_TURNS_MIN = 1;
const PHASE1_TURNS_MAX = 1.5;
const PHASE2_MS_MIN = 600;
const PHASE2_MS_MAX = 1100;
const PHASE2_TURNS_MIN = 0.5;
const PHASE2_TURNS_MAX = 1;
// The frenado ease-out from the spec: cubic-bezier(.16, 1, .3, 1).
const FRENADO_X1 = 0.16;
const FRENADO_Y1 = 1;
const FRENADO_X2 = 0.3;
const FRENADO_Y2 = 1;

// How far short of the target the script stops. The spring closes this gap, so
// the visible lock-on is real physics (overshoot included), not keyframes.
export const HESITATION_LEAD_DEG = 30;

// Repeat joke searches in the same session: a brief wobble instead of the full
// theater — one ±5° sine cycle over 300ms, layered as a target offset.
export const WOBBLE_DURATION_MS = 300;
export const WOBBLE_AMP_DEG = 5;

export type HesitationPlan = {
  startAngle: number;
  endAngle: number;
  phase1Ms: number;
  phase2Ms: number;
  phase1Rotation: number;
  phase2Rotation: number;
};

const lerp = (min: number, max: number, t: number) => min + (max - min) * t;

// Evaluate a CSS-style cubic bezier easing (P0=(0,0), P3=(1,1)) at time-fraction
// t: solve x(u) = t for the curve parameter u (Newton with bisection fallback),
// then return y(u).
export function cubicBezier01(
  t: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;

  const sample = (u: number, a: number, b: number) => {
    const inv = 1 - u;
    return 3 * inv * inv * u * a + 3 * inv * u * u * b + u * u * u;
  };
  const derivative = (u: number, a: number, b: number) => {
    const inv = 1 - u;
    return 3 * inv * inv * a + 6 * inv * u * (b - a) + 3 * u * u * (1 - b);
  };

  let u = t;
  for (let i = 0; i < 8; i += 1) {
    const slope = derivative(u, x1, x2);
    if (slope < 1e-6) break;
    u -= (sample(u, x1, x2) - t) / slope;
  }

  if (u < 0 || u > 1 || Math.abs(sample(u, x1, x2) - t) > 1e-6) {
    let low = 0;
    let high = 1;
    for (let i = 0; i < 32; i += 1) {
      u = (low + high) / 2;
      if (sample(u, x1, x2) < t) low = u;
      else high = u;
    }
  }

  return sample(u, y1, y2);
}

// Build one randomized run of the theater. The end angle is derived from the
// target so the final frame is `(whole turns · 360) + target − lead` — the
// continuous-rotation invariant from the spec: since rotate(θ) is visually
// identical mod 360, the later spring handoff can normalize without a snap. The
// target is the trigger-time bearing; live drift during the theater is absorbed
// by the spring in phase 3.
export function planHesitation(
  startAngle: number,
  targetAngle: number,
  random: () => number = Math.random,
): HesitationPlan {
  const phase1Ms = lerp(PHASE1_MS_MIN, PHASE1_MS_MAX, random());
  const phase2Ms = lerp(PHASE2_MS_MIN, PHASE2_MS_MAX, random());
  const phase1Turns = lerp(PHASE1_TURNS_MIN, PHASE1_TURNS_MAX, random());
  const phase2Turns = lerp(PHASE2_TURNS_MIN, PHASE2_TURNS_MAX, random());

  const rawEnd = startAngle + (phase1Turns + phase2Turns) * 360;
  const desired = targetAngle - HESITATION_LEAD_DEG;
  const wholeTurns = Math.round((rawEnd - desired) / 360);
  const endAngle = desired + wholeTurns * 360;

  const total = endAngle - startAngle;
  const phase1Share = phase1Turns / (phase1Turns + phase2Turns);

  return {
    startAngle,
    endAngle,
    phase1Ms,
    phase2Ms,
    phase1Rotation: total * phase1Share,
    phase2Rotation: total * (1 - phase1Share),
  };
}

// Scripted needle angle at `elapsedMs` into the plan: phase 1 spins linearly
// (descontrol), phase 2 brakes along the frenado bezier. `done` flips once both
// phases have elapsed — the caller then hands the needle to the spring.
export function hesitationAngle(
  elapsedMs: number,
  plan: HesitationPlan,
): { angle: number; done: boolean } {
  if (elapsedMs <= plan.phase1Ms) {
    const t = Math.max(elapsedMs, 0) / plan.phase1Ms;
    return { angle: plan.startAngle + plan.phase1Rotation * t, done: false };
  }

  const t = Math.min((elapsedMs - plan.phase1Ms) / plan.phase2Ms, 1);
  const eased = cubicBezier01(t, FRENADO_X1, FRENADO_Y1, FRENADO_X2, FRENADO_Y2);
  return {
    angle: plan.startAngle + plan.phase1Rotation + plan.phase2Rotation * eased,
    done: t >= 1,
  };
}

// One full sine cycle: out to +amp, through zero to −amp, home. Zero outside the
// window so the caller can add it unconditionally.
export function wobbleOffset(elapsedMs: number): number {
  if (elapsedMs < 0 || elapsedMs > WOBBLE_DURATION_MS) return 0;
  return (
    WOBBLE_AMP_DEG * Math.sin((2 * Math.PI * elapsedMs) / WOBBLE_DURATION_MS)
  );
}
