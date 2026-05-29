import { type Locale } from "./i18n";

const METERS_PER_KM = 1000;
const METER_ROUNDING = 10;
const KM_FRACTION_DIGITS = 1;

// Formats a straight-line distance for display. Metres are rounded to the
// nearest 10 m to absorb GPS jitter so the readout doesn't flicker on every
// fix; from 1 km the value switches to kilometres with one decimal and the
// locale's decimal separator ("1.2 km" in en, "1,2 km" in es).
export function formatDistance(meters: number, locale: Locale): string {
  const rounded = Math.round(meters / METER_ROUNDING) * METER_ROUNDING;
  if (rounded < METERS_PER_KM) {
    return `${rounded} m`;
  }
  const kilometres = new Intl.NumberFormat(locale, {
    minimumFractionDigits: KM_FRACTION_DIGITS,
    maximumFractionDigits: KM_FRACTION_DIGITS,
  }).format(rounded / METERS_PER_KM);
  return `${kilometres} km`;
}
