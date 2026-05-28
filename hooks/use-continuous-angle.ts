"use client";

import { useState } from "react";

import { shortestRotation } from "@/lib/angles";

// Accumulates a target angle (deg) into a continuous, unbounded value so the
// number never jumps at the 0°/360° seam — a downstream CSS/Framer transition
// then always animates the short way instead of spinning the long way round.
// `target === null` (no sensor) holds the last value; the first non-null target
// seeds the accumulator directly so there is no spin-up from 0.
//
// Uses the React "adjust state during render" pattern instead of a ref or an
// effect: `next` is computed absolutely from the committed state, so re-running
// the render (e.g. StrictMode in dev) yields the same value rather than
// accumulating twice.
export function useContinuousAngle(target: number | null): number {
  const [continuous, setContinuous] = useState(0);
  const [lastTarget, setLastTarget] = useState<number | null>(null);

  if (target !== null && target !== lastTarget) {
    const next =
      lastTarget === null
        ? target
        : continuous + shortestRotation(continuous, target);
    setContinuous(next);
    setLastTarget(target);
    return next;
  }

  return continuous;
}
