"use client";

import { useEffect, useRef, useState } from "react";

import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion";
import {
  beginSwap,
  completeSwap,
  createPresence,
  PRESENCE_EXIT_MS,
} from "@/lib/presence-swap";

export type PresenceSwap<T> = {
  value: T;
  exiting: boolean;
  displayedKey: string;
};

// Holds the outgoing value through one exit fade before entering the incoming one.
// Wraps the pure machine (lib/presence-swap.ts) with the React "adjust state during
// render" pattern for the key change, plus one setTimeout for the hold. Under
// reduced motion it bypasses entirely: the live value passes straight through with
// no hold, so consumers still swap instantly.
export function usePresenceSwap<T>(value: T, key: string): PresenceSwap<T> {
  const reducedMotion = usePrefersReducedMotion();
  const [state, setState] = useState(() => createPresence(key, value));

  // The hold fires asynchronously; it must read the value/key live at fire time
  // (intermediate states collapse), so keep the latest in a ref updated post-commit.
  const liveRef = useRef({ key, value });
  useEffect(() => {
    liveRef.current = { key, value };
  });

  let current = state;
  if (!reducedMotion) {
    const next = beginSwap(state, key, value);
    if (next !== state) {
      setState(next);
      current = next;
    }
  }

  const exiting = !reducedMotion && current.exiting;
  useEffect(() => {
    if (!exiting) return;
    const timer = setTimeout(() => {
      setState((prev) =>
        completeSwap(prev, liveRef.current.key, liveRef.current.value),
      );
    }, PRESENCE_EXIT_MS);
    return () => clearTimeout(timer);
  }, [exiting]);

  if (reducedMotion) {
    return { value, exiting: false, displayedKey: key };
  }
  return {
    value: current.displayedValue,
    exiting: current.exiting,
    displayedKey: current.displayedKey,
  };
}
