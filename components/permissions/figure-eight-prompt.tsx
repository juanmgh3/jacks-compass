"use client";

import { useEffect, useRef } from "react";

import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion";

// The dotted figure-eight track. A brass ball travels it via <animateMotion> to
// show the calibration gesture; the path's start point (60, 35) doubles as the
// ball's resting position when motion is reduced.
const FIG8_PATH =
  "M60 35 C 60 8, 18 8, 18 35 C 18 62, 60 62, 60 35 C 60 8, 102 8, 102 35 C 102 62, 60 62, 60 35 Z";
const FIG8_START = { cx: 60, cy: 35 };

export type FigureEightCopy = {
  title: string;
  body: string;
  dismiss: string;
};

type FigureEightPromptProps = {
  copy: FigureEightCopy;
  onDismiss: () => void;
};

// Shared calibration modal — the "needle's a touch seasick" dialog, shown both
// on first run (when the sensor reports poor accuracy) and on demand from the
// main screen's Recalibrate button. Informational for now; the gesture-success
// detection is a later phase. Dismiss via the button, the scrim, or Escape.
export function FigureEightPrompt({ copy, onDismiss }: FigureEightPromptProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onDismiss();
    };
    window.addEventListener("keydown", onKeyDown);
    dialogRef.current?.focus();
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onDismiss]);

  return (
    <div className="jc-scrim" onClick={onDismiss}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="figure-eight-title"
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
        className="jc-modal"
      >
        <div className="jc-fig8" aria-hidden="true">
          <svg viewBox="0 0 120 70" width="120" height="70">
            <path
              d={FIG8_PATH}
              fill="none"
              stroke="var(--line-strong)"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeDasharray="0.5 5"
            />
            {reducedMotion ? (
              <circle
                cx={FIG8_START.cx}
                cy={FIG8_START.cy}
                r="3.6"
                fill="var(--brass)"
              />
            ) : (
              <circle r="3.6" fill="var(--brass)">
                <animateMotion
                  dur="3.4s"
                  repeatCount="indefinite"
                  path={FIG8_PATH}
                />
              </circle>
            )}
          </svg>
        </div>

        <h2 id="figure-eight-title" className="jc-modal-title">
          {copy.title}
        </h2>
        <p className="jc-modal-body">{copy.body}</p>

        <div className="jc-modal-actions">
          <button
            type="button"
            onClick={onDismiss}
            className="jc-btn jc-btn-primary"
          >
            {copy.dismiss}
          </button>
        </div>
      </div>
    </div>
  );
}
