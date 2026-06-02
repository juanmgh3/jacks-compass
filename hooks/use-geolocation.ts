"use client";

import { useSyncExternalStore } from "react";

export type GeoStatus =
  | "idle"
  | "prompting"
  | "granted"
  | "denied"
  | "unavailable";

export type GeoCoords = {
  lat: number;
  lon: number;
  accuracy: number;
};

export type GeoState = {
  status: GeoStatus;
  coords: GeoCoords | null;
  error: GeolocationPositionError | null;
};

type Listener = () => void;

const WATCH_OPTIONS: PositionOptions = {
  enableHighAccuracy: true,
  maximumAge: 5000,
  timeout: 15000,
};

// The native PositionOptions.timeout only starts counting once permission is
// granted, so it cannot escape a prompt that never resolves (e.g. an untrusted
// secure context that suppresses the prompt). This watchdog bounds the whole
// first-fix wait independently so the UI never hangs on "locating".
const FIRST_FIX_TIMEOUT_MS = 15000;

const INITIAL_STATE: GeoState = {
  status: "idle",
  coords: null,
  error: null,
};

const SERVER_SNAPSHOT: GeoState = INITIAL_STATE;

const listeners = new Set<Listener>();
let snapshot: GeoState = INITIAL_STATE;
let watchId: number | null = null;
let firstFixTimer: ReturnType<typeof setTimeout> | null = null;

function publish(next: GeoState): void {
  if (next === snapshot) return;
  snapshot = next;
  listeners.forEach((listener) => listener());
}

function clearFirstFixTimer(): void {
  if (firstFixTimer !== null) {
    clearTimeout(firstFixTimer);
    firstFixTimer = null;
  }
}

function onPosition(position: GeolocationPosition): void {
  clearFirstFixTimer();
  const coords: GeoCoords = {
    lat: position.coords.latitude,
    lon: position.coords.longitude,
    accuracy: position.coords.accuracy,
  };
  publish({
    status: "granted",
    coords,
    error: snapshot.status === "granted" ? snapshot.error : null,
  });
}

function onError(error: GeolocationPositionError): void {
  clearFirstFixTimer();
  if (error.code === error.PERMISSION_DENIED) {
    publish({ status: "denied", coords: null, error });
    return;
  }
  // POSITION_UNAVAILABLE or TIMEOUT before any fix: surface a terminal failure
  // instead of waiting forever. The watch stays active, so a late fix recovers.
  if (snapshot.coords === null) {
    publish({ status: "unavailable", coords: null, error });
    return;
  }
  // Already have a fix: keep the working compass, only record the transient error.
  publish({ ...snapshot, error });
}

function start(): void {
  if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
    publish({ status: "unavailable", coords: null, error: null });
    return;
  }
  if (watchId !== null) return;

  if (snapshot.status === "idle") {
    publish({ ...snapshot, status: "prompting" });
  }

  watchId = navigator.geolocation.watchPosition(
    onPosition,
    onError,
    WATCH_OPTIONS,
  );

  firstFixTimer = setTimeout(() => {
    firstFixTimer = null;
    if (snapshot.coords === null) {
      publish({ ...snapshot, status: "unavailable" });
    }
  }, FIRST_FIX_TIMEOUT_MS);
}

function stop(): void {
  clearFirstFixTimer();
  if (
    watchId !== null &&
    typeof navigator !== "undefined" &&
    "geolocation" in navigator
  ) {
    navigator.geolocation.clearWatch(watchId);
  }
  watchId = null;
}

function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  if (listeners.size === 1) start();
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) stop();
  };
}

function getSnapshot(): GeoState {
  return snapshot;
}

function getServerSnapshot(): GeoState {
  return SERVER_SNAPSHOT;
}

// Re-attempt the watch after the user has (presumably) re-granted access in
// settings. Honest by construction: re-calling watchPosition does NOT reopen the
// native dialog once the browser has remembered a denial — onError simply
// re-publishes "denied" — so retry only reveals the compass if access was truly
// restored. For "unavailable" (a timeout or lost fix, not a refusal) the fresh
// watch can still recover.
function retry(): void {
  if (typeof navigator === "undefined" || !("geolocation" in navigator)) return;
  stop();
  publish({ status: "prompting", coords: null, error: null });
  start();
}

export function useGeolocation(): GeoState & { retry: () => void } {
  const state = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  return { ...state, retry };
}
