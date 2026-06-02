"use client";

import type { ReactNode } from "react";
import { useEffect, useRef, useState } from "react";

import type { Dictionary } from "@/app/[locale]/dictionaries";
import { useDeviceOrientation } from "@/hooks/use-device-orientation";
import { useGeolocation } from "@/hooks/use-geolocation";
import { detectSettingsTarget } from "@/lib/platform";

import { DegradedNote } from "./degraded-note";
import { FigureEightPrompt } from "./figure-eight-prompt";
import { GateScreen } from "./gate-screen";

type PermissionsCopy = Dictionary["permissions"];
type CalibrationPromptCopy = Dictionary["calibration"]["prompt"];

type PermissionGateProps = {
  copy: PermissionsCopy;
  calibrationPrompt: CalibrationPromptCopy;
  children: ReactNode;
};

const CALIBRATION_SKIP_STORAGE_KEY = "jc:calibration-skipped";
// iOS reports compassAccuracy in degrees: ~10-30 is good, >50 is poor, -1
// means the sensor reports uncalibrated. Android typically reports null;
// we never auto-prompt in that case to avoid false positives.
// Decisión a revisar cuando exista Settings: ofrecer disparador manual ahí
// para el caso null.
const CALIBRATION_BAD_THRESHOLD_DEGREES = 50;
const CALIBRATION_UNCALIBRATED_SENTINEL = -1;

// After a denial, retry() re-checks and the browser re-denies immediately (no
// native dialog reopens), so the prompting→denied round-trip is too fast to read.
// Hold a brief working "re-checking" beat for at least this long so the tap
// registers as activity. Starting point — calibrate on-device by feel.
const RECHECK_MIN_MS = 600;

function shouldSuggestCalibration(accuracy: number | null): boolean {
  if (accuracy === null) return false;
  if (accuracy === CALIBRATION_UNCALIBRATED_SENTINEL) return true;
  return accuracy > CALIBRATION_BAD_THRESHOLD_DEGREES;
}

export function PermissionGate({
  copy,
  calibrationPrompt,
  children,
}: PermissionGateProps) {
  const geo = useGeolocation();
  const orient = useDeviceOrientation();
  const [calibrationSkipped, setCalibrationSkipped] = useState(false);
  const [isRechecking, setIsRechecking] = useState(false);
  const recheckTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    try {
      if (sessionStorage.getItem(CALIBRATION_SKIP_STORAGE_KEY) === "1") {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- One-shot sync read of sessionStorage at mount; sessionStorage has no subscription API so this can't be a useSyncExternalStore source.
        setCalibrationSkipped(true);
      }
    } catch {
      // sessionStorage can throw in privacy modes; treat as not-skipped.
    }
  }, []);

  useEffect(() => {
    return () => {
      if (recheckTimerRef.current) clearTimeout(recheckTimerRef.current);
    };
  }, []);

  // In-page retry for the "unavailable" state (a transient fix failure, not a
  // refusal): re-attempt the live watch and hold the working "re-checking" beat
  // for a minimum window so the tap reads as activity. A genuine recovery flips
  // geo.status to "granted", which the guard below lets through at once — the beat
  // never delays a real fix. Reuses the "locating" presentation (working mark),
  // only the copy differs: it is locating-with-different-text, not a sixth state.
  const handleRetry = () => {
    setIsRechecking(true);
    geo.retry();
    if (recheckTimerRef.current) clearTimeout(recheckTimerRef.current);
    recheckTimerRef.current = setTimeout(
      () => setIsRechecking(false),
      RECHECK_MIN_MS,
    );
  };

  // "denied" recovery is different: iOS Safari does not apply a Settings location
  // re-grant to an already-open page — every in-page watch call keeps returning
  // denied, so re-checking in place can never recover. Only a full reload re-reads
  // the permission. The jc:onboarded flag + no-flash init keep the reload from
  // replaying the welcome, so it lands straight back in the gate (or the compass,
  // if access was restored).
  const reloadForRecovery = () => {
    window.location.reload();
  };

  if (isRechecking && geo.status !== "granted") {
    return <GateScreen state="locating" voice={copy.rechecking.voice} />;
  }

  if (geo.status === "idle" || geo.status === "prompting") {
    return <GateScreen state="locating" voice={copy.locating.voice} />;
  }

  if (geo.status === "denied") {
    const settingsPath = copy.denied.settingsPaths[detectSettingsTarget()];
    return (
      <GateScreen
        state="denied"
        voice={copy.denied.voice}
        instruction={
          <>
            {copy.denied.instructionBefore}
            <span className="jc-gate-slot">{settingsPath}</span>
            {copy.denied.instructionAfter}
          </>
        }
        retryAction={{ label: copy.denied.retry, onClick: reloadForRecovery }}
      />
    );
  }

  if (geo.status === "unavailable") {
    return (
      <GateScreen
        state="unavailable"
        voice={copy.unavailable.voice}
        retryAction={{ label: copy.unavailable.retry, onClick: handleRetry }}
      />
    );
  }

  // geo.status === "granted"

  if (orient.status === "awaiting-gesture") {
    return (
      <GateScreen
        state="gesture"
        voice={copy.orientGesture.why}
        primaryAction={{
          label: copy.orientGesture.cta,
          onClick: () => {
            void orient.requestPermission();
          },
        }}
      />
    );
  }

  if (orient.status === "prompting" || orient.status === "idle") {
    return (
      <GateScreen state="orientPrompting" voice={copy.orientPrompting.voice} />
    );
  }

  // denied / unsupported (no heading) now route into the dial's degraded modes —
  // the gate no longer footnotes them. The note survives only for a skipped
  // calibration, where the heading is live but uncertain.
  const showCalibrationNote =
    orient.status === "granted" && calibrationSkipped;

  const showCalibrationPrompt =
    orient.status === "granted" &&
    !calibrationSkipped &&
    shouldSuggestCalibration(orient.accuracy);

  const handleDismissCalibration = () => {
    try {
      sessionStorage.setItem(CALIBRATION_SKIP_STORAGE_KEY, "1");
    } catch {
      // Persistence-best-effort: still mark skipped in-memory for this mount.
    }
    setCalibrationSkipped(true);
  };

  return (
    <>
      {children}
      {showCalibrationPrompt ? (
        <FigureEightPrompt
          copy={calibrationPrompt}
          onDismiss={handleDismissCalibration}
        />
      ) : null}
      {showCalibrationNote ? (
        <DegradedNote copy={copy.degraded.calibrationSkipped} />
      ) : null}
    </>
  );
}
