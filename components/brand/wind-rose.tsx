import { ROSE_PUNTAS } from "@/lib/rose-facets";

type WindRoseProps = {
  size?: number | string;
  className?: string;
  title?: string;
};

// The faceted brand rose. Facet data lives in lib/rose-facets.ts (transcribed from
// public/logo.svg) so the onboarding needle-birth morph reuses the exact same rose.
// The four cardinal points are grouped as .punta-{n,e,s,w} so the Puntas loader can
// fade them in cascade; every other consumer (Respiración, the future watermark)
// treats the whole rose as one mark. The needle's rombo (RomboArt in compass.tsx)
// is a separate piece and is not derived from this.
export function WindRose({ size, className, title }: WindRoseProps) {
  return (
    <svg
      viewBox="0 0 2000 2000"
      width={size}
      height={size}
      className={className}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      {title ? <title>{title}</title> : null}
      <g transform="matrix(1.975063,0,0,1.975063,-962.224719,-1006.54708)">
        {ROSE_PUNTAS.map((punta) => (
          <g key={punta.className} className={punta.className}>
            {punta.facets.map((facet) =>
              facet.transform ? (
                <g key={facet.fill} transform={facet.transform}>
                  <path d={facet.d} fill={facet.fill} />
                </g>
              ) : (
                <path key={facet.fill} d={facet.d} fill={facet.fill} />
              ),
            )}
          </g>
        ))}
      </g>
    </svg>
  );
}
