"use client";

import { type FormEvent, useState } from "react";

import { LiveCompass } from "@/components/compass/live-compass";
import {
  SEARCH_STATE_COPY,
  useCompassSearch,
  type SearchCopy,
} from "@/hooks/use-compass-search";

type CompassSearchProps = {
  size?: number | string;
  degradedHint?: string;
  copy: SearchCopy;
};

export function CompassSearch({ size, degradedHint, copy }: CompassSearchProps) {
  const { state, submit } = useCompassSearch();
  const [query, setQuery] = useState("");

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    submit(query);
  };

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

      <form onSubmit={handleSubmit} className="w-full max-w-xs">
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={copy.inputPlaceholder}
          aria-label={copy.inputPlaceholder}
          className="w-full rounded-full border border-line bg-bg-elevated px-4 py-2 text-center text-ink outline-none focus:border-line-strong"
        />
      </form>

      {statusCopy ? (
        <p className="text-center text-sm text-ink-secondary">{statusCopy}</p>
      ) : null}
    </div>
  );
}
