import { type Locale } from "./i18n";

const METERS_PER_KM = 1000;
const METER_ROUNDING = 10;
const KM_FRACTION_DIGITS = 1;

export type DistanceParts = { num: string; unit: string };

// Rounds the distance and picks the unit once. Both the string and the parts
// derive from here, so the unit is never recovered by re-parsing a formatted
// number — Intl.NumberFormat can place a non-breaking space or other separators
// inside the number, which a naive split on " " would silently mishandle.
// Metres round to the nearest 10 m to absorb GPS jitter; from 1 km the value
// switches to kilometres with one decimal and the locale's decimal separator.
function distanceParts(meters: number, locale: Locale): DistanceParts {
  const rounded = Math.round(meters / METER_ROUNDING) * METER_ROUNDING;
  if (rounded < METERS_PER_KM) {
    return { num: String(rounded), unit: "m" };
  }
  const num = new Intl.NumberFormat(locale, {
    minimumFractionDigits: KM_FRACTION_DIGITS,
    maximumFractionDigits: KM_FRACTION_DIGITS,
  }).format(rounded / METERS_PER_KM);
  return { num, unit: "km" };
}

// Formats a straight-line distance for display ("320 m", "1.2 km" / "1,2 km").
export function formatDistance(meters: number, locale: Locale): string {
  const { num, unit } = distanceParts(meters, locale);
  return `${num} ${unit}`;
}

// The same value split into number and unit so the result block can tint the
// unit (--brass-deep) apart from the number, taken straight from the rounding
// logic rather than by re-parsing the formatted string.
export function formatDistanceParts(
  meters: number,
  locale: Locale,
): DistanceParts {
  return distanceParts(meters, locale);
}
