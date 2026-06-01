import { C, CARD_R, TICK_OUT, TICKS, VB } from "@/lib/dial-geometry";

const DIAGONAL_ANGLES = [30, 150] as const;

// The navigation grid behind the rose: the live dial's own 68-tick track plus a
// couple of its real radii (the tick-outer ring, the cardinal ring), a crosshair
// and two brass diagonals. Every measurement comes from @/lib/dial-geometry —
// the same source the live dial uses — so there is no parallel brand geometry and
// no gradient stand-in. Purely decorative; hidden from assistive tech.
export function IntroGrid() {
  return (
    <svg
      viewBox={`0 0 ${VB} ${VB}`}
      className="jc-welcome-grid"
      aria-hidden="true"
    >
      <g transform={`translate(${C} ${C})`}>
        <circle cx={0} cy={0} r={TICK_OUT} className="jc-welcome-ring" fill="none" />
        <circle cx={0} cy={0} r={CARD_R} className="jc-welcome-ring" fill="none" />

        <line x1={0} y1={-TICK_OUT} x2={0} y2={TICK_OUT} className="jc-welcome-cross" />
        <line x1={-TICK_OUT} y1={0} x2={TICK_OUT} y2={0} className="jc-welcome-cross" />

        {DIAGONAL_ANGLES.map((angle) => (
          <line
            key={angle}
            x1={0}
            y1={-TICK_OUT}
            x2={0}
            y2={TICK_OUT}
            transform={`rotate(${angle})`}
            className="jc-welcome-diag"
          />
        ))}

        <g strokeLinecap="round">
          {TICKS.map((tick) => (
            <line
              key={tick.angle}
              className={
                tick.isMajor ? "jc-welcome-tick-major" : "jc-welcome-tick-minor"
              }
              x1={0}
              y1={-TICK_OUT}
              x2={0}
              y2={-tick.baseInner}
              transform={`rotate(${tick.angle})`}
            />
          ))}
        </g>
      </g>
    </svg>
  );
}
