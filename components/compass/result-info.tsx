"use client";

import { useState } from "react";

import { BreathingLoader } from "@/components/loaders/breathing-loader";
import {
  haversineDistance,
  initialBearing,
  type Coordinates,
} from "@/lib/bearing";
import { bearingName } from "@/lib/bearing-name";
import { formatDistanceParts } from "@/lib/format-distance";
import { type Locale } from "@/lib/i18n";

const FULL_CIRCLE_DEGREES = 360;

type ResultInfoCopy = {
  foundHeading: string;
  revealHint: string;
  revealLabel: string;
  unnamedPoi: string;
  distanceUnavailable: string;
};

// Degraded-found copy: no heading, so the bearing is suppressed and the readout
// leans on distance (in prose) + the recovery tail. `body` carries a `{distance}`
// token interpolated from the live haversine reading.
type DegradedFoundCopy = {
  headline: string;
  body: string;
  tail: string;
};

type ResultInfoProps = {
  destination: Coordinates;
  poiName: string | null;
  origin: Coordinates | null;
  locale: Locale;
  copy: ResultInfoCopy;
  degraded?: DegradedFoundCopy;
  forceReveal?: boolean;
};

export function ResultInfo({
  destination,
  poiName,
  origin,
  locale,
  copy,
  degraded,
  forceReveal = false,
}: ResultInfoProps) {
  const [revealed, setRevealed] = useState(false);
  const [coveredDestination, setCoveredDestination] =
    useState<Coordinates | null>(null);

  // Re-cover whenever a new search lands on a fresh destination object — the
  // same adjust-state-during-render trigger the needle uses to re-lock.
  if (destination !== coveredDestination) {
    setCoveredDestination(destination);
    setRevealed(false);
  }

  const readout =
    origin === null
      ? null
      : {
          dist: formatDistanceParts(
            haversineDistance(origin, destination),
            locale,
          ),
          bearingDeg: initialBearing(origin, destination),
        };

  const name = poiName ?? copy.unnamedPoi;

  // Arrival auto-lifts the foil: at the destination there is nothing left to
  // tease, so the name reads plainly without the tap.
  const showName = revealed || forceReveal;

  const foil = (
    <div aria-live="polite" className="jc-foil-wrap">
      {showName ? (
        <p className="result-foil-lift jc-result-name">{name}</p>
      ) : (
        <button
          type="button"
          aria-pressed={revealed}
          aria-label={copy.revealLabel}
          onClick={() => setRevealed(true)}
          className="jc-result-foilbtn"
        >
          {copy.revealHint}
          <BreathingLoader size={15} revMs={9000} />
        </button>
      )}
    </div>
  );

  // Degraded-found: no bearing (we have no heading), distance carried in prose.
  if (degraded) {
    const distanceText = readout
      ? `${readout.dist.num} ${readout.dist.unit}`
      : null;
    return (
      <div className="jc-result">
        <p className="jc-degraded-headline">{degraded.headline}</p>
        <p className="jc-degraded-body">
          {distanceText
            ? degraded.body.replace("{distance}", distanceText)
            : copy.distanceUnavailable}
        </p>
        <p className="jc-degraded-tail">{degraded.tail}</p>
        {foil}
      </div>
    );
  }

  return (
    <div className="jc-result">
      <p className="jc-found-label">{copy.foundHeading}</p>

      {readout === null ? (
        <p className="jc-dist">{copy.distanceUnavailable}</p>
      ) : (
        <>
          <p className="jc-dist">
            <span className="jc-dist-num">{readout.dist.num}</span>
            <span className="jc-dist-unit">{readout.dist.unit}</span>
          </p>
          <p className="jc-bearing">
            <span className="jc-bearing-deg">
              {Math.round(readout.bearingDeg) % FULL_CIRCLE_DEGREES}°
            </span>
            <span className="jc-bearing-dot" aria-hidden>
              ·
            </span>
            <span className="jc-bearing-card">
              {bearingName(readout.bearingDeg, locale)}
            </span>
          </p>
        </>
      )}

      {foil}
    </div>
  );
}
