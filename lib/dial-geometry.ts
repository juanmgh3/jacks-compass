// Authoritative dial geometry — the compass coordinate system (viewBox 240,
// centre 120) from the Claude Design handoff §4, adopted verbatim. Extracted from
// compass.tsx so other surfaces (the onboarding grid) derive their ticks and
// radii from the SAME source as the live dial, never a parallel brand geometry.
// Pure data + a builder: no React, no "use client" — safe to import anywhere.

export const VB = 240;
export const C = 120;

export const BZ_OUT = 118; // bezel outer edge
export const BZ_IN = 95; // bezel inner wall / face rim
export const FACE_R = 94; // recessed face
export const TICK_OUT = 90; // tick track outer end (all ticks)
export const TICK_MINOR_IN = 85; // minor tick inner end (length 5)
export const TICK_MAJOR_IN = 81; // major tick inner end (length 9)
export const CARD_R = 71; // cardinal-letter centre radius

export const NEEDLE_H = 128; // rombo total height (tip ≈ r64, clear of the index)

// Honest-mode resting angle for the needle: a deliberately non-cardinal offset so
// a magnetometer-less needle never reads as "pointing north" (0°) or any other
// heading. The idle tremor breathes symmetrically around it; tunable on-device.
export const NEUTRAL_ANGLE = 18;

export const TICK_STEP_DEGREES = 5;
export const MAJOR_TICK_DIVISOR = 30;
export const TOTAL_DEGREES = 360;
export const CARDINAL_ANGLES = new Set<number>([0, 90, 180, 270]);

export const CARDINAL_FONT_FAMILY = "var(--font-sans), system-ui, sans-serif";
export const CARDINAL_LETTER_SPACING = "0.12em";

export type TickDef = {
  angle: number;
  isMajor: boolean;
  baseInner: number;
};

// 60 minor + 8 major ticks (68 total): the cardinals are omitted at
// 0/90/180/270 because the N/E/S/W letters occupy those slots.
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

export const TICKS: ReadonlyArray<TickDef> = buildTicks();

export type Cardinal = {
  label: "N" | "E" | "S" | "W";
  angle: number;
  fill: string;
  fontSize: number;
  fontWeight: number;
};

export const CARDINALS: ReadonlyArray<Cardinal> = [
  { label: "N", angle: 0, fill: "var(--north)", fontSize: 13, fontWeight: 700 },
  { label: "E", angle: 90, fill: "var(--cardinal-sub)", fontSize: 11, fontWeight: 600 },
  { label: "S", angle: 180, fill: "var(--cardinal-sub)", fontSize: 11, fontWeight: 600 },
  { label: "W", angle: 270, fill: "var(--cardinal-sub)", fontSize: 11, fontWeight: 600 },
];
