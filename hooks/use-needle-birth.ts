"use client";

import { useEffect } from "react";
import type { RefObject } from "react";

import { rgbString } from "@/lib/compass-reactive";
import {
  armOpacityAt,
  crystallizeAt,
  kindleAt,
  kindleFill,
  NEEDLE_BIRTH_MS,
  NEEDLE_FACETS,
  NEEDLE_FILLS,
  needlePathAt,
  restOpacityAt,
} from "@/lib/needle-birth";

// The single rAF loop that drives the needle-birth morph. One clock, all writes
// imperative (inline fill-opacity / fill, the `d` attribute), phase-locked so the
// cross-dissolve, ember and crystallisation never drift apart — the same shape as
// use-compass-reactive. `d` MUST be JS-driven (CSS `d` is unsupported on iOS
// Safari). Nothing here reads or writes React state per frame.

type UseNeedleBirthParams = {
  // punta-w (the wide needle arm): fades first, reaching the rosa-intermedia frame.
  armPathRefs: RefObject<(SVGPathElement | null)[]>;
  // the other twelve logo facets: fade after the arm.
  restPathRefs: RefObject<(SVGPathElement | null)[]>;
  // the four narrow RomboArt facets: hold lit, kindle, then crystallise.
  needlePathRefs: RefObject<(SVGPathElement | null)[]>;
  enabled: boolean;
  onComplete: () => void;
};

function writeNeedle(
  path: SVGPathElement,
  index: number,
  kindle: number,
  crystallize: number,
): void {
  path.style.fill = rgbString(kindleFill(NEEDLE_FILLS[index], kindle));
  path.setAttribute("d", needlePathAt(NEEDLE_FACETS[index], crystallize));
}

export function useNeedleBirth({
  armPathRefs,
  restPathRefs,
  needlePathRefs,
  enabled,
  onComplete,
}: UseNeedleBirthParams): void {
  useEffect(() => {
    if (!enabled) return;

    const armPaths = armPathRefs.current;
    const restPaths = restPathRefs.current;
    const needlePaths = needlePathRefs.current;

    let start = 0;
    let frame = 0;

    const apply = (t: number): void => {
      const arm = armOpacityAt(t);
      const rest = restOpacityAt(t);
      const kindle = kindleAt(t);
      const crystallize = crystallizeAt(t);

      for (const path of armPaths) {
        if (path) path.style.fillOpacity = String(arm);
      }
      for (const path of restPaths) {
        if (path) path.style.fillOpacity = String(rest);
      }
      for (let i = 0; i < needlePaths.length; i += 1) {
        const path = needlePaths[i];
        if (path) writeNeedle(path, i, kindle, crystallize);
      }
    };

    const render = (now: number): void => {
      if (!start) start = now;
      const t = (now - start) / NEEDLE_BIRTH_MS;

      if (t >= 1) {
        apply(1); // land exactly on RomboArt before the live needle takes over
        onComplete();
        return;
      }

      apply(t);
      frame = requestAnimationFrame(render);
    };

    frame = requestAnimationFrame(render);

    // Mid-morph unmount just cancels the frame; the overlay is going away and the
    // live needle renders the rest.
    return () => cancelAnimationFrame(frame);
  }, [enabled, armPathRefs, restPathRefs, needlePathRefs, onComplete]);
}
