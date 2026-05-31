"use client";

import { useSyncExternalStore } from "react";

// Subscribes to the OS "reduce motion" preference. useSyncExternalStore (the
// React 19 idiom for a browser singleton, as in use-geolocation) rather than
// useEffect + setState, which trips react-hooks/set-state-in-effect.

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function subscribe(onChange: () => void): () => void {
  const query = window.matchMedia(REDUCED_MOTION_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function getSnapshot(): boolean {
  return window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

// SSR has no motion preference; default to motion enabled (false) so the server
// and first client paint agree, then the real value resolves on hydration.
function getServerSnapshot(): boolean {
  return false;
}

export function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
