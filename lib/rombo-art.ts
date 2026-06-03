// The four brass facets of the needle rombo — transcribed verbatim from
// ROMBO-final.svg (the brand mark, one point of the faceted rose). Extracted to a
// shared const so the live needle (RomboArt in compass.tsx) and the onboarding
// needle-birth morph render from ONE source — the morph's final frame is provably
// the same geometry the dial lands on. Never mirror, redraw, retransform or
// retouch these values. Pure data: no React, safe to import anywhere.

export type FacetDef = {
  transform: string;
  d: string;
  fill: string;
};

// Document order matters: the fills are unique and the needle-birth maps each
// facet to its straight/curved crystallisation pair by index.
export const ROMBO_FACETS: readonly FacetDef[] = [
  {
    transform: "matrix(0.646359,0,0,-1.136713,351.144191,2203.532302)",
    d: "M993.5,1263.89C1003.223,1191.422 1053.15,1164.676 1120.46,1157.699L993.5,1473.508C978.295,1402.915 959.463,1332.15 993.5,1263.89Z",
    fill: "rgb(205,149,35)",
  },
  {
    transform: "matrix(0.646359,0,0,-1.136713,351.144191,2396.950052)",
    d: "M993.806,1202.058L1120.46,1327.855L993.5,1434.063C946.941,1358.537 952.018,1281.009 993.806,1202.058Z",
    fill: "rgb(214,163,59)",
  },
  {
    transform: "matrix(-0.646359,0,0,-1.136713,1635.460011,2396.950052)",
    d: "M993.194,1202.058L1119.848,1327.855C1069.533,1408.634 1028.394,1438.631 993.5,1434.063L993.194,1202.058Z",
    fill: "rgb(250,220,127)",
  },
  {
    transform: "matrix(-0.643364,0,0,-1.129468,1632.484709,2192.857289)",
    d: "M993.5,1262.563L1120.436,1155.673L993.5,1473.508L993.5,1262.563Z",
    fill: "rgb(240,204,105)",
  },
] as const;
