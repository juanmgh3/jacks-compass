import type { TransitionEvent } from "react";

const VIEWBOX_SIZE = 152;
const CENTER = 76;

const TICK_OUTER_RADIUS = 70;
const TICK_MINOR_INNER_RADIUS = 67;
const TICK_MAJOR_INNER_RADIUS = 64;
const TICK_STEP_DEGREES = 5;
const MAJOR_TICK_DIVISOR = 30;
const TOTAL_DEGREES = 360;
const CARDINAL_ANGLES = new Set<number>([0, 90, 180, 270]);

const CARDINAL_RADIUS = 58;
const CARDINAL_FONT_FAMILY =
  "var(--font-sans), system-ui, -apple-system, sans-serif";
const CARDINAL_LETTER_SPACING = "0.14em";

const NEEDLE_HALF_LENGTH = 52;
const NEEDLE_BASE_HALF_WIDTH = 2.02;
const NEEDLE_TIP_HALF_WIDTH = 0.6;

const HUB_RING_RADIUS = 6.45;
const HUB_CORE_RADIUS = 4.85;

const DEFAULT_SIZE = "100%";
const DEFAULT_ROSE_ANGLE = 0;
const DEFAULT_NEEDLE_ANGLE = 38;

type Cardinal = {
  label: "N" | "E" | "S" | "W";
  angle: number;
  fill: string;
  fontSize: number;
  fontWeight: number;
};

const CARDINALS: ReadonlyArray<Cardinal> = [
  { label: "N", angle: 0, fill: "var(--north)", fontSize: 12, fontWeight: 700 },
  { label: "E", angle: 90, fill: "var(--ink-tertiary)", fontSize: 11, fontWeight: 500 },
  { label: "S", angle: 180, fill: "var(--ink-tertiary)", fontSize: 11, fontWeight: 500 },
  { label: "W", angle: 270, fill: "var(--ink-tertiary)", fontSize: 11, fontWeight: 500 },
];

type TickAngles = {
  minor: number[];
  major: number[];
};

function getTickAngles(): TickAngles {
  const minor: number[] = [];
  const major: number[] = [];

  for (let angle = 0; angle < TOTAL_DEGREES; angle += TICK_STEP_DEGREES) {
    const isMajorCandidate = angle % MAJOR_TICK_DIVISOR === 0;
    if (isMajorCandidate) {
      if (!CARDINAL_ANGLES.has(angle)) major.push(angle);
    } else {
      minor.push(angle);
    }
  }

  return { minor, major };
}

const NEEDLE_NORTH_POINTS = [
  `${-NEEDLE_BASE_HALF_WIDTH},0`,
  `${NEEDLE_BASE_HALF_WIDTH},0`,
  `${NEEDLE_TIP_HALF_WIDTH},${-NEEDLE_HALF_LENGTH}`,
  `${-NEEDLE_TIP_HALF_WIDTH},${-NEEDLE_HALF_LENGTH}`,
].join(" ");

const NEEDLE_SOUTH_POINTS = [
  `${-NEEDLE_BASE_HALF_WIDTH},0`,
  `${NEEDLE_BASE_HALF_WIDTH},0`,
  `${NEEDLE_TIP_HALF_WIDTH},${NEEDLE_HALF_LENGTH}`,
  `${-NEEDLE_TIP_HALF_WIDTH},${NEEDLE_HALF_LENGTH}`,
].join(" ");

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
  const ticks = getTickAngles();

  const handleNeedleTransitionEnd = (
    event: TransitionEvent<SVGGElement>,
  ): void => {
    if (event.propertyName === "transform") onNeedleSettled?.();
  };

  return (
    <div className="flex flex-col items-center gap-4">
      <div
        role="img"
        style={{ width: resolvedSize, height: resolvedSize }}
        className="relative rounded-full bg-bg ring-1 ring-inset ring-line"
      >
        <svg
          viewBox={`0 0 ${VIEWBOX_SIZE} ${VIEWBOX_SIZE}`}
          className="block h-full w-full"
          aria-hidden="true"
        >
          <g transform={`translate(${CENTER} ${CENTER})`}>
            <g transform={`rotate(${effectiveRoseAngle})`}>
              <g
                className="compass-tick-minor"
                strokeWidth={1}
                strokeLinecap="round"
              >
                {ticks.minor.map((angle) => (
                  <line
                    key={`minor-${angle}`}
                    x1={0}
                    y1={-TICK_OUTER_RADIUS}
                    x2={0}
                    y2={-TICK_MINOR_INNER_RADIUS}
                    transform={`rotate(${angle})`}
                  />
                ))}
              </g>
              <g
                className="compass-tick-major"
                strokeWidth={1}
                strokeLinecap="round"
              >
                {ticks.major.map((angle) => (
                  <line
                    key={`major-${angle}`}
                    x1={0}
                    y1={-TICK_OUTER_RADIUS}
                    x2={0}
                    y2={-TICK_MAJOR_INNER_RADIUS}
                    transform={`rotate(${angle})`}
                  />
                ))}
              </g>
              {CARDINALS.map(({ label, angle, fill, fontSize, fontWeight }) => {
                const radians = (angle * Math.PI) / 180;
                const x = Math.sin(radians) * CARDINAL_RADIUS;
                const y = -Math.cos(radians) * CARDINAL_RADIUS;
                return (
                  <text
                    key={label}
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

            <g
              transform={`rotate(${needleAngle})`}
              className={
                spin
                  ? "compass-needle-spin"
                  : animateNeedle
                    ? "compass-needle-lock"
                    : undefined
              }
              onTransitionEnd={handleNeedleTransitionEnd}
            >
              <polygon points={NEEDLE_NORTH_POINTS} fill="var(--brass)" />
              <polygon
                points={NEEDLE_SOUTH_POINTS}
                fill="var(--ink-secondary)"
              />
            </g>

            <circle cx={0} cy={0} r={HUB_RING_RADIUS} fill="var(--bg)" />
            <circle cx={0} cy={0} r={HUB_CORE_RADIUS} fill="var(--ink)" />
          </g>
        </svg>
      </div>

      {degraded && degradedHint ? (
        <p className="aside-serif text-center">{degradedHint}</p>
      ) : null}
    </div>
  );
}
