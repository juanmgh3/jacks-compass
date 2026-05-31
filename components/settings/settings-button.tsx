"use client";

import { type Ref, useRef } from "react";

import { GearLineIcon } from "@/components/icons/gear-line";

type SettingsButtonProps = {
  ariaLabel: string;
  onActivate: () => void;
  size?: number;
  ref?: Ref<HTMLButtonElement>;
};

// The line-gear affordance. Rest is quiet chrome (--ink-secondary, restrained
// opacity); hover rises to --ink with a one-shot brass glint sweep; active
// settles to scale 0.92; focus-visible shows a brass ring. The hover sweep is
// CSS; this replays the same sweep on every press (a brass stroke copy revealed
// by a sweeping mask), independent of hover so touch gets it too.
export function SettingsButton({
  ariaLabel,
  onActivate,
  size = 22,
  ref,
}: SettingsButtonProps) {
  const glintRef = useRef<HTMLSpanElement>(null);

  const handleClick = () => {
    const glint = glintRef.current;
    if (glint) {
      glint.classList.remove("run");
      void glint.offsetWidth; // force reflow so the sweep restarts each press
      glint.classList.add("run");
    }
    onActivate();
  };

  return (
    <button
      ref={ref}
      type="button"
      className="jc-gear-btn"
      aria-label={ariaLabel}
      aria-haspopup="dialog"
      onClick={handleClick}
    >
      <span className="jc-gear-stack" style={{ width: size, height: size }}>
        <span className="jc-gear-base">
          <GearLineIcon size={size} />
        </span>
        <span
          ref={glintRef}
          className="jc-gear-glint"
          onAnimationEnd={(event) =>
            event.currentTarget.classList.remove("run")
          }
        >
          <GearLineIcon size={size} />
        </span>
      </span>
    </button>
  );
}
