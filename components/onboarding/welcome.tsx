import { ArrowRight } from "lucide-react";

import { WindRose } from "@/components/brand/wind-rose";
import {
  C,
  CARDINALS,
  CARDINAL_FONT_FAMILY,
  CARDINAL_LETTER_SPACING,
  CARD_R,
  VB,
} from "@/lib/dial-geometry";

import { IntroGrid } from "./intro-grid";

import type { Dictionary } from "@/app/[locale]/dictionaries";

type WelcomeProps = {
  copy: Dictionary["onboarding"];
  onSetSail: () => void;
};

// One-shot first-launch screen. The hero reuses the real assets as the single
// source of truth — IntroGrid (dial geometry) behind the faceted WindRose, with
// N/E/S/W placed at the dial's own cardinal radius. All choreography lives in CSS
// (the .jc-welcome-* classes in globals.css); this component is just structure.
// "Set sail" grants nothing — it dismisses the welcome and lets the gate mount.
export function Welcome({ copy, onSetSail }: WelcomeProps) {
  return (
    <div className="jc-welcome" role="region" aria-label={copy.label}>
      <div className="jc-welcome-hero">
        <IntroGrid />

        <div className="jc-welcome-rose">
          <WindRose size="100%" />
        </div>

        <svg
          viewBox={`0 0 ${VB} ${VB}`}
          className="jc-welcome-bearings"
          aria-hidden="true"
        >
          <g transform={`translate(${C} ${C})`}>
            {CARDINALS.map(({ label, angle, fill, fontSize, fontWeight }) => {
              const radians = (angle * Math.PI) / 180;
              return (
                <text
                  key={label}
                  className="jc-welcome-bearing"
                  x={Math.sin(radians) * CARD_R}
                  y={-Math.cos(radians) * CARD_R}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontFamily={CARDINAL_FONT_FAMILY}
                  fontSize={fontSize}
                  fontWeight={fontWeight}
                  letterSpacing={CARDINAL_LETTER_SPACING}
                  fill={fill}
                >
                  {label}
                </text>
              );
            })}
          </g>
        </svg>
      </div>

      <div className="jc-welcome-copy">
        <h1 className="display-serif jc-welcome-line">{copy.line}</h1>
        <p className="jc-welcome-sub">{copy.sub}</p>
        <button type="button" className="jc-welcome-cta" onClick={onSetSail}>
          {copy.cta}
          <ArrowRight size={18} strokeWidth={1.6} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
