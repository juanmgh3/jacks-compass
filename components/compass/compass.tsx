"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import type { CSSProperties, ReactNode, TransitionEvent } from "react";

import {
  BEAT_IMPULSE,
  SIGMA_OPACITY,
  useCompassReactive,
  type NeedleGestureChannel,
  type ReactiveTick,
} from "@/hooks/use-compass-reactive";
import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion";
import { gaussian, wrap180 } from "@/lib/compass-reactive";
import { type DegradedMode } from "@/lib/degraded-mode";
import {
  BZ_IN,
  BZ_OUT,
  C,
  CARDINALS,
  CARDINAL_FONT_FAMILY,
  CARDINAL_LETTER_SPACING,
  CARD_R,
  FACE_R,
  NEEDLE_H,
  TICK_OUT,
  TICKS,
  VB,
  type TickDef,
} from "@/lib/dial-geometry";
import { ROMBO_FACETS } from "@/lib/rombo-art";

// Single <svg> at viewBox 240, three concentric layers sharing centre (120,120):
//   1. bezel  — FIXED turned-metal ring, lit from a fixed top light (never rotates).
//   2. rose   — the rotating index: tick track + cardinals (carries roseAngle).
//   3. needle — the floating brass rombo, spinning on its own centroid (needleAngle).
// Geometry is HANDOFF.md §4, adopted verbatim — not reprojected from the old 152.

// Bezel depth → light strength. Fixed (was a tuning slider in the handoff lab).
const BEZEL_DEPTH = 6;
const BEZEL_LIGHT = 0.35 + (Math.min(10, Math.max(1, BEZEL_DEPTH)) / 10) * 0.65;
const GROOVE_FIRST = BZ_IN + 3;
const GROOVE_LAST = BZ_OUT - 2;
const GROOVE_STEP = 1.7;

// Reduced-motion static halo: the resting floor the brightness lerp climbs from.
// Nominal (light-theme) values — near the needle the gaussian dominates, so the
// small per-theme floor difference is imperceptible. The live rAF halo reads the
// exact per-theme floor instead (use-compass-reactive).
const NOMINAL_MINOR_FLOOR = 0.45;
const NOMINAL_MAJOR_FLOOR = 0.8;
const REDUCED_HALO_THRESHOLD = 0.02;

const DEFAULT_SIZE = "100%";
const DEFAULT_ROSE_ANGLE = 0;
const DEFAULT_NEEDLE_ANGLE = 0;

const REACTIVE_TICKS: ReactiveTick[] = TICKS.map(
  ({ angle, isMajor, baseInner }) => ({ localAngle: angle, isMajor, baseInner }),
);

type GrooveRing = {
  radius: number;
  highlight: boolean;
};

function buildGrooves(): GrooveRing[] {
  const grooves: GrooveRing[] = [];
  for (let radius = GROOVE_FIRST; radius <= GROOVE_LAST; radius += GROOVE_STEP) {
    grooves.push({ radius, highlight: Math.round(radius) % 2 === 0 });
  }
  return grooves;
}

const GROOVES = buildGrooves();

// The ROMBO — the faceted brass needle, one point of the brand mark. Facet data
// lives in lib/rombo-art.ts so the onboarding needle-birth morph lands on the exact
// same geometry. Exported only so a render regression test can prove the refactor is
// byte-identical. Never mirrored, redrawn or retailed.
export function RomboArt() {
  return (
    <g>
      {ROMBO_FACETS.map((facet) => (
        <g key={facet.fill} transform={facet.transform}>
          <path d={facet.d} fill={facet.fill} />
        </g>
      ))}
    </g>
  );
}

// Measure the art at layout time and translate+scale so its centroid lands on
// (0,0) at height NEEDLE_H — it then spins on itself, never orbits.
function FloatingRombo() {
  const fitRef = useRef<SVGGElement | null>(null);
  useLayoutEffect(() => {
    const el = fitRef.current;
    if (!el) return;
    const box = el.getBBox();
    if (!box.height) return;
    const scale = NEEDLE_H / box.height;
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    el.setAttribute(
      "transform",
      `translate(${(-scale * cx).toFixed(3)} ${(-scale * cy).toFixed(3)}) scale(${scale.toFixed(5)})`,
    );
  }, []);
  return (
    <g className="jc-rombo" filter="url(#jc-rombo-shadow)">
      <g ref={fitRef}>
        <RomboArt />
      </g>
    </g>
  );
}

function CompassDefs() {
  return (
    <defs>
      <linearGradient id="jc-g-body" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" style={{ stopColor: "var(--mtl-top)" }} />
        <stop offset="0.5" style={{ stopColor: "var(--mtl-mid)" }} />
        <stop offset="1" style={{ stopColor: "var(--mtl-bot)" }} />
      </linearGradient>
      <linearGradient id="jc-g-spec" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" style={{ stopColor: "var(--mtl-spec)" }} />
        <stop offset="0.45" style={{ stopColor: "var(--mtl-spec)", stopOpacity: 0 }} />
        <stop offset="1" style={{ stopColor: "var(--mtl-spec)", stopOpacity: 0 }} />
      </linearGradient>
      <linearGradient id="jc-g-bevel" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" style={{ stopColor: "var(--mtl-bevel-a)" }} />
        <stop offset="1" style={{ stopColor: "var(--mtl-bevel-b)" }} />
      </linearGradient>
      <radialGradient id="jc-g-face" cx="0.5" cy="0.42" r="0.62">
        <stop offset="0" style={{ stopColor: "var(--face-c)" }} />
        <stop offset="1" style={{ stopColor: "var(--face-edge)" }} />
      </radialGradient>
      <filter id="jc-rombo-shadow" x="-40%" y="-40%" width="180%" height="180%">
        <feDropShadow className="jc-rombo-drop" dx="0" dy="1.6" stdDeviation="2.4" />
      </filter>
    </defs>
  );
}

// Fixed turned ring — concentric machining grooves under a fixed top light.
function TurnedBezel() {
  return (
    <g className="jc-bezel">
      <circle
        cx={0}
        cy={0}
        r={BZ_OUT + 0.5}
        fill="none"
        className="jc-bz-edge"
        strokeWidth={1}
        style={{ opacity: 0.87 }}
      />
      <circle cx={0} cy={0} r={BZ_OUT} fill="url(#jc-g-body)" />
      {GROOVES.map(({ radius, highlight }) => (
        <circle
          key={radius.toFixed(1)}
          cx={0}
          cy={0}
          r={radius}
          fill="none"
          className={highlight ? "jc-groove-hi" : "jc-groove-lo"}
          strokeWidth={highlight ? 0.8 : 0.7}
          style={{ opacity: (highlight ? 0.9 : 0.8) * BEZEL_LIGHT }}
        />
      ))}
      <circle
        cx={0}
        cy={0}
        r={BZ_OUT - 2}
        fill="none"
        stroke="url(#jc-g-spec)"
        strokeWidth={2.4}
        style={{ opacity: BEZEL_LIGHT }}
      />
      <circle
        cx={0}
        cy={0}
        r={BZ_IN + 1.5}
        fill="none"
        stroke="url(#jc-g-bevel)"
        strokeWidth={4}
        style={{ opacity: 0.6 + 0.4 * BEZEL_LIGHT }}
      />
    </g>
  );
}

function reducedHaloStyle(
  tick: TickDef,
  roseAngle: number,
  needleAngle: number,
): CSSProperties | undefined {
  const distance = Math.abs(wrap180(tick.angle + roseAngle - needleAngle));
  const falloff = gaussian(distance, SIGMA_OPACITY);
  if (falloff < REDUCED_HALO_THRESHOLD) return undefined;
  const floor = tick.isMajor ? NOMINAL_MAJOR_FLOOR : NOMINAL_MINOR_FLOOR;
  return { strokeOpacity: floor + (1 - floor) * falloff };
}

type CompassProps = {
  size?: number | string;
  roseAngle?: number;
  needleAngle?: number;
  animateNeedle?: boolean;
  onNeedleSettled?: () => void;
  spin?: boolean;
  degradedMode?: DegradedMode;
  emptyNonce?: number;
  // Joke-search theater triggers, same nonce contract as emptyNonce. Ignored in
  // honest mode (no bearing to lock onto) and under reduced motion.
  hesitationNonce?: number;
  wobbleNonce?: number;
  // The top-crossing pulse is the "found it" lock-on signal. With the rest states
  // now targeting 0° (top), the caller must gate it on a real destination or every
  // return-to-rest would fire the celebration.
  pulseEnabled?: boolean;
  // While true (the onboarding needle-birth morph is playing over the dial), hold
  // the needle at its 0° rest and defer the honest-mode gestures, so the morph's
  // 0° landing and the live needle coincide. Releasing it seeds the honest entry
  // beat, which then breathes the needle to its neutral — one continuous gesture.
  holdNeedleAtRest?: boolean;
  // Rendered over the dial inside the same box (the needle-birth overlay).
  overlay?: ReactNode;
};

export function Compass({
  size = DEFAULT_SIZE,
  roseAngle = DEFAULT_ROSE_ANGLE,
  needleAngle = DEFAULT_NEEDLE_ANGLE,
  animateNeedle = false,
  onNeedleSettled,
  spin = false,
  degradedMode,
  emptyNonce = 0,
  hesitationNonce = 0,
  wobbleNonce = 0,
  pulseEnabled = true,
  holdNeedleAtRest = false,
  overlay,
}: CompassProps) {
  const resolvedSize = typeof size === "number" ? `${size}px` : size;
  // Both degraded modes pin the rose north-up; honest also ghosts the cardinals
  // (it has no heading to assert), map-read keeps them (a valid north-up map).
  const effectiveRoseAngle = degradedMode ? 0 : roseAngle;

  const tickLineRefs = useRef<(SVGLineElement | null)[]>([]);
  const needleGroupRef = useRef<SVGGElement | null>(null);
  const roseGroupRef = useRef<SVGGElement | null>(null);
  const roseAngleRef = useRef(effectiveRoseAngle);
  const needleTargetRef = useRef(needleAngle);
  const spinningRef = useRef(spin);
  const pulseEnabledRef = useRef(pulseEnabled);
  const gestureRef = useRef<NeedleGestureChannel>({
    tremor: false,
    beat: null,
    sweepNonce: 0,
    hesitationNonce: 0,
    wobbleNonce: 0,
  });
  const prevHonestActiveRef = useRef(false);
  const prevEmptyNonceRef = useRef(emptyNonce);
  const prevHesitationNonceRef = useRef(hesitationNonce);
  const prevWobbleNonceRef = useRef(wobbleNonce);

  // Refs feed the rAF loop the live values without re-subscribing each render.
  // Written in an effect (not during render) so they update after each commit;
  // the loop reads them on its next frame, a negligible lag at sensor rate. While
  // the birth morph holds the needle, the target is pinned to 0° (its rest).
  useEffect(() => {
    roseAngleRef.current = effectiveRoseAngle;
    needleTargetRef.current = holdNeedleAtRest ? 0 : needleAngle;
    spinningRef.current = spin;
    pulseEnabledRef.current = pulseEnabled;
  });

  const reducedMotion = usePrefersReducedMotion();

  // Honest mode enables the idle tremor; becoming honest-active seeds the one-shot
  // "beat" velocity impulse (random sign so it never reads scripted). "Active"
  // excludes the held birth phase, so releasing the hold (not just entering honest)
  // seeds the beat — the needle then breathes from 0° to its neutral in one go.
  // Guarded on reduced motion: with the rAF off, a stale beat would fire a spurious
  // kick on a later switch back into motion.
  useEffect(() => {
    const honestActive = degradedMode === "honest" && !holdNeedleAtRest;
    gestureRef.current.tremor = honestActive;
    if (honestActive && !prevHonestActiveRef.current && !reducedMotion) {
      gestureRef.current.beat = (Math.random() < 0.5 ? -1 : 1) * BEAT_IMPULSE;
    }
    prevHonestActiveRef.current = honestActive;
  }, [degradedMode, holdNeedleAtRest, reducedMotion]);

  // Each new empty result bumps the loop's sweep nonce → one horizon scan.
  useEffect(() => {
    if (reducedMotion) {
      prevEmptyNonceRef.current = emptyNonce;
      return;
    }
    if (emptyNonce !== prevEmptyNonceRef.current) {
      prevEmptyNonceRef.current = emptyNonce;
      gestureRef.current.sweepNonce += 1;
    }
  }, [emptyNonce, reducedMotion]);

  // Joke-search theater, same forwarding shape as the sweep. Honest mode aims no
  // bearing, so both triggers are swallowed there (refs still advance, so leaving
  // honest mode later can't replay a stale bump).
  useEffect(() => {
    const swallow = reducedMotion || degradedMode === "honest";
    if (hesitationNonce !== prevHesitationNonceRef.current) {
      prevHesitationNonceRef.current = hesitationNonce;
      if (!swallow) gestureRef.current.hesitationNonce += 1;
    }
    if (wobbleNonce !== prevWobbleNonceRef.current) {
      prevWobbleNonceRef.current = wobbleNonce;
      if (!swallow) gestureRef.current.wobbleNonce += 1;
    }
  }, [hesitationNonce, wobbleNonce, reducedMotion, degradedMode]);

  // In motion mode the rAF owns the needle transform + tick halo; reduced motion
  // keeps the prop-driven transform + CSS lock and a static brightness-only halo.
  useCompassReactive({
    ticks: REACTIVE_TICKS,
    tickOuter: TICK_OUT,
    tickLineRefs,
    needleGroupRef,
    roseGroupRef,
    roseAngleRef,
    needleTargetRef,
    spinningRef,
    pulseEnabledRef,
    gestureRef,
    enabled: !reducedMotion,
  });

  const handleNeedleTransitionEnd = (
    event: TransitionEvent<SVGGElement>,
  ): void => {
    if (event.propertyName === "transform") onNeedleSettled?.();
  };

  const needleClassName = [
    "jc-needle",
    reducedMotion && animateNeedle ? "jc-needle-lock" : null,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="jc-dial-block flex flex-col items-center gap-4">
      <div
        role="img"
        style={{ width: resolvedSize, height: resolvedSize }}
        className="relative"
      >
        <svg
          viewBox={`0 0 ${VB} ${VB}`}
          className="block h-full w-full overflow-visible"
          aria-hidden="true"
        >
          <CompassDefs />
          <g transform={`translate(${C} ${C})`}>
            <TurnedBezel />

            <circle cx={0} cy={0} r={FACE_R} fill="url(#jc-g-face)" style={{ opacity: 0.1 }} />
            <circle
              cx={0}
              cy={0}
              r={FACE_R - 1}
              fill="none"
              className="jc-face-rim"
              strokeWidth={3}
              style={{ opacity: 0.5 + 0.5 * BEZEL_LIGHT }}
            />

            <g
              ref={roseGroupRef}
              transform={
                reducedMotion ? `rotate(${effectiveRoseAngle})` : undefined
              }
            >
              <g strokeLinecap="round">
                {TICKS.map((tick, index) => (
                  <line
                    key={tick.angle}
                    ref={(element) => {
                      tickLineRefs.current[index] = element;
                    }}
                    className={tick.isMajor ? "jc-tick-major" : "jc-tick-minor"}
                    x1={0}
                    y1={-TICK_OUT}
                    x2={0}
                    y2={-tick.baseInner}
                    transform={`rotate(${tick.angle})`}
                    style={
                      reducedMotion
                        ? reducedHaloStyle(
                            tick,
                            effectiveRoseAngle,
                            needleAngle,
                          )
                        : undefined
                    }
                  />
                ))}
              </g>
              <g
                className={
                  degradedMode === "honest"
                    ? "jc-cardinals jc-cardinals--ghost"
                    : "jc-cardinals"
                }
              >
                {CARDINALS.map(({ label, angle, fill, fontSize, fontWeight }) => {
                  const radians = (angle * Math.PI) / 180;
                  const x = Math.sin(radians) * CARD_R;
                  const y = -Math.cos(radians) * CARD_R;
                  return (
                    <text
                      key={label}
                      className={label === "N" ? undefined : "jc-cardinal-sub"}
                      x={x}
                      y={y}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontFamily={CARDINAL_FONT_FAMILY}
                      fontSize={fontSize}
                      fontWeight={fontWeight}
                      letterSpacing={CARDINAL_LETTER_SPACING}
                      fill={fill}
                    >
                      {label}
                    </text>
                  );
                })}
              </g>
            </g>

            {reducedMotion ? (
              <g
                className={needleClassName}
                transform={`rotate(${needleAngle})`}
                onTransitionEnd={handleNeedleTransitionEnd}
              >
                <FloatingRombo />
              </g>
            ) : (
              <g ref={needleGroupRef} className={needleClassName}>
                <FloatingRombo />
              </g>
            )}
          </g>
        </svg>
        {overlay}
      </div>
    </div>
  );
}
