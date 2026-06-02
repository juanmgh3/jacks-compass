import type { ReactNode } from "react";

import { PuntasLoader } from "@/components/loaders/puntas-loader";

const MARK_SIZE = 150;

type GateAction = {
  label: string;
  onClick: () => void;
};

export type GateScreenState =
  | "locating"
  | "orientPrompting"
  | "gesture"
  | "denied"
  | "unavailable";

type GateScreenProps = {
  state: GateScreenState;
  voice: string;
  instruction?: ReactNode;
  primaryAction?: GateAction;
  retryAction?: GateAction;
};

// The "Masthead" composition: one shell, five states. The Puntas mark presides
// from the upper third over a brass horizon hairline; the read-out hangs in the
// lower half; the single action sits at the foot. Purely presentational — the
// permission state machine lives in permission-gate.tsx. Layout, the energy
// levels and the brass hairlines live in the .jc-gate-* / .loader-puntas rules
// in globals.css.
export function GateScreen({
  state,
  voice,
  instruction,
  primaryAction,
  retryAction,
}: GateScreenProps) {
  // The two waiting states (the system is working, no action to take) run the
  // mark at full energy and anchor the empty lower field with a brass waterline.
  const isWorking = state === "locating" || state === "orientPrompting";

  return (
    <main className="jc-gate-screen">
      <div className="jc-gate-mark">
        <PuntasLoader size={MARK_SIZE} energy={isWorking ? "motion" : "rest"} />
      </div>

      <div className="jc-gate-horizon" aria-hidden="true" />
      {isWorking ? <div className="jc-gate-waterline" aria-hidden="true" /> : null}

      <div className="jc-gate-copy">
        <p
          className="jc-gate-voice"
          data-tone={isWorking ? "status" : undefined}
          role={isWorking ? "status" : undefined}
        >
          {voice}
        </p>
        {instruction ? <p className="jc-gate-instruction">{instruction}</p> : null}
      </div>

      {primaryAction ? (
        <div className="jc-gate-action">
          <button
            type="button"
            className="jc-gate-btn jc-gate-btn-primary"
            onClick={primaryAction.onClick}
          >
            {primaryAction.label}
          </button>
        </div>
      ) : null}

      {retryAction ? (
        <div className="jc-gate-action">
          <button
            type="button"
            className="jc-gate-btn jc-gate-btn-ghost"
            onClick={retryAction.onClick}
          >
            {retryAction.label}
          </button>
        </div>
      ) : null}
    </main>
  );
}
