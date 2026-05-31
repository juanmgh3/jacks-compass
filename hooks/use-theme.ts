"use client";

import { useEffect, useLayoutEffect, useSyncExternalStore } from "react";

import {
  DEFAULT_THEME_PREFERENCE,
  isThemePreference,
  PREFERS_DARK_QUERY,
  resolveTheme,
  THEME_BOOT_CLASS,
  THEME_STORAGE_KEY,
  type ResolvedTheme,
  type ThemePreference,
} from "@/lib/theme";

// Layout effects must run before paint on the client (to re-assert the theme
// without a flash) but warn during SSR; fall back to useEffect on the server.
const useIsomorphicLayoutEffect =
  typeof window === "undefined" ? useEffect : useLayoutEffect;

export type ThemeState = {
  preference: ThemePreference;
  resolved: ResolvedTheme;
};

export type UseTheme = ThemeState & {
  setPreference: (preference: ThemePreference) => void;
};

type Listener = () => void;

// Server and first-paint default; the real value resolves on the client without
// being rendered into markup (it lives only on the <html data-theme> attribute),
// so this matches SSR and needs no hydration suppression beyond <html>'s.
const SERVER_SNAPSHOT: ThemeState = {
  preference: DEFAULT_THEME_PREFERENCE,
  resolved: "light",
};

const listeners = new Set<Listener>();
let snapshot: ThemeState = SERVER_SNAPSHOT;
let initialized = false;
let media: MediaQueryList | null = null;

function prefersDark(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia(PREFERS_DARK_QUERY).matches
  );
}

// Single source of truth: recompute the resolved theme, write it to <html>, and
// publish a fresh frozen snapshot only when something actually changed (so
// getSnapshot keeps returning a stable reference per useSyncExternalStore).
function commit(preference: ThemePreference): void {
  const resolved = resolveTheme(preference, prefersDark());
  if (snapshot.preference === preference && snapshot.resolved === resolved) {
    return;
  }
  snapshot = { preference, resolved };
  document.documentElement.dataset.theme = resolved;
  listeners.forEach((listener) => listener());
}

function readStoredPreference(): ThemePreference {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    if (isThemePreference(stored)) return stored;
  } catch {
    // Storage can throw when blocked (private mode, hardened settings); the
    // default preference is a safe fallback.
  }
  return DEFAULT_THEME_PREFERENCE;
}

// Only the "system" preference tracks the OS scheme; explicit light/dark ignore it.
function onMediaChange(): void {
  if (snapshot.preference === "system") commit("system");
}

// The boot guard freezes transitions for the first paint so the initial theme
// never animates; drop it after one painted frame so subsequent changes do.
function dropBootGuard(): void {
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      document.documentElement.classList.remove(THEME_BOOT_CLASS);
    });
  });
}

function subscribe(listener: Listener): () => void {
  if (!initialized) {
    initialized = true;
    commit(readStoredPreference());
    if (typeof window !== "undefined") {
      media = window.matchMedia(PREFERS_DARK_QUERY);
      media.addEventListener("change", onMediaChange);
      dropBootGuard();
    }
  }
  listeners.add(listener);
  // The matchMedia listener and snapshot intentionally outlive every consumer:
  // this is a module singleton (as in use-geolocation), so the preference and
  // live OS tracking survive the remount a locale navigation causes.
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): ThemeState {
  return snapshot;
}

function getServerSnapshot(): ThemeState {
  return SERVER_SNAPSHOT;
}

export function setThemePreference(preference: ThemePreference): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, preference);
  } catch {
    // Storage may be unavailable; the in-memory preference still applies.
  }
  commit(preference);
}

export function useTheme(): UseTheme {
  const state = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );

  // A locale navigation re-renders the server layout, which strips <html>'s
  // data-theme (the attribute isn't React-managed, and suppressHydrationWarning
  // only covers initial hydration). Re-assert it before paint — under the boot
  // guard so the restore is instant, never a sunrise fade on every nav.
  useIsomorphicLayoutEffect(() => {
    const root = document.documentElement;
    if (root.dataset.theme === state.resolved) return;
    root.classList.add(THEME_BOOT_CLASS);
    root.dataset.theme = state.resolved;
    requestAnimationFrame(() => {
      requestAnimationFrame(() => root.classList.remove(THEME_BOOT_CLASS));
    });
  }, [state.resolved]);

  return {
    preference: state.preference,
    resolved: state.resolved,
    setPreference: setThemePreference,
  };
}
