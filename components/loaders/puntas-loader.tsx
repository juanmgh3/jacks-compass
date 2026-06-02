import { type CSSProperties } from "react";

import { WindRose } from "@/components/brand/wind-rose";

// "motion" = full/boosted saturation with the cascade running (the system is
// working). "rest" = the cascade frozen, desaturated and dimmed (waiting on the
// user or blocked). The energy lives in the still frame, so it survives
// prefers-reduced-motion; the mark wrapper carries it, never the text.
type PuntasEnergy = "motion" | "rest";

type PuntasLoaderProps = {
  size?: number;
  speedMs?: number;
  dim?: number;
  label?: string;
  energy?: PuntasEnergy;
};

// The Puntas loader: the brand rose with its four cardinal points fading in a
// N→E→S→W cascade (the clockwise illusion is a phase offset, not rotation — the
// rose itself never spins). Styling and the cascade live in the .loader-puntas
// rules in globals.css; this only mounts the rose and forwards the size / speed /
// dim tuning knobs as CSS custom properties.
export function PuntasLoader({
  size,
  speedMs,
  dim,
  label,
  energy,
}: PuntasLoaderProps) {
  const style = {
    ...(size !== undefined ? { "--loader-size": `${size}px` } : {}),
    ...(speedMs !== undefined ? { "--loader-speed": `${speedMs}ms` } : {}),
    ...(dim !== undefined ? { "--loader-dim": String(dim) } : {}),
  } as CSSProperties;

  return (
    <div
      className="loader-puntas"
      style={style}
      data-energy={energy}
      role={label ? "status" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <WindRose />
    </div>
  );
}
