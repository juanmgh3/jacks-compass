"use client";

import { useSyncExternalStore } from "react";

export type OrientStatus =
  | "idle"
  | "awaiting-gesture"
  | "prompting"
  | "granted"
  | "denied"
  | "unsupported";

export type OrientSnapshot = {
  status: OrientStatus;
  heading: number | null;
  accuracy: number | null;
  supported: boolean;
};

export type OrientState = OrientSnapshot & {
  requestPermission: () => Promise<void>;
};

type Listener = () => void;
type IOSPermissionResult = "granted" | "denied";

type IOSDeviceOrientationEventConstructor = typeof DeviceOrientationEvent & {
  requestPermission: () => Promise<IOSPermissionResult>;
};

type IOSDeviceOrientationEvent = DeviceOrientationEvent & {
  webkitCompassHeading?: number;
  webkitCompassAccuracy?: number;
};

const FIRST_EVENT_TIMEOUT_MS = 3000;
const FULL_CIRCLE_DEGREES = 360;

const SERVER_SNAPSHOT: OrientSnapshot = {
  status: "idle",
  heading: null,
  accuracy: null,
  supported: false,
};

const INITIAL_CLIENT_SNAPSHOT: OrientSnapshot = {
  status: "idle",
  heading: null,
  accuracy: null,
  supported: false,
};

const listeners = new Set<Listener>();
let snapshot: OrientSnapshot = INITIAL_CLIENT_SNAPSHOT;
let handler: ((event: DeviceOrientationEvent) => void) | null = null;
let firstEventTimer: ReturnType<typeof setTimeout> | null = null;
let receivedFirstEvent = false;

function publish(next: OrientSnapshot): void {
  if (next === snapshot) return;
  snapshot = next;
  listeners.forEach((listener) => listener());
}

function isSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof DeviceOrientationEvent !== "undefined"
  );
}

function isIOS(): boolean {
  if (!isSupported()) return false;
  const ctor = DeviceOrientationEvent as Partial<
    IOSDeviceOrientationEventConstructor
  >;
  return typeof ctor.requestPermission === "function";
}

function readDeviceTopHeading(event: IOSDeviceOrientationEvent): number | null {
  if (typeof event.webkitCompassHeading === "number") {
    return event.webkitCompassHeading;
  }
  if (typeof event.alpha === "number" && event.absolute) {
    return (FULL_CIRCLE_DEGREES - event.alpha) % FULL_CIRCLE_DEGREES;
  }
  return null;
}

// The deviceorientation values describe the device's physical top edge. The
// rendered viewport is rotated by screen.orientation.angle, so the heading must
// be shifted by that angle to track screen-up. window.orientation is the
// deprecated fallback and uses the opposite sign for landscape, hence negated.
function readScreenOrientationAngle(): number {
  if (typeof window === "undefined") return 0;
  const angle = window.screen?.orientation?.angle;
  if (typeof angle === "number") return angle;
  const legacy = (window as { orientation?: number }).orientation;
  if (typeof legacy === "number") {
    return (FULL_CIRCLE_DEGREES - legacy) % FULL_CIRCLE_DEGREES;
  }
  return 0;
}

function readHeading(event: IOSDeviceOrientationEvent): number | null {
  const deviceTop = readDeviceTopHeading(event);
  if (deviceTop === null) return null;
  return (
    (deviceTop - readScreenOrientationAngle() + FULL_CIRCLE_DEGREES) %
    FULL_CIRCLE_DEGREES
  );
}

function readAccuracy(event: IOSDeviceOrientationEvent): number | null {
  return typeof event.webkitCompassAccuracy === "number"
    ? event.webkitCompassAccuracy
    : null;
}

function detachListener(): void {
  if (handler) {
    window.removeEventListener("deviceorientation", handler);
    handler = null;
  }
  if (firstEventTimer !== null) {
    clearTimeout(firstEventTimer);
    firstEventTimer = null;
  }
}

function attachListener(): void {
  receivedFirstEvent = false;

  const onEvent = (event: DeviceOrientationEvent) => {
    const iosEvent = event as IOSDeviceOrientationEvent;
    const nextHeading = readHeading(iosEvent);
    const nextAccuracy = readAccuracy(iosEvent);

    if (!receivedFirstEvent) {
      receivedFirstEvent = true;
      if (firstEventTimer !== null) {
        clearTimeout(firstEventTimer);
        firstEventTimer = null;
      }

      // Some desktop browsers fire deviceorientation with all-null values
      // when no real sensor exists. Treat that as unsupported.
      if (nextHeading === null && !iosEvent.absolute) {
        detachListener();
        publish({ ...snapshot, status: "unsupported" });
        return;
      }

      publish({
        ...snapshot,
        status: "granted",
        heading: nextHeading,
        accuracy: nextAccuracy,
      });
      return;
    }

    publish({
      ...snapshot,
      heading: nextHeading !== null ? nextHeading : snapshot.heading,
      accuracy: nextAccuracy,
    });
  };

  handler = onEvent;
  window.addEventListener("deviceorientation", onEvent);

  firstEventTimer = setTimeout(() => {
    if (!receivedFirstEvent) {
      detachListener();
      publish({ ...snapshot, status: "unsupported" });
    }
  }, FIRST_EVENT_TIMEOUT_MS);
}

function start(): void {
  if (!isSupported()) {
    publish({ ...SERVER_SNAPSHOT, status: "unsupported", supported: false });
    return;
  }

  if (isIOS()) {
    publish({
      status: "awaiting-gesture",
      heading: null,
      accuracy: null,
      supported: true,
    });
    return;
  }

  publish({
    status: "prompting",
    heading: null,
    accuracy: null,
    supported: true,
  });
  attachListener();
}

function stop(): void {
  detachListener();
}

function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  if (listeners.size === 1) start();
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) stop();
  };
}

function getSnapshot(): OrientSnapshot {
  return snapshot;
}

function getServerSnapshot(): OrientSnapshot {
  return SERVER_SNAPSHOT;
}

async function requestPermission(): Promise<void> {
  if (!isIOS()) return;
  const ctor = DeviceOrientationEvent as IOSDeviceOrientationEventConstructor;
  publish({ ...snapshot, status: "prompting" });
  try {
    const result = await ctor.requestPermission();
    if (result === "granted") {
      attachListener();
    } else {
      publish({ ...snapshot, status: "denied" });
    }
  } catch {
    // requestPermission rejects when invoked outside a user gesture; surface
    // as denied so the UI can offer the explicit button again.
    publish({ ...snapshot, status: "denied" });
  }
}

export function useDeviceOrientation(): OrientState {
  const current = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );
  return { ...current, requestPermission };
}
