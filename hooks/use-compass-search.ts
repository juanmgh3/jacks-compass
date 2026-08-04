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
  | { status: "empty"; term: string }
  | { status: "error" }
  // Distinct from `error`: Overpass answered, and its answer was "wait". Sharing
  // the connection-failure copy would nudge the user into retrying immediately,
  // which is precisely what extends a rate limit.
  | { status: "rateLimited" };

export type UseCompassSearch = {
  state: SearchState;
  submit: (query: string) => void;
  // Bumps once per empty result (even on consecutive empties), so the dial can
  // fire its one-shot "horizon sweep" gesture without relying on object identity.
  emptyNonce: number;
  // One-shot theater triggers for joke-search results, same nonce contract as
  // emptyNonce: the first joke hit of the session bumps hesitationNonce (full
  // three-phase theater), later ones bump wobbleNonce (brief ±5° vacillation).
  hesitationNonce: number;
  wobbleNonce: number;
};

export type SearchCopy = {
  inputPlaceholder: string;
  idleHint: string;
  searching: string;
  foundHeading: string;
  unrecognized: string;
  empty: { headline: string; body: string };
  connectionError: string;
  rateLimited: string;
  suggestionsLabel: string;
  revealHint: string;
  revealLabel: string;
  unnamedPoi: string;
  distanceUnavailable: string;
  arrivalHeadline: string;
};

// The flat single-line states map to one copy key each. found renders through
// ResultInfo and empty renders its own headline+body branch, so neither goes
// through this table.
export const SEARCH_STATE_COPY = {
  searching: "searching",
  unrecognized: "unrecognized",
  error: "connectionError",
  rateLimited: "rateLimited",
} satisfies Partial<Record<SearchState["status"], keyof SearchCopy>>;

// sessionStorage (not a module flag) so the "first time per session" of the
// hesitation theater survives a reload within the same browsing session.
const HESITATION_PLAYED_KEY = "jc:hesitation-played";

function consumeFirstHesitation(): boolean {
  try {
    if (sessionStorage.getItem(HESITATION_PLAYED_KEY) === "1") return false;
    sessionStorage.setItem(HESITATION_PLAYED_KEY, "1");
    return true;
  } catch {
    // Storage unavailable (private mode): behave as already played — the quiet
    // wobble is the safe default, never a repeated full theater.
    return false;
  }
}

export function useCompassSearch(): UseCompassSearch {
  const { coords } = useGeolocation();
  const [state, setState] = useState<SearchState>({ status: "idle" });
  const [emptyNonce, setEmptyNonce] = useState(0);
  const [hesitationNonce, setHesitationNonce] = useState(0);
  const [wobbleNonce, setWobbleNonce] = useState(0);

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

        const term = query.trim();

        if (result.status === "ok") {
          const nearest = selectNearest(result.candidates);
          if (nearest) {
            setState({
              status: "found",
              destination: { lat: nearest.lat, lon: nearest.lon },
              poiName: nearest.name ?? null,
              searchRadiusMeters: result.searchRadiusMeters,
            });
            if (classification.kind === "joke") {
              if (consumeFirstHesitation()) {
                setHesitationNonce((nonce) => nonce + 1);
              } else {
                setWobbleNonce((nonce) => nonce + 1);
              }
            }
          } else {
            setState({ status: "empty", term });
            setEmptyNonce((nonce) => nonce + 1);
          }
          return;
        }

        if (result.status === "no-results-in-range") {
          setState({ status: "empty", term });
          setEmptyNonce((nonce) => nonce + 1);
        } else if (result.status === "rate-limited") {
          setState({ status: "rateLimited" });
        } else {
          setState({ status: "error" });
        }
      })();
    },
    [coords],
  );

  return { state, submit, emptyNonce, hesitationNonce, wobbleNonce };
}
