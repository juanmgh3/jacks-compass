import type { ReactNode } from "react";

import { CalibrationLoader } from "./calibration-loader";

type PrimaryAction = {
  label: string;
  onClick: () => void;
};

type CalibrationScreenProps = {
  primaryText: string;
  helperText?: string;
  primaryAction?: PrimaryAction;
  secondaryActions?: ReactNode;
};

export function CalibrationScreen({
  primaryText,
  helperText,
  primaryAction,
  secondaryActions,
}: CalibrationScreenProps) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-8 px-6 py-12 text-center">
      <CalibrationLoader />

      <div className="flex max-w-md flex-col gap-3">
        <p className="h3">{primaryText}</p>
        {helperText ? (
          <p className="small text-ink-secondary">{helperText}</p>
        ) : null}
      </div>

      {primaryAction ? (
        <button
          type="button"
          onClick={primaryAction.onClick}
          className="rounded-r-3 bg-ink px-6 py-3 text-bg transition-colors duration-[var(--dur-base)] ease-[var(--ease-out-soft)] hover:bg-ink-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass"
        >
          {primaryAction.label}
        </button>
      ) : null}

      {secondaryActions ? (
        <div className="max-w-md text-ink-secondary">{secondaryActions}</div>
      ) : null}
    </main>
  );
}
