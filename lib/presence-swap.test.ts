import { describe, expect, it } from "vitest";

import {
  beginSwap,
  completeSwap,
  createPresence,
  PRESENCE_EXIT_MS,
} from "./presence-swap";

describe("PRESENCE_EXIT_MS", () => {
  it("mirrors the --dur-quick token", () => {
    expect(PRESENCE_EXIT_MS).toBe(140);
  });
});

describe("beginSwap", () => {
  it("is a no-op when the key and value are unchanged", () => {
    const state = createPresence("idle", 1);
    expect(beginSwap(state, "idle", 1)).toBe(state);
  });

  it("adopts an updated value under the same key without exiting", () => {
    const state = createPresence("found", "a");
    const next = beginSwap(state, "found", "b");
    expect(next).not.toBe(state);
    expect(next).toEqual({
      displayedKey: "found",
      displayedValue: "b",
      exiting: false,
    });
  });

  it("holds the old value and starts the exit when the key changes", () => {
    const state = createPresence("idle", "hint");
    const next = beginSwap(state, "searching", "loading");
    expect(next).toEqual({
      displayedKey: "idle",
      displayedValue: "hint",
      exiting: true,
    });
  });

  it("does not restart the hold when the key changes again mid-exit", () => {
    const exiting = beginSwap(createPresence("idle", "hint"), "searching", "x");
    // A second key change while already exiting must not mint a new exit.
    expect(beginSwap(exiting, "found", "y")).toBe(exiting);
  });

  it("snaps to a same-key different value mid-exit without any fade", () => {
    // found(A) -> searching -> found(B) inside the hold (an Overpass cache hit):
    // the revert is judged by key alone, so B lands instantly, exit cancelled.
    const exiting = beginSwap(createPresence("found", "poi-a"), "searching", "x");
    const next = beginSwap(exiting, "found", "poi-b");
    expect(next).toEqual({
      displayedKey: "found",
      displayedValue: "poi-b",
      exiting: false,
    });
  });

  it("cancels the exit when the live key returns to the displayed key", () => {
    const exiting = beginSwap(createPresence("idle", "hint"), "searching", "x");
    const next = beginSwap(exiting, "idle", "hint-live");
    expect(next).toEqual({
      displayedKey: "idle",
      displayedValue: "hint-live",
      exiting: false,
    });
  });
});

describe("completeSwap", () => {
  it("adopts the live key and value when the hold finishes", () => {
    const exiting = beginSwap(createPresence("idle", "hint"), "searching", "x");
    const done = completeSwap(exiting, "found", "result");
    expect(done).toEqual({
      displayedKey: "found",
      displayedValue: "result",
      exiting: false,
    });
  });

  it("collapses rapid multi-changes to the latest live value", () => {
    // idle -> searching (exit starts) -> found -> empty, all before the hold ends.
    let state = createPresence("idle", "hint");
    state = beginSwap(state, "searching", "loading");
    state = beginSwap(state, "found", "result");
    state = beginSwap(state, "empty", "no-results");
    // Only one exit fade; the hold adopts whatever is live when it fires.
    const done = completeSwap(state, "empty", "no-results");
    expect(done).toEqual({
      displayedKey: "empty",
      displayedValue: "no-results",
      exiting: false,
    });
  });

  it("is a no-op when there is no exit in progress", () => {
    const state = createPresence("idle", 1);
    expect(completeSwap(state, "searching", 2)).toBe(state);
  });
});
