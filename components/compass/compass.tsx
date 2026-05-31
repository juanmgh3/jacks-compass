"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import type { CSSProperties, TransitionEvent } from "react";

import {
  SIGMA_OPACITY,
  useCompassReactive,
  type ReactiveTick,
} from "@/hooks/use-compass-reactive";
import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion";
import { gaussian, wrap180 } from "@/lib/compass-reactive";

// Single <svg> at viewBox 240, three concentric layers sharing centre (120,120):
//   1. bezel  — FIXED turned-metal ring, lit from a fixed top light (never rotates).
//   2. rose   — the rotating index: tick track + cardinals (carries roseAngle).
//   3. needle — the floating brass rombo, spinning on its own centroid (needleAngle).
// Geometry is HANDOFF.md §4, adopted verbatim — not reprojected from the old 152.

const VB = 240;
const C = 120;

const BZ_OUT = 118; // bezel outer edge
const BZ_IN = 95; // bezel inner wall / face rim
const FACE_R = 94; // recessed face
const TICK_OUT = 90; // tick track outer end (all ticks)
const TICK_MINOR_IN = 85; // minor tick inner end (length 5)
const TICK_MAJOR_IN = 81; // major tick inner end (length 9)
const CARD_R = 71; // cardinal-letter centre radius
const NEEDLE_H = 128; // rombo total height (tip ≈ r64, clear of the index)

const TICK_STEP_DEGREES = 5;
const MAJOR_TICK_DIVISOR = 30;
const TOTAL_DEGREES = 360;
const CARDINAL_ANGLES = new Set<number>([0, 90, 180, 270]);

const CARDINAL_FONT_FAMILY = "var(--font-sans), system-ui, sans-serif";
const CARDINAL_LETTER_SPACING = "0.12em";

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

type TickDef = {
  angle: number;
  isMajor: boolean;
  baseInner: number;
};

function buildTicks(): TickDef[] {
  const ticks: TickDef[] = [];
  for (let angle = 0; angle < TOTAL_DEGREES; angle += TICK_STEP_DEGREES) {
    if (CARDINAL_ANGLES.has(angle)) continue;
    const isMajor = angle % MAJOR_TICK_DIVISOR === 0;
    ticks.push({
      angle,
      isMajor,
      baseInner: isMajor ? TICK_MAJOR_IN : TICK_MINOR_IN,
    });
  }
  return ticks;
}

const TICKS = buildTicks();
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

type Cardinal = {
  label: "N" | "E" | "S" | "W";
  angle: number;
  fill: string;
  fontSize: number;
  fontWeight: number;
};

const CARDINALS: ReadonlyArray<Cardinal> = [
  { label: "N", angle: 0, fill: "var(--north)", fontSize: 13, fontWeight: 700 },
  { label: "E", angle: 90, fill: "var(--cardinal-sub)", fontSize: 11, fontWeight: 600 },
  { label: "S", angle: 180, fill: "var(--cardinal-sub)", fontSize: 11, fontWeight: 600 },
  { label: "W", angle: 270, fill: "var(--cardinal-sub)", fontSize: 11, fontWeight: 600 },
];

// The ROMBO — transcribed verbatim from ROMBO-final.svg (faceted brass, one point
// of the brand mark). Never mirrored, redrawn or retailed.
function RomboArt() {
  return (
    <g>
      <g transform="matrix(0.646359,0,0,-1.136713,351.144191,2203.532302)">
        <path
          d="M993.5,1263.89C1003.223,1191.422 1053.15,1164.676 1120.46,1157.699L993.5,1473.508C978.295,1402.915 959.463,1332.15 993.5,1263.89Z"
          fill="rgb(205,149,35)"
        />
      </g>
      <g transform="matrix(0.646359,0,0,-1.136713,351.144191,2396.950052)">
        <path
          d="M993.806,1202.058L1120.46,1327.855L993.5,1434.063C946.941,1358.537 952.018,1281.009 993.806,1202.058Z"
          fill="rgb(214,163,59)"
        />
      </g>
      <g transform="matrix(-0.646359,0,0,-1.136713,1635.460011,2396.950052)">
        <path
          d="M993.194,1202.058L1119.848,1327.855C1069.533,1408.634 1028.394,1438.631 993.5,1434.063L993.194,1202.058Z"
          fill="rgb(250,220,127)"
        />
      </g>
      <g transform="matrix(-0.643364,0,0,-1.129468,1632.484709,2192.857289)">
        <path
          d="M993.5,1262.563L1120.436,1155.673L993.5,1473.508L993.5,1262.563Z"
          fill="rgb(240,204,105)"
        />
      </g>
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
  degraded?: boolean;
  degradedHint?: string;
};

export function Compass({
  size = DEFAULT_SIZE,
  roseAngle = DEFAULT_ROSE_ANGLE,
  needleAngle = DEFAULT_NEEDLE_ANGLE,
  animateNeedle = false,
  onNeedleSettled,
  spin = false,
  degraded = false,
  degradedHint,
}: CompassProps) {
  const resolvedSize = typeof size === "number" ? `${size}px` : size;
  const effectiveRoseAngle = degraded ? 0 : roseAngle;

  const tickLineRefs = useRef<(SVGLineElement | null)[]>([]);
  const needleGroupRef = useRef<SVGGElement | null>(null);
  const roseGroupRef = useRef<SVGGElement | null>(null);
  const roseAngleRef = useRef(effectiveRoseAngle);
  const needleTargetRef = useRef(needleAngle);
  const spinningRef = useRef(spin);

  // Refs feed the rAF loop the live values without re-subscribing each render.
  // Written in an effect (not during render) so they update after each commit;
  // the loop reads them on its next frame, a negligible lag at sensor rate.
  useEffect(() => {
    roseAngleRef.current = effectiveRoseAngle;
    needleTargetRef.current = needleAngle;
    spinningRef.current = spin;
  });

  const reducedMotion = usePrefersReducedMotion();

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
    enabled: !reducedMotion,
  });

  const handleNeedleTransitionEnd = (
    event: TransitionEvent<SVGGElement>,
  ): void => {
    if (event.propertyName === "transform") onNeedleSettled?.();
  };

  const needleClassName = [
    "jc-needle",
    spin
      ? "jc-needle-spin"
      : reducedMotion && animateNeedle
        ? "jc-needle-lock"
        : null,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="flex flex-col items-center gap-4">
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
      </div>

      {degraded && degradedHint ? (
        <p className="aside-serif text-center">{degradedHint}</p>
      ) : null}
    </div>
  );
}
