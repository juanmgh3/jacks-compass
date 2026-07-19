"use client";

import { useEffect } from "react";
import type { RefObject } from "react";

import {
  hesitationAngle,
  planHesitation,
  WOBBLE_DURATION_MS,
  wobbleOffset,
  type HesitationPlan,
} from "@/lib/compass-hesitation";
import {
  aheadRepresentative,
  gaussian,
  hexToRgb,
  lerpRgb,
  rgbString,
  stepSpring,
  sweepOffset,
  wrap180,
  type Rgb,
  type SpringState,
} from "@/lib/compass-reactive";

// ============================================================
// Reactive compass effect module
// One requestAnimationFrame loop drives: (1) a damped-spring needle follower,
// (2) a first-order low-pass that smooths the rose angle (raw magnetometer noise),
// (3) a gaussian brightness/length halo on the ticks nearest the needle,
// (4) an edge-triggered pulse as the needle crosses the top, and (5) the
// joke-search hesitation theater (lib/compass-hesitation.ts). The halo and pulse
// read the needle's LIVE sprung angle against the SMOOTHED rose, so the lit ticks
// and the visible rose never disagree. All writes are imperative (refs / inline
// style / attributes) — never per-tick setState. The constants below are meant to
// be retuned on-device, so they live at the top, trivially editable, never inlined.
// ============================================================

// Exported so the reduced-motion static halo (compass.tsx) lifts ticks from the
// same width as the live halo — one source for the brightness spread.
export const SIGMA_OPACITY = 12.5; // degrees — width of the brightness halo
const SIGMA_SIZE = 10.0; // degrees — width of the length-growth (tighter)
const PEAK_LENGTH = 1.5; // × — inner endpoint reach at peak
const OPACITY_CEILING = 1.0; // max lit opacity
const SPRING_STIFFNESS = 90;
const SPRING_DAMPING = 9.5;
// The confused-wish spin is spring-owned (no CSS animation). While spinning the loop
// bypasses stepSpring and eases an angular velocity toward SPIN_RATE_DEG_S (one turn
// per ~0.9s, the old --dur-horizon feel), first-order like ROSE_SMOOTHING_RATE. On
// release the carried velocity decelerates into the lock — overshoot and bounce.
const SPIN_RATE_DEG_S = 400; // degrees / second at full spin
const SPIN_RAMP_RATE = 6; // 1/seconds — how fast the spin winds up (release hands off to the spring)
// First-order low-pass on the ROSE angle only (the needle has its own spring). Rate
// in 1/seconds: higher = snappier, more in phase with the needle. Frame-rate
// independent via 1 - exp(-rate·dt). Retune on-device against the needle's feel.
const ROSE_SMOOTHING_RATE = 8;
const PULSE_INTENSITY = 0.67;
const PULSE_DURATION_MS = 300;

// Needle within ±this of top (0°) fires the pulse; it must leave a wider band
// before the trigger re-arms, so magnetometer jitter around top can't re-fire it.
const PULSE_TRIGGER_EPSILON_DEG = 2.5;
const PULSE_REARM_EPSILON_DEG = PULSE_TRIGGER_EPSILON_DEG * 2;
// Clamp a long frame (tab refocus, GC) so the spring integration stays sane.
const MAX_FRAME_SECONDS = 0.1;

// One-shot needle gestures, layered onto the SAME spring (no competing animation):
//  - degraded-entry "beat": a velocity impulse with target = neutral, so the
//    underdamped spring overshoots once or twice and decays slack at neutral in
//    ~0.8s — self-timed by the physics, never a hard-coded duration.
//  - empty-search "sweep": a transient target OFFSET (the horizon scan), driven
//    over SWEEP_DURATION_MS and added on top of the live base, so it layers over
//    the idle tremor rather than fighting it.
//  - honest-mode idle tremor: a symmetric, non-directional breath at rest, held
//    off until the beat has settled. All retunable on-device.
export const BEAT_IMPULSE = 500; // deg/s velocity seed → ~35° first overshoot
const BEAT_SETTLE_VEL = 1; // deg/s — below this the beat hands rest off to the tremor
const SWEEP_DURATION_MS = 1250;
const SWEEP_PEAK_DEG = 70;
const TREMOR_AMP = 1.5; // degrees of symmetric tremor around neutral
const TREMOR_PERIOD_MS = 4500;
const TREMOR_OMEGA = (2 * Math.PI) / TREMOR_PERIOD_MS;

// Input-only channel: React writes these, the rAF loop reads (and consumes the
// one-shot `beat`). Runtime scratch (the active sweep, the last nonce seen, the
// beat-settling latch) stays loop-local, like `pulse`/`armed`/`roseSmoothed`.
export type NeedleGestureChannel = {
  tremor: boolean;
  beat: number | null;
  sweepNonce: number;
  // Joke-search theater (lib/compass-hesitation.ts): hesitationNonce scripts the
  // full descontrol→frenado run then hands the needle back to the spring;
  // wobbleNonce layers the brief repeat-joke vacillation as a target offset.
  hesitationNonce: number;
  wobbleNonce: number;
};

export type ReactiveTick = {
  localAngle: number;
  isMajor: boolean;
  baseInner: number;
};

type Palette = {
  brass: Rgb;
  minorBase: Rgb;
  majorBase: Rgb;
  minorFloor: number;
  majorFloor: number;
};

type UseCompassReactiveParams = {
  ticks: ReactiveTick[];
  tickOuter: number;
  tickLineRefs: RefObject<(SVGLineElement | null)[]>;
  needleGroupRef: RefObject<SVGGElement | null>;
  roseGroupRef: RefObject<SVGGElement | null>;
  roseAngleRef: RefObject<number>;
  needleTargetRef: RefObject<number>;
  spinningRef: RefObject<boolean>;
  pulseEnabledRef: RefObject<boolean>;
  gestureRef: RefObject<NeedleGestureChannel>;
  enabled: boolean;
};

// Snappy ease-out decay: 1 at fire, 0 at the end of the pulse window.
function pulseEnvelope(progress: number): number {
  const remaining = 1 - progress;
  return remaining * remaining * remaining;
}

function readPalette(): Palette {
  const style = getComputedStyle(document.documentElement);
  const read = (name: string) => style.getPropertyValue(name).trim();
  const minorFloor = parseFloat(read("--tick-minor-floor"));
  const majorFloor = parseFloat(read("--tick-major-floor"));
  return {
    brass: hexToRgb(read("--brass")),
    minorBase: hexToRgb(read("--ink-tertiary")),
    majorBase: hexToRgb(read("--ink-secondary")),
    minorFloor: Number.isFinite(minorFloor) ? minorFloor : 0.45,
    majorFloor: Number.isFinite(majorFloor) ? majorFloor : 0.8,
  };
}

export function useCompassReactive({
  ticks,
  tickOuter,
  tickLineRefs,
  needleGroupRef,
  roseGroupRef,
  roseAngleRef,
  needleTargetRef,
  spinningRef,
  pulseEnabledRef,
  gestureRef,
  enabled,
}: UseCompassReactiveParams): void {
  useEffect(() => {
    if (!enabled) return;

    // Stable array (useRef never reassigns it; React mutates its slots), captured
    // so the cleanup reads the same live collection without the exhaustive-deps
    // "ref changed by cleanup time" warning.
    const tickLines = tickLineRefs.current;

    let palette = readPalette();
    const themeObserver = new MutationObserver(() => {
      palette = readPalette();
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });

    let spring: SpringState = {
      angle: needleTargetRef.current ?? 0,
      velocity: 0,
    };
    // First-order low-pass follower of the rose angle, seeded on the first frame so
    // it never sweeps in from 0. Operates in the continuous (unbounded) angle space
    // the rose target already lives in — no seam wrapping needed here.
    let roseSmoothed: number | null = null;
    let pulse: { tickIndex: number; start: number } | null = null;
    let armed = true;
    let previous = 0;
    let frame = 0;
    // Gesture scratch (loop-owned, never written by React): the active sweep, the
    // last sweep nonce consumed, and a latch that holds the idle tremor off until
    // the entry beat has settled.
    let sweep: { start: number } | null = null;
    let lastSweepNonce = gestureRef.current.sweepNonce;
    let beatSettling = false;
    let hesitation: { plan: HesitationPlan; start: number } | null = null;
    let lastHesitationNonce = gestureRef.current.hesitationNonce;
    let wobble: { start: number } | null = null;
    let lastWobbleNonce = gestureRef.current.wobbleNonce;
    // Tracks the spin flag across frames so the loop can detect the exact release
    // frame and re-seat the spun angle onto the target once (magnetic recapture).
    let wasSpinning = spinningRef.current ?? false;

    const nearestTickIndex = (needleAngle: number, rose: number): number => {
      let best = 0;
      let bestDistance = Infinity;
      for (let i = 0; i < ticks.length; i += 1) {
        const distance = Math.abs(
          wrap180(ticks[i].localAngle + rose - needleAngle),
        );
        if (distance < bestDistance) {
          bestDistance = distance;
          best = i;
        }
      }
      return best;
    };

    const render = (now: number): void => {
      const dt = previous
        ? Math.min((now - previous) / 1000, MAX_FRAME_SECONDS)
        : 0;
      previous = now;

      // Gestures, all feeding the one spring. Beat seeds velocity (consumed once);
      // tremor + sweep shape the target. With an idle channel this reduces to
      // `target = needleTargetRef.current ?? 0` — byte-equivalent to before.
      const gesture = gestureRef.current;
      if (gesture.beat !== null) {
        spring.velocity += gesture.beat;
        gesture.beat = null;
        beatSettling = true;
      }

      let target = needleTargetRef.current ?? 0;
      if (gesture.tremor && !beatSettling) {
        target += TREMOR_AMP * Math.sin(now * TREMOR_OMEGA);
      }
      if (gesture.sweepNonce !== lastSweepNonce) {
        lastSweepNonce = gesture.sweepNonce;
        if (!spinningRef.current) sweep = { start: now };
      }
      if (sweep) {
        const progress = (now - sweep.start) / SWEEP_DURATION_MS;
        if (progress >= 1) sweep = null;
        else target += sweepOffset(progress, SWEEP_PEAK_DEG);
      }
      if (gesture.wobbleNonce !== lastWobbleNonce) {
        lastWobbleNonce = gesture.wobbleNonce;
        if (!spinningRef.current) wobble = { start: now };
      }
      if (wobble) {
        const elapsed = now - wobble.start;
        if (elapsed >= WOBBLE_DURATION_MS) wobble = null;
        else target += wobbleOffset(elapsed);
      }

      // The hesitation theater scripts phases 1-2 (a re-trigger replans from the
      // current scripted angle); the confused spin cancels it (both are spring-owned
      // now — see below). Each scripted frame is mirrored into the spring state so
      // the halo/pulse read one authoritative angle and an interruption resumes
      // cleanly. On completion the angle is normalized to within ±180° of the LIVE
      // target — visually identical mod 360, so no snap — and the spring closes
      // the remaining lead-in: the overshoot-and-lock fijación is real physics.
      if (gesture.hesitationNonce !== lastHesitationNonce) {
        lastHesitationNonce = gesture.hesitationNonce;
        if (!spinningRef.current) {
          const from = hesitation
            ? hesitationAngle(now - hesitation.start, hesitation.plan).angle
            : spring.angle;
          hesitation = {
            plan: planHesitation(from, needleTargetRef.current ?? 0),
            start: now,
          };
        }
      }
      if (hesitation && spinningRef.current) hesitation = null;

      const spinning = spinningRef.current ?? false;

      if (spinning) {
        // Spring-owned confused spin: ease an angular velocity toward SPIN_RATE_DEG_S
        // (frame-rate-independent) and integrate it into the SAME spring state, so
        // the halo/pulse keep reading one authoritative angle and the exit hands the
        // velocity to stepSpring for free. Starting from the current spring.angle is
        // what kills the entry snap the old CSS `from { 0deg }` animation caused.
        const velocity =
          spring.velocity +
          (SPIN_RATE_DEG_S - spring.velocity) *
            (1 - Math.exp(-SPIN_RAMP_RATE * dt));
        spring = { angle: spring.angle + velocity * dt, velocity };
      } else if (hesitation) {
        const scripted = hesitationAngle(now - hesitation.start, hesitation.plan);
        if (scripted.done) {
          const liveTarget = needleTargetRef.current ?? 0;
          spring = {
            angle: liveTarget + wrap180(scripted.angle - liveTarget),
            velocity: 0,
          };
          hesitation = null;
        } else {
          spring = { angle: scripted.angle, velocity: 0 };
        }
      } else {
        // First frame after the spin releases: re-seat the accumulated angle onto
        // the target representative ahead of the needle's actual travel direction —
        // the needle catches AT the target and the carried velocity throws it past
        // for the overshoot-and-bounce (magnetic recapture). NOT velocity-zeroed.
        if (wasSpinning) {
          spring = {
            angle: aheadRepresentative(
              spring.angle,
              target,
              Math.sign(spring.velocity) || 1,
            ),
            velocity: spring.velocity,
          };
        }
        spring = stepSpring(
          spring,
          target,
          dt,
          SPRING_STIFFNESS,
          SPRING_DAMPING,
        );
      }
      wasSpinning = spinning;

      if (beatSettling && Math.abs(spring.velocity) < BEAT_SETTLE_VEL) {
        beatSettling = false;
      }
      const needleAngle = spring.angle;
      const roseTarget = roseAngleRef.current ?? 0;
      roseSmoothed =
        roseSmoothed === null
          ? roseTarget
          : roseSmoothed +
            (roseTarget - roseSmoothed) * (1 - Math.exp(-ROSE_SMOOTHING_RATE * dt));
      const rose = roseSmoothed;

      // The loop now always owns the needle transform — the confused spin included.
      const needleEl = needleGroupRef.current;
      if (needleEl) {
        needleEl.setAttribute("transform", `rotate(${needleAngle.toFixed(3)})`);
      }

      // The rose tracks north regardless of the needle spin, so it writes always.
      const roseEl = roseGroupRef.current;
      if (roseEl) {
        roseEl.setAttribute("transform", `rotate(${rose.toFixed(3)})`);
      }

      // Edge-triggered pulse as the needle crosses the top, refractory-guarded.
      // Suppressed while the theater spins the needle past top repeatedly, and
      // whenever no destination is aimed (pulseEnabledRef) — with the rest states
      // targeting 0° (top), an ungated pulse would celebrate every return home.
      const fromTop = Math.abs(wrap180(needleAngle));
      if (
        armed &&
        pulseEnabledRef.current &&
        !spinning &&
        !hesitation &&
        fromTop < PULSE_TRIGGER_EPSILON_DEG
      ) {
        pulse = { tickIndex: nearestTickIndex(needleAngle, rose), start: now };
        armed = false;
      } else if (fromTop > PULSE_REARM_EPSILON_DEG) {
        armed = true;
      }

      for (let i = 0; i < ticks.length; i += 1) {
        const line = tickLines[i];
        if (!line) continue;
        const tick = ticks[i];
        const floor = tick.isMajor ? palette.majorFloor : palette.minorFloor;
        const baseColor = tick.isMajor ? palette.majorBase : palette.minorBase;

        const distance = Math.abs(
          wrap180(tick.localAngle + rose - needleAngle),
        );
        const opacityFalloff = gaussian(distance, SIGMA_OPACITY);
        const sizeFalloff = gaussian(distance, SIGMA_SIZE);

        let opacity = floor + (OPACITY_CEILING - floor) * opacityFalloff;
        let litAmount = opacityFalloff;
        let lengthFactor = 1 + (PEAK_LENGTH - 1) * sizeFalloff;

        if (pulse && pulse.tickIndex === i) {
          const elapsed = now - pulse.start;
          if (elapsed >= PULSE_DURATION_MS) {
            pulse = null;
          } else {
            // Additive over the halo, with its own headroom: the lit tick is
            // already near the ceiling at top, so the pulse reads through a
            // length over-scale beyond PEAK_LENGTH plus a full-brass bloom,
            // decaying back to the halo value (not to rest — that would glitch).
            const env = pulseEnvelope(elapsed / PULSE_DURATION_MS);
            litAmount = Math.max(litAmount, env);
            lengthFactor += PULSE_INTENSITY * env;
            opacity = Math.max(opacity, OPACITY_CEILING);
            // KNOWN TENSION: near 0° the brass brightness halo lands in the
            // bezel's fixed top-light bright zone and can read washed. The length
            // over-scale above (which the bezel light does not wash) carries the
            // pulse there; if brightness reads invisible on-device, lean harder on
            // length rather than fudging the fixed bezel highlight.
          }
        }

        const inner = tickOuter - (tickOuter - tick.baseInner) * lengthFactor;
        const color = lerpRgb(baseColor, palette.brass, litAmount);

        // Inline style (not presentation attributes) so these beat the
        // `.jc-tick-* line` stylesheet rules; y2 is geometry, set as an attribute.
        line.style.strokeOpacity = String(opacity);
        line.style.stroke = rgbString(color);
        line.setAttribute("y2", String(-inner));
      }

      frame = requestAnimationFrame(render);
    };

    frame = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(frame);
      themeObserver.disconnect();
      // Hand the ticks back to the stylesheet floor + resting geometry, so a
      // switch into reduced-motion (which disables this loop) can't leave a
      // frozen halo from the last frame's inline writes.
      for (let i = 0; i < ticks.length; i += 1) {
        const line = tickLines[i];
        if (!line) continue;
        line.style.removeProperty("stroke-opacity");
        line.style.removeProperty("stroke");
        line.setAttribute("y2", String(-ticks[i].baseInner));
      }
    };
  }, [
    enabled,
    ticks,
    tickOuter,
    tickLineRefs,
    needleGroupRef,
    roseGroupRef,
    roseAngleRef,
    needleTargetRef,
    spinningRef,
    pulseEnabledRef,
    gestureRef,
  ]);
}
