"use client";

import { memo, useLayoutEffect, useRef } from "react";

import { useNeedleBirth } from "@/hooks/use-needle-birth";
import { C, NEEDLE_H, VB } from "@/lib/dial-geometry";
import { NEEDLE_FACETS, needlePathAt, ROSE_ARM_SCALE } from "@/lib/needle-birth";
import { ROMBO_FACETS } from "@/lib/rombo-art";
import {
  NEEDLE_PUNTA_CLASS,
  ROSE_PUNTAS,
  type RoseFacet,
} from "@/lib/rose-facets";

// First-run gate. The onboarding flag's no-flash init script marks
// <html data-onboarded="1"> before paint for returning visitors only; markOnboarded
// never sets it, so a first-timer's attribute stays absent the whole session. The
// module-singleton latch stops a locale-switch remount (client nav, modules persist)
// from replaying; a real reload re-reads localStorage → the attribute is set → skip.
let hasPlayed = false;

export function shouldPlayNeedleBirth(): boolean {
  if (typeof document === "undefined") return false;
  if (hasPlayed) return false;
  if (document.documentElement.dataset.onboarded === "1") return false;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  hasPlayed = true;
  return true;
}

const NEEDLE_PUNTA = `punta ${NEEDLE_PUNTA_CLASS}`;

// Render plan with stable ref slots: punta-w (the wide needle arm) fades on the
// arm track to reach rosa-intermedia; the other twelve facets fade on the rest
// track. Computed once so the slot indices never shift between renders.
type PlanFacet = { facet: RoseFacet; slot: number };
type PlanPunta = { className: string; isArm: boolean; facets: PlanFacet[] };

const ROSE_PLAN: PlanPunta[] = (() => {
  let armSlot = 0;
  let restSlot = 0;
  return ROSE_PUNTAS.map((punta) => {
    const isArm = punta.className === NEEDLE_PUNTA;
    return {
      className: punta.className,
      isArm,
      facets: punta.facets.map((facet) => ({
        facet,
        slot: isArm ? armSlot++ : restSlot++,
      })),
    };
  });
})();

// FloatingRombo's fit, reused verbatim: centre the bbox at the origin and scale to
// the given on-screen height. Identical formatting so the needle placement matches
// the live needle byte-for-byte (zero jump at the swap).
function placement(box: DOMRect, scale: number): string {
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  return `translate(${(-scale * cx).toFixed(3)} ${(-scale * cy).toFixed(3)}) scale(${scale.toFixed(5)})`;
}

type NeedleBirthProps = { onComplete: () => void };

// Memoised: the parent (CompassSearch) re-renders on every geolocation tick, but the
// morph owns its DOM imperatively — a re-render would only churn the ref callbacks.
export const NeedleBirth = memo(function NeedleBirth({
  onComplete,
}: NeedleBirthProps) {
  const needleMeasureRef = useRef<SVGGElement | null>(null);
  const needleLayerRef = useRef<SVGGElement | null>(null);
  const roseLayerRef = useRef<SVGGElement | null>(null);
  const armGroupRef = useRef<SVGGElement | null>(null);
  const armPathRefs = useRef<(SVGPathElement | null)[]>([]);
  const restPathRefs = useRef<(SVGPathElement | null)[]>([]);
  const needlePathRefs = useRef<(SVGPathElement | null)[]>([]);

  // Both placements before paint (no flash):
  //  - needle layer: FloatingRombo's fit on the CURVED rombo, so the morph lands
  //    exactly where the live needle rests.
  //  - rose layer: centre the whole rose on the dial, scaled so the wide arm
  //    (punta-w) is NEEDLE_H tall. The centred needle then sits at the rose's hub,
  //    masked by the N–S arms until they fade.
  useLayoutEffect(() => {
    const needleBox = needleMeasureRef.current?.getBBox();
    if (needleBox && needleBox.height) {
      needleLayerRef.current?.setAttribute(
        "transform",
        placement(needleBox, NEEDLE_H / needleBox.height),
      );
    }

    const roseBox = roseLayerRef.current?.getBBox();
    const armBox = armGroupRef.current?.getBBox();
    if (roseBox && armBox && armBox.height) {
      roseLayerRef.current?.setAttribute(
        "transform",
        placement(roseBox, (NEEDLE_H * ROSE_ARM_SCALE) / armBox.height),
      );
    }
  }, []);

  useNeedleBirth({
    armPathRefs,
    restPathRefs,
    needlePathRefs,
    enabled: true,
    onComplete,
  });

  return (
    <svg
      viewBox={`0 0 ${VB} ${VB}`}
      className="pointer-events-none absolute inset-0 block h-full w-full overflow-visible"
      aria-hidden="true"
    >
      <g transform={`translate(${C} ${C})`}>
        {/* Hidden curved rombo, measured for the needle placement only. */}
        <g ref={needleMeasureRef} style={{ visibility: "hidden" }}>
          {ROMBO_FACETS.map((facet) => (
            <g key={facet.fill} transform={facet.transform}>
              <path d={facet.d} fill={facet.fill} />
            </g>
          ))}
        </g>

        {/* Needle layer — behind, so the rose masks it; holds lit, kindles, then
            crystallises straight → curved. */}
        <g ref={needleLayerRef}>
          {ROMBO_FACETS.map((facet, index) => (
            <g key={facet.fill} transform={facet.transform}>
              <path
                ref={(el) => {
                  needlePathRefs.current[index] = el;
                }}
                d={needlePathAt(NEEDLE_FACETS[index], 0)}
                fill={facet.fill}
              />
            </g>
          ))}
        </g>

        {/* Rose layer — the real logo, on top, fading to reveal the needle. */}
        <g ref={roseLayerRef}>
          {ROSE_PLAN.map((punta) => (
            <g key={punta.className} ref={punta.isArm ? armGroupRef : undefined}>
              {punta.facets.map(({ facet, slot }) => {
                const assign = (el: SVGPathElement | null) => {
                  (punta.isArm ? armPathRefs : restPathRefs).current[slot] = el;
                };
                return facet.transform ? (
                  <g key={facet.fill} transform={facet.transform}>
                    <path ref={assign} d={facet.d} fill={facet.fill} />
                  </g>
                ) : (
                  <path key={facet.fill} ref={assign} d={facet.d} fill={facet.fill} />
                );
              })}
            </g>
          ))}
        </g>
      </g>
    </svg>
  );
});
