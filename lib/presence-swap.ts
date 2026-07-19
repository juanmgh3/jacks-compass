// Pure "hold-then-swap" presence machine. When the displayed key changes, the OLD
// value is held on screen for one exit fade (~PRESENCE_EXIT_MS); the incoming value
// only takes over once the hold completes. Keeping this logic pure (no React) means
// the collapse/cancel edge cases are unit-testable in isolation — the thin hook in
// hooks/use-presence-swap.ts just wires it to useState + one setTimeout.

// Mirrors the --dur-quick token (140ms) so the JS hold matches the CSS exit fade.
export const PRESENCE_EXIT_MS = 140;

export type PresenceState<T> = {
  displayedKey: string;
  displayedValue: T;
  exiting: boolean;
};

export function createPresence<T>(key: string, value: T): PresenceState<T> {
  return { displayedKey: key, displayedValue: value, exiting: false };
}

// Render-time reconciliation against the live (key, value). Returns the SAME
// reference when nothing changes so the hook's adjust-state-during-render pass
// can't loop.
export function beginSwap<T>(
  state: PresenceState<T>,
  liveKey: string,
  liveValue: T,
): PresenceState<T> {
  if (state.exiting) {
    // Mid-exit: if the live key came back to what we're already showing, the swap
    // is moot — cancel the exit and re-adopt the live value. Reverts are judged by
    // key alone, so a same-key round-trip with a DIFFERENT value (found → searching
    // → found again on a cache hit) also lands here: instant snap, no fades. That
    // is deliberate — the content family didn't change, and ResultInfo handles
    // per-destination re-covering itself.
    if (liveKey === state.displayedKey) {
      return { displayedKey: liveKey, displayedValue: liveValue, exiting: false };
    }
    // Otherwise keep fading out the old content. Intermediate targets collapse:
    // the hold is never restarted, and completeSwap reads whatever is live when it
    // finally fires — so only one exit fade plays, not one per intermediate key.
    return state;
  }

  if (liveKey === state.displayedKey) {
    // Same content on screen; adopt an updated value without any exit fade.
    if (Object.is(liveValue, state.displayedValue)) return state;
    return { ...state, displayedValue: liveValue };
  }

  // Key changed: hold the old content and start the exit fade.
  return {
    displayedKey: state.displayedKey,
    displayedValue: state.displayedValue,
    exiting: true,
  };
}

// Hold complete: adopt whatever is live at this instant and enter the value.
export function completeSwap<T>(
  state: PresenceState<T>,
  liveKey: string,
  liveValue: T,
): PresenceState<T> {
  if (!state.exiting) return state;
  return { displayedKey: liveKey, displayedValue: liveValue, exiting: false };
}
