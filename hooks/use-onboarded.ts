"use client";

import { useSyncExternalStore } from "react";

import { ONBOARDED_FLAG_VALUE, ONBOARDED_STORAGE_KEY } from "@/lib/onboarding";

type Listener = () => void;

// Server and first-paint default: NOT onboarded. SSR therefore always renders the
// welcome — a genuine first-timer never sees a flash of the gate. For a returning
// visitor the no-flash init script (lib/onboarding) hides the SSR'd welcome via
// CSS before paint, and useSyncExternalStore swaps to the real (onboarded)
// snapshot on the client.
const SERVER_SNAPSHOT = false;

const listeners = new Set<Listener>();
let snapshot: boolean = SERVER_SNAPSHOT;
let initialized = false;

function readStored(): boolean {
  try {
    return localStorage.getItem(ONBOARDED_STORAGE_KEY) === ONBOARDED_FLAG_VALUE;
  } catch {
    // Storage blocked (private mode, hardened settings): treat as not onboarded
    // so the welcome shows; it just won't persist its dismissal this session.
    return false;
  }
}

function publish(next: boolean): void {
  if (snapshot === next) return;
  snapshot = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: Listener): () => void {
  if (!initialized) {
    initialized = true;
    snapshot = readStored();
  }
  listeners.add(listener);
  // Module singleton (as in use-theme / use-geolocation): the snapshot outlives
  // every consumer, so it survives the remount a locale navigation causes.
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): boolean {
  return snapshot;
}

function getServerSnapshot(): boolean {
  return SERVER_SNAPSHOT;
}

// Called once, when "Set sail" is tapped: persist the one-shot flag and flip the
// store. The flip unmounts the welcome and mounts the permission gate (which
// auto-starts geolocation) — the welcome itself grants nothing.
export function markOnboarded(): void {
  try {
    localStorage.setItem(ONBOARDED_STORAGE_KEY, ONBOARDED_FLAG_VALUE);
  } catch {
    // Storage may be unavailable; the in-memory flag still dismisses the welcome
    // for this session.
  }
  publish(true);
}

export function useOnboarded(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
