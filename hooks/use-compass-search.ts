"use client";

import { useCallback, useRef, useState } from "react";

import { useGeolocation } from "@/hooks/use-geolocation";
import { type Coordinates } from "@/lib/bearing";
import { canonicalFilters, searchOverpass } from "@/lib/overpass";
import { selectNearest } from "@/lib/select-nearest";
import { classifyWish } from "@/lib/wish-classification";

export type SearchState =
  | { status: "idle" }
  | { status: "searching" }
  | {
      status: "found";
      destination: Coordinates;
      poiName: string | null;
      searchRadiusMeters: number;
    }
  | { status: "unrecognized" }
  | { status: "empty" }
  | { status: "error" };

export type UseCompassSearch = {
  state: SearchState;
  submit: (query: string) => void;
};

export type SearchCopy = {
  inputPlaceholder: string;
  idleHint: string;
  searching: string;
  foundHeading: string;
  unrecognized: string;
  emptyOutOfRange: string;
  connectionError: string;
  suggestionsLabel: string;
  revealHint: string;
  revealLabel: string;
  unnamedPoi: string;
  distanceUnavailable: string;
};

// Every non-idle state maps to exactly one copy key; idle renders nothing.
export const SEARCH_STATE_COPY = {
  searching: "searching",
  found: "foundHeading",
  unrecognized: "unrecognized",
  empty: "emptyOutOfRange",
  error: "connectionError",
} satisfies Record<Exclude<SearchState["status"], "idle">, keyof SearchCopy>;

export function useCompassSearch(): UseCompassSearch {
  const { coords } = useGeolocation();
  const [state, setState] = useState<SearchState>({ status: "idle" });

  // Cancellation + last-write-wins. `requestId` is the authority: a response
  // only writes state if it belongs to the most recent submit. The controller
  // is the network optimization the spec asks for; `inFlightSignature` lets an
  // identical re-submit ride the in-flight request (deduped downstream) instead
  // of aborting it and racing it to a spurious error.
  const abortRef = useRef<AbortController | null>(null);
  const inFlightSignatureRef = useRef<string | null>(null);
  const requestIdRef = useRef(0);

  const submit = useCallback(
    (query: string) => {
      const classification = classifyWish(query);

      if (classification.kind === "unrecognized") {
        abortRef.current?.abort();
        abortRef.current = null;
        inFlightSignatureRef.current = null;
        requestIdRef.current += 1;
        setState({ status: "unrecognized" });
        return;
      }

      // The compass only renders once geolocation is granted; guard defensively.
      if (!coords) return;

      const signature = canonicalFilters(classification.filters);
      if (abortRef.current && inFlightSignatureRef.current !== signature) {
        abortRef.current.abort();
      }

      const controller = new AbortController();
      abortRef.current = controller;
      inFlightSignatureRef.current = signature;
      const requestId = (requestIdRef.current += 1);
      setState({ status: "searching" });

      void (async () => {
        const result = await searchOverpass({
          filters: classification.filters,
          origin: coords,
          signal: controller.signal,
        });

        if (requestId !== requestIdRef.current) return;
        abortRef.current = null;
        inFlightSignatureRef.current = null;

        if (result.status === "ok") {
          const nearest = selectNearest(result.candidates);
          setState(
            nearest
              ? {
                  status: "found",
                  destination: { lat: nearest.lat, lon: nearest.lon },
                  poiName: nearest.name ?? null,
                  searchRadiusMeters: result.searchRadiusMeters,
                }
              : { status: "empty" },
          );
          return;
        }

        setState(
          result.status === "no-results-in-range"
            ? { status: "empty" }
            : { status: "error" },
        );
      })();
    },
    [coords],
  );

  return { state, submit };
}
