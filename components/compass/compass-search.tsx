"use client";

import { useCallback, useState } from "react";

import type { Dictionary } from "@/app/[locale]/dictionaries";
import { LiveCompass } from "@/components/compass/live-compass";
import {
  NeedleBirth,
  shouldPlayNeedleBirth,
} from "@/components/compass/needle-birth";
import { ResultInfo } from "@/components/compass/result-info";
import { SearchCombobox } from "@/components/compass/search-combobox";
import { PuntasLoader } from "@/components/loaders/puntas-loader";
import { FigureEightPrompt } from "@/components/permissions/figure-eight-prompt";
import {
  SEARCH_STATE_COPY,
  useCompassSearch,
  type SearchCopy,
} from "@/hooks/use-compass-search";
import { useDegradedMode } from "@/hooks/use-degraded-mode";
import { useGeolocation } from "@/hooks/use-geolocation";
import { isArrived } from "@/lib/arrival";
import { haversineDistance, type Coordinates } from "@/lib/bearing";
import { type Locale } from "@/lib/i18n";
import { IDLE_SUGGESTIONS } from "@/lib/idle-suggestions";

type CompassSearchProps = {
  size?: number | string;
  locale: Locale;
  copy: SearchCopy;
  degradedCopy: Dictionary["permissions"]["degraded"];
  wordmark: string;
  calibration: Dictionary["calibration"];
};

export function CompassSearch({
  size,
  locale,
  copy,
  degradedCopy,
  wordmark,
  calibration,
}: CompassSearchProps) {
  const { state, submit, emptyNonce } = useCompassSearch();
  const { coords } = useGeolocation();
  const degradedMode = useDegradedMode() ?? undefined;
  const [query, setQuery] = useState("");
  const [recalibrating, setRecalibrating] = useState(false);
  // First-run only: the rose-to-needle morph plays over the dial on this mount and
  // hands off to the live needle when it lands.
  const [birthActive, setBirthActive] = useState(shouldPlayNeedleBirth);
  const handleBirthComplete = useCallback(() => setBirthActive(false), []);

  const destination = state.status === "found" ? state.destination : null;
  const confused = state.status === "unrecognized";

  // Arrival: within ARRIVAL_ENTER_M of the found POI the needle rests and the
  // name auto-reveals, with hysteresis so GPS jitter near the threshold can't
  // flap the state. Reset on each new destination via adjust-state-during-render
  // (the same pattern LiveCompass uses to re-lock the needle), not an effect.
  const [arrived, setArrived] = useState(false);
  const [arrivalDestination, setArrivalDestination] =
    useState<Coordinates | null>(null);
  let arrivedBase = arrived;
  if (destination !== arrivalDestination) {
    setArrivalDestination(destination);
    arrivedBase = false;
  }
  const distanceMeters =
    destination && coords ? haversineDistance(coords, destination) : null;
  const arrivedNow = isArrived(distanceMeters, arrivedBase);
  if (arrivedNow !== arrived) setArrived(arrivedNow);

  const statusCopy =
    state.status === "unrecognized" || state.status === "error"
      ? copy[SEARCH_STATE_COPY[state.status]]
      : null;

  return (
    <div className="jc-main">
      <header className="jc-wordmark">
        <div className="name">{wordmark}</div>
      </header>

      <LiveCompass
        size={size}
        destination={destination}
        confused={confused}
        arrived={arrivedNow}
        degradedMode={degradedMode}
        emptyNonce={emptyNonce}
        birthActive={birthActive}
        overlay={
          birthActive ? (
            <NeedleBirth onComplete={handleBirthComplete} />
          ) : undefined
        }
      />

      <SearchCombobox
        value={query}
        onChange={setQuery}
        onSubmit={submit}
        placeholder={copy.inputPlaceholder}
        listboxLabel={copy.suggestionsLabel}
        locale={locale}
        busy={state.status === "searching"}
      />

      <div className="jc-readout">
        {state.status === "found" ? (
          <>
            {arrivedNow ? (
              <p className="jc-status serif">{copy.arrivalHeadline}</p>
            ) : null}
            <ResultInfo
              destination={state.destination}
              poiName={state.poiName}
              origin={coords}
              locale={locale}
              copy={copy}
              forceReveal={arrivedNow}
              degraded={
                degradedMode === "honest"
                  ? {
                      headline: degradedCopy.found.headline,
                      body: degradedCopy.found.body,
                      tail: degradedCopy.found.tail,
                    }
                  : undefined
              }
            />
          </>
        ) : state.status === "searching" ? (
          <div className="flex flex-col items-center gap-3">
            <PuntasLoader size={46} />
            <p className="jc-status">{copy.searching}</p>
          </div>
        ) : state.status === "empty" ? (
          <div className="jc-empty">
            <p className="jc-degraded-headline">{copy.empty.headline}</p>
            <p className="jc-degraded-body">
              {copy.empty.body.replace(
                locale === "es" ? "{deseo}" : "{wish}",
                state.term,
              )}
            </p>
          </div>
        ) : state.status === "idle" ? (
          degradedMode === "honest" ? (
            <div className="jc-degraded-rest">
              <p className="jc-degraded-headline">{degradedCopy.rest.headline}</p>
              <p className="jc-degraded-body">{degradedCopy.rest.body}</p>
            </div>
          ) : (
            <div className="jc-idle-block">
              <p className="jc-status idle">{copy.idleHint}</p>
              {IDLE_SUGGESTIONS.length > 0 ? (
                <div className="jc-idle-chips">
                  {IDLE_SUGGESTIONS.map((wish) => {
                    const term = locale === "es" ? wish.es : wish.en;
                    return (
                      <button
                        key={term}
                        type="button"
                        className="jc-wish"
                        onClick={() => submit(term)}
                      >
                        {term}
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </div>
          )
        ) : statusCopy ? (
          <p className="jc-status serif">{statusCopy}</p>
        ) : null}
      </div>

      <button
        type="button"
        className="jc-recalibrate"
        onClick={() => setRecalibrating(true)}
      >
        {calibration.trigger.label}
      </button>

      {recalibrating ? (
        <FigureEightPrompt
          copy={calibration.prompt}
          onDismiss={() => setRecalibrating(false)}
        />
      ) : null}
    </div>
  );
}
