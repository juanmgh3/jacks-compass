"use client";

import { useState } from "react";

import { LiveCompass } from "@/components/compass/live-compass";
import { ResultInfo } from "@/components/compass/result-info";
import { SearchCombobox } from "@/components/compass/search-combobox";
import {
  SEARCH_STATE_COPY,
  useCompassSearch,
  type SearchCopy,
} from "@/hooks/use-compass-search";
import { useGeolocation } from "@/hooks/use-geolocation";
import { type Locale } from "@/lib/i18n";

type CompassSearchProps = {
  size?: number | string;
  degradedHint?: string;
  locale: Locale;
  copy: SearchCopy;
};

export function CompassSearch({
  size,
  degradedHint,
  locale,
  copy,
}: CompassSearchProps) {
  const { state, submit } = useCompassSearch();
  const { coords } = useGeolocation();
  const [query, setQuery] = useState("");

  const destination = state.status === "found" ? state.destination : null;
  const confused = state.status === "unrecognized";
  const statusCopy =
    state.status === "idle" ? null : copy[SEARCH_STATE_COPY[state.status]];

  return (
    <div className="flex flex-col items-center gap-6">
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
      />

      {state.status === "found" ? (
        <div className="flex flex-col items-center gap-2">
          <p className="text-center text-sm text-ink-secondary">
            {copy.foundHeading}
          </p>
          <ResultInfo
            destination={state.destination}
            poiName={state.poiName}
            origin={coords}
            locale={locale}
            copy={copy}
          />
        </div>
      ) : statusCopy ? (
        <p className="text-center text-sm text-ink-secondary">{statusCopy}</p>
      ) : null}
    </div>
  );
}
