import { type Locale } from "./i18n";

const FULL_CIRCLE_DEGREES = 360;
const SECTOR_DEGREES = 45;
const SECTOR_COUNT = 8;

// Eight-point compass abbreviations, localized and north-centred (sector 0 spans
// [-22.5°, 22.5°)). Spanish names the western points O / SO / NO (Oeste), where
// English uses W / SW / NW.
const COMPASS_POINTS: Record<Locale, readonly string[]> = {
  en: ["N", "NE", "E", "SE", "S", "SW", "W", "NW"],
  es: ["N", "NE", "E", "SE", "S", "SO", "O", "NO"],
};

// Names a bearing (degrees clockwise from true north) as its nearest 8-point
// compass abbreviation in the active locale. Any input is normalized into
// [0, 360), so out-of-range or negative bearings name correctly.
export function bearingName(bearingDeg: number, locale: Locale): string {
  const normalized =
    ((bearingDeg % FULL_CIRCLE_DEGREES) + FULL_CIRCLE_DEGREES) %
    FULL_CIRCLE_DEGREES;
  const index = Math.round(normalized / SECTOR_DEGREES) % SECTOR_COUNT;
  return COMPASS_POINTS[locale][index];
}
