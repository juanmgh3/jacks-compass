"use client";

import type { ReactNode } from "react";
import { useEffect, useState } from "react";

import type { Dictionary } from "@/app/[locale]/dictionaries";
import { useDeviceOrientation } from "@/hooks/use-device-orientation";
import { useGeolocation } from "@/hooks/use-geolocation";

import { CalibrationScreen } from "./calibration-screen";
import { DegradedNote, type DegradedCause } from "./degraded-note";
import { FigureEightPrompt } from "./figure-eight-prompt";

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

  if (geo.status === "idle" || geo.status === "prompting") {
    return (
      <CalibrationScreen
        primaryText={copy.locating.primary}
        helperText={copy.locating.helper}
      />
    );
  }

  if (geo.status === "denied") {
    return (
      <CalibrationScreen
        primaryText={copy.locationBlocked.denied.primary}
        helperText={copy.locationBlocked.denied.helper}
        secondaryActions={
          <p className="small">{copy.locationBlocked.denied.instructions}</p>
        }
      />
    );
  }

  if (geo.status === "unavailable") {
    return (
      <CalibrationScreen
        primaryText={copy.locationBlocked.unavailable.primary}
        helperText={copy.locationBlocked.unavailable.helper}
      />
    );
  }

  // geo.status === "granted"

  if (orient.status === "awaiting-gesture") {
    return (
      <CalibrationScreen
        primaryText={copy.orientGesture.primary}
        helperText={copy.orientGesture.helper}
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
    return <CalibrationScreen primaryText={copy.orientPrompting.primary} />;
  }

  const degradedCause: DegradedCause | null =
    orient.status === "denied"
      ? "denied"
      : orient.status === "unsupported"
        ? "unsupported"
        : calibrationSkipped
          ? "calibrationSkipped"
          : null;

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
      {degradedCause ? (
        <DegradedNote cause={degradedCause} copy={copy.degraded} />
      ) : null}
    </>
  );
}
