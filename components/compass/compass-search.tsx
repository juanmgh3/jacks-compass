"use client";

import { useCallback, useMemo, useState } from "react";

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
import { usePresenceSwap } from "@/hooks/use-presence-swap";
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
  const { state, submit, emptyNonce, hesitationNonce, wobbleNonce } =
    useCompassSearch();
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
  // Deliberate return to rest: outside found/searching the needle relaxes to its
  // screen-up rest rather than staying frozen on the last POI. In `searching` the
  // compass holds its last heading — it doesn't let go while thinking.
  const needleAtRest =
    state.status !== "found" && state.status !== "searching";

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

  // The readout holds the outgoing content through one exit fade before entering
  // the next; the compass and combobox keep reading the live state, so the needle
  // never waits on the text fade. Arrival is part of the swapped value (not just a
  // live read) or the outgoing en-route block would sprout the arrival headline
  // mid-fade. Memoized because the presence machine compares values by identity —
  // a fresh literal each render would re-enter state during render forever.
  const readout = useMemo(
    () => ({ state, arrived: arrivedNow }),
    [state, arrivedNow],
  );
  const swap = usePresenceSwap(
    readout,
    `${state.status}:${arrivedNow ? "arrived" : "enRoute"}`,
  );
  const held = swap.value.state;
  const heldArrived = swap.value.arrived;
  const statusCopy =
    held.status === "unrecognized" ||
    held.status === "error" ||
    held.status === "rateLimited"
      ? copy[SEARCH_STATE_COPY[held.status]]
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
        atRest={needleAtRest}
        arrived={arrivedNow}
        degradedMode={degradedMode}
        emptyNonce={emptyNonce}
        hesitationNonce={hesitationNonce}
        wobbleNonce={wobbleNonce}
        birthActive={birthActive}
        overlay={
          birthActive ? (
            <NeedleBirth onComplete={handleBirthComplete} />
          ) : undefined
        }
      />

      {/* Flexible air, not decoration: these two split the column's leftover
          height 1:2 so the console sits low and the foot keeps neutral space.
          See .jc-air in globals.css. */}
      <div className="jc-air jc-air-above-console" />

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
        <div
          key={swap.displayedKey}
          className="jc-readout-swap"
          data-exiting={swap.exiting || undefined}
        >
          {held.status === "found" ? (
            <>
              {heldArrived ? (
                <p className="jc-status serif">{copy.arrivalHeadline}</p>
              ) : null}
              <ResultInfo
                destination={held.destination}
                poiName={held.poiName}
                origin={coords}
                locale={locale}
                copy={copy}
                forceReveal={heldArrived}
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
          ) : held.status === "searching" ? (
            <div className="flex flex-col items-center gap-3">
              <PuntasLoader size={46} />
              <p className="jc-status">{copy.searching}</p>
            </div>
          ) : held.status === "empty" ? (
            <div className="jc-empty">
              <p className="jc-degraded-headline">{copy.empty.headline}</p>
              <p className="jc-degraded-body">
                {copy.empty.body.replace(
                  locale === "es" ? "{deseo}" : "{wish}",
                  held.term,
                )}
              </p>
            </div>
          ) : held.status === "idle" ? (
            degradedMode === "honest" ? (
              <div className="jc-degraded-rest">
                <p className="jc-degraded-headline">
                  {degradedCopy.rest.headline}
                </p>
                <p className="jc-degraded-body">{degradedCopy.rest.body}</p>
              </div>
            ) : (
              <div className="jc-idle-block">
                <p className="jc-status">{copy.idleHint}</p>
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
      </div>

      <div className="jc-air jc-air-below-console" />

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
