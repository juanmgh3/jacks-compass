import { lerpRgb, type Rgb } from "@/lib/compass-reactive";
import { ROMBO_FACETS } from "@/lib/rombo-art";

// Pure math for the onboarding needle-birth morph (the rAF engine lives in
// hooks/use-needle-birth.ts). Side-effect-free and unit-tested so the timeline can
// be retuned on-device against predictable behaviour.
//
// The morph is a keyframe cross-dissolve: the real logo rose fades while the four
// narrow RomboArt needle facets hold lit, kindle (an ember in fill value only), and
// crystallise — their straight edges tension into RomboArt's curves with FIXED
// anchors, so the only visible shape change is the curving, never a resize.

// ============================================================
// Retunable timeline — fractions of the total, tuned on-device. The total is calm
// and brief, shorter than the 1.5–2.3s hesitation choreography (this is passive):
// a heavy artifact waking, not an energetic animation.
// ============================================================
export const NEEDLE_BIRTH_MS = 1600;

// The wide rose is scaled so its needle arm (punta-w) spans this fraction of
// NEEDLE_H on screen. Smaller keeps the lit rose contained inside the bezel. Hard
// floor ~0.55: the centred needle is NEEDLE_H tall (tips at ±64), so the N–S arms
// must reach past it to mask it at KF1 — below the floor the needle pokes out and
// the reveal breaks. Only the rose shrinks; the needle still lands at full NEEDLE_H
// (P_needle is untouched), so the hand-off to the live needle stays pixel-exact.
export const ROSE_ARM_SCALE = 0.6;

const ARM_FADE_END = 0.35; // punta-w (the wide needle arm) gone → rosa-intermedia
const REST_FADE_START = 0.3;
const REST_FADE_END = 0.65;
const KINDLE_PEAK = 0.5; // ember catches as the rose's light is poured in
const KINDLE_SETTLE_END = 0.65; // ember settled back onto the canonical fills
const CRYSTALLIZE_START = 0.6;
const CRYSTALLIZE_END = 1;

// The ember target: a warm near-white the canonical fills brighten TOWARD. Strength
// keeps it brass-tinted (never pure white) so it reads as an ember catching, not a
// glow. Both retunable on-device.
export const EMBER_RGB: Rgb = { r: 255, g: 243, b: 209 };
const EMBER_STRENGTH = 0.55;

// ============================================================
// Needle facet geometry, parsed from the canonical RomboArt path data so there is
// no second transcription to drift. Each facet is a triangle (three anchors) with
// three edges; an edge is either curved (two control points) or straight (null).
// ============================================================
type Point = readonly [number, number];

export type NeedleFacet = {
  readonly anchors: readonly [Point, Point, Point];
  // Three edges in order A0→A1, A1→A2, A2→A0; null is a straight edge.
  readonly edges: readonly [
    readonly [Point, Point] | null,
    readonly [Point, Point] | null,
    readonly [Point, Point] | null,
  ];
};

function numbersIn(segment: string): number[] {
  const matched = segment.match(/-?\d*\.?\d+/g);
  return matched ? matched.map(Number) : [];
}

// Parse the M + three-edge (L|C) + Z subset RomboArt uses. The closing edge returns
// to A0 explicitly, so the three edge endpoints are A1, A2, A0.
function parseFacet(d: string): NeedleFacet {
  const commands = d.match(/[MLCZ][^MLCZ]*/gi) ?? [];
  const anchors: Point[] = [];
  const edges: (readonly [Point, Point] | null)[] = [];

  for (const command of commands) {
    const type = command[0].toUpperCase();
    const values = numbersIn(command.slice(1));
    if (type === "M") {
      anchors.push([values[0], values[1]]);
    } else if (type === "L") {
      edges.push(null);
      anchors.push([values[0], values[1]]);
    } else if (type === "C") {
      edges.push([
        [values[0], values[1]],
        [values[2], values[3]],
      ]);
      anchors.push([values[4], values[5]]);
    }
  }

  return {
    anchors: [anchors[0], anchors[1], anchors[2]],
    edges: [edges[0], edges[1], edges[2]],
  };
}

function parseRgbFill(fill: string): Rgb {
  const [r, g, b] = numbersIn(fill);
  return { r, g, b };
}

export const NEEDLE_FACETS: readonly NeedleFacet[] = ROMBO_FACETS.map((facet) =>
  parseFacet(facet.d),
);
export const NEEDLE_FILLS: readonly Rgb[] = ROMBO_FACETS.map((facet) =>
  parseRgbFill(facet.fill),
);

// ============================================================
// Builders
// ============================================================
const ONE_THIRD = 1 / 3;
const TWO_THIRDS = 2 / 3;

function lerpPoint(from: Point, to: Point, t: number): Point {
  return [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t];
}

function formatNumber(value: number): string {
  return (Math.round(value * 1000) / 1000).toString();
}

function formatPoint(point: Point): string {
  return `${formatNumber(point[0])},${formatNumber(point[1])}`;
}

// The facet path at crystallisation parameter `c` (0 = all straight, 1 = RomboArt).
// Every edge is written as a cubic; straight edges use control points on the chord
// (a degenerate cubic that renders as the line). Only the control points move with
// `c` — the anchors are the same numbers at every `c`, so nothing translates.
export function needlePathAt(facet: NeedleFacet, c: number): string {
  const [a0, a1, a2] = facet.anchors;
  const starts: readonly Point[] = [a0, a1, a2];
  const ends: readonly Point[] = [a1, a2, a0];

  let d = `M${formatPoint(a0)}`;
  for (let edge = 0; edge < 3; edge += 1) {
    const from = starts[edge];
    const to = ends[edge];
    const chord1 = lerpPoint(from, to, ONE_THIRD);
    const chord2 = lerpPoint(from, to, TWO_THIRDS);
    const curve = facet.edges[edge];
    const control1 = lerpPoint(chord1, curve ? curve[0] : chord1, c);
    const control2 = lerpPoint(chord2, curve ? curve[1] : chord2, c);
    d += `C${formatPoint(control1)} ${formatPoint(control2)} ${formatPoint(to)}`;
  }
  return `${d}Z`;
}

// The kindled fill: the facet's own canonical fill brightened toward the ember by
// the live kindle amount (0 → canonical, 1 → peak ember). No separate glow layer.
export function kindleFill(canonical: Rgb, kindle: number): Rgb {
  return lerpRgb(canonical, EMBER_RGB, EMBER_STRENGTH * kindle);
}

// ============================================================
// Timeline (input: normalized progress t ∈ [0, 1])
// ============================================================
function clamp01(value: number): number {
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

// Decelerating ease that lands exactly on its target — no overshoot, which the
// crystallisation requires (it must stop on RomboArt, not spring past it).
function easeOut(t: number): number {
  const remaining = 1 - clamp01(t);
  return 1 - remaining * remaining * remaining;
}

function spanProgress(t: number, start: number, end: number): number {
  return clamp01((t - start) / (end - start));
}

// The wide punta-w arm fades first, reaching rosa-intermedia; the 12 rest follow.
export function armOpacityAt(t: number): number {
  return 1 - easeOut(spanProgress(t, 0, ARM_FADE_END));
}

export function restOpacityAt(t: number): number {
  return 1 - easeOut(spanProgress(t, REST_FADE_START, REST_FADE_END));
}

// Ember envelope: rises as the rose pours its light in, peaks, settles to canonical.
export function kindleAt(t: number): number {
  if (t <= 0) return 0;
  if (t < KINDLE_PEAK) return easeOut(t / KINDLE_PEAK);
  if (t < KINDLE_SETTLE_END) {
    return 1 - easeOut((t - KINDLE_PEAK) / (KINDLE_SETTLE_END - KINDLE_PEAK));
  }
  return 0;
}

// Straight → curved, eased in to the final shape with no overshoot.
export function crystallizeAt(t: number): number {
  return easeOut(spanProgress(t, CRYSTALLIZE_START, CRYSTALLIZE_END));
}
