"use client";

import { Sparkles } from "lucide-react";
import { useState } from "react";

import { haversineDistance, type Coordinates } from "@/lib/bearing";
import { formatDistance } from "@/lib/format-distance";
import { type Locale } from "@/lib/i18n";

type ResultInfoCopy = {
  revealHint: string;
  revealLabel: string;
  unnamedPoi: string;
  distanceUnavailable: string;
};

type ResultInfoProps = {
  destination: Coordinates;
  poiName: string | null;
  origin: Coordinates | null;
  locale: Locale;
  copy: ResultInfoCopy;
};

export function ResultInfo({
  destination,
  poiName,
  origin,
  locale,
  copy,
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

  const distanceText =
    origin === null
      ? copy.distanceUnavailable
      : formatDistance(haversineDistance(origin, destination), locale);

  const name = poiName ?? copy.unnamedPoi;

  return (
    <div className="flex flex-col items-center gap-2">
      <p className="text-sm tabular-nums text-ink-secondary">{distanceText}</p>

      <div aria-live="polite">
        {revealed ? (
          <p className="result-foil-lift text-lg font-medium text-ink">{name}</p>
        ) : (
          <button
            type="button"
            aria-pressed={revealed}
            aria-label={copy.revealLabel}
            onClick={() => setRevealed(true)}
            className="result-foil inline-flex items-center gap-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass"
          >
            {copy.revealHint}
            <Sparkles size={16} strokeWidth={1.6} aria-hidden />
          </button>
        )}
      </div>
    </div>
  );
}
