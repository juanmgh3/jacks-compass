import { type CSSProperties } from "react";

import { WindRose } from "@/components/brand/wind-rose";

type BreathingLoaderProps = {
  size?: number;
  revMs?: number;
  className?: string;
};

// Respiración: the whole brand rose breathing (scale 0.88↔1.12 on a constant
// 2400ms beat) while revolving at a rate the caller maps to search activity via
// revMs (lower = faster = busier). The breath tempo never changes; only the
// revolution does. Motion lives in the .jc-breath rules in globals.css;
// prefers-reduced-motion keeps the breath and drops the spin. Decorative — the
// busy state is announced by the surrounding live region, not this icon.
export function BreathingLoader({
  size = 32,
  revMs = 8000,
  className,
}: BreathingLoaderProps) {
  const style = {
    width: size,
    height: size,
    "--rev-ms": `${revMs}ms`,
  } as CSSProperties;

  return (
    <span
      className={className ? `jc-breath ${className}` : "jc-breath"}
      style={style}
      aria-hidden="true"
    >
      <WindRose />
    </span>
  );
}
