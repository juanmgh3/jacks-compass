"use client";

import { useEffect } from "react";
import type { RefObject } from "react";

import {
  gaussian,
  hexToRgb,
  lerpRgb,
  rgbString,
  stepSpring,
  wrap180,
  type Rgb,
  type SpringState,
} from "@/lib/compass-reactive";

// ============================================================
// Reactive compass effect module
// One requestAnimationFrame loop drives: (1) a damped-spring needle follower,
// (2) a first-order low-pass that smooths the rose angle (raw magnetometer noise),
// (3) a gaussian brightness/length halo on the ticks nearest the needle, and
// (4) an edge-triggered pulse as the needle crosses the top. The halo and pulse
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

      const target = needleTargetRef.current ?? 0;
      spring = stepSpring(
        spring,
        target,
        dt,
        SPRING_STIFFNESS,
        SPRING_DAMPING,
      );
      const needleAngle = spring.angle;
      const roseTarget = roseAngleRef.current ?? 0;
      roseSmoothed =
        roseSmoothed === null
          ? roseTarget
          : roseSmoothed +
            (roseTarget - roseSmoothed) * (1 - Math.exp(-ROSE_SMOOTHING_RATE * dt));
      const rose = roseSmoothed;
      const spinning = spinningRef.current ?? false;

      // While the confused-wish spin runs, the CSS animation owns the transform;
      // the spring keeps advancing (so it resumes cleanly) but we don't write.
      const needleEl = needleGroupRef.current;
      if (needleEl && !spinning) {
        needleEl.setAttribute("transform", `rotate(${needleAngle.toFixed(3)})`);
      }

      // The rose tracks north regardless of the needle spin, so it writes always.
      const roseEl = roseGroupRef.current;
      if (roseEl) {
        roseEl.setAttribute("transform", `rotate(${rose.toFixed(3)})`);
      }

      // Edge-triggered pulse as the needle crosses the top, refractory-guarded.
      const fromTop = Math.abs(wrap180(needleAngle));
      if (armed && !spinning && fromTop < PULSE_TRIGGER_EPSILON_DEG) {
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
  ]);
}
