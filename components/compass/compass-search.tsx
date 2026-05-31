"use client";

import { useState } from "react";

import type { Dictionary } from "@/app/[locale]/dictionaries";
import { LiveCompass } from "@/components/compass/live-compass";
import { ResultInfo } from "@/components/compass/result-info";
import { SearchCombobox } from "@/components/compass/search-combobox";
import { PuntasLoader } from "@/components/loaders/puntas-loader";
import { FigureEightPrompt } from "@/components/permissions/figure-eight-prompt";
import {
  SEARCH_STATE_COPY,
  useCompassSearch,
  type SearchCopy,
} from "@/hooks/use-compass-search";
import { useGeolocation } from "@/hooks/use-geolocation";
import { type Locale } from "@/lib/i18n";
import { IDLE_SUGGESTIONS } from "@/lib/idle-suggestions";

type CompassSearchProps = {
  size?: number | string;
  degradedHint?: string;
  locale: Locale;
  copy: SearchCopy;
  wordmark: string;
  calibration: Dictionary["calibration"];
};

export function CompassSearch({
  size,
  degradedHint,
  locale,
  copy,
  wordmark,
  calibration,
}: CompassSearchProps) {
  const { state, submit } = useCompassSearch();
  const { coords } = useGeolocation();
  const [query, setQuery] = useState("");
  const [recalibrating, setRecalibrating] = useState(false);

  const destination = state.status === "found" ? state.destination : null;
  const confused = state.status === "unrecognized";
  const statusCopy =
    state.status === "idle" ? null : copy[SEARCH_STATE_COPY[state.status]];

  return (
    <div className="jc-main">
      <header className="jc-wordmark">
        <div className="name">{wordmark}</div>
      </header>

      <LiveCompass
        size={size}
        destination={destination}
        confused={confused}
        degradedHint={degradedHint}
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
          <ResultInfo
            destination={state.destination}
            poiName={state.poiName}
            origin={coords}
            locale={locale}
            copy={copy}
          />
        ) : state.status === "searching" ? (
          <div className="flex flex-col items-center gap-3">
            <PuntasLoader size={46} />
            <p className="jc-status">{copy.searching}</p>
          </div>
        ) : state.status === "idle" ? (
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
