// The sixteen brass facets of the faceted wind rose — transcribed verbatim from
// public/logo.svg, grouped into the four puntas the Puntas loader fades in cascade.
// Extracted to a shared const so the brand mark (WindRose) and the onboarding
// needle-birth morph render from ONE source: the morph's lit rose IS the real logo,
// never a parallel geometry. Brass fills are hard-coded — brass is an anchor colour
// that survives both themes, so the rose never dissolves into grey. Pure data: no
// React, safe to import anywhere.
//
// `transform` is optional: one facet in punta-e is authored as a bare <path> with
// no wrapper group, so it must render without one to stay byte-identical.

export type RoseFacet = {
  transform?: string;
  d: string;
  fill: string;
};

export type RosePunta = {
  className: string;
  facets: readonly RoseFacet[];
};

// punta-w carries the four needle facets (the wide, in-logo form of RomboArt); the
// needle-birth fades it first to reach the rosa-intermedia frame.
export const NEEDLE_PUNTA_CLASS = "punta-w";

export const ROSE_PUNTAS: readonly RosePunta[] = [
  {
    className: "punta punta-e",
    facets: [
      {
        transform: "matrix(0,-1.60656,1.43001,0,-658.231087,2676.37136)",
        d: "M947.285,1064.977L1029.168,1155.049L865.401,1155.049L947.285,1064.977Z",
        fill: "rgb(248,215,117)",
      },
      {
        transform: "matrix(-0,-1.60656,-1.43001,0,2645.231087,2676.37136)",
        d: "M947.285,1064.977L1029.168,1155.049L865.401,1155.049L947.285,1064.977Z",
        fill: "rgb(199,148,49)",
      },
      {
        d: "M993.5,1286.052L1122.304,1154.502L993.5,1472.887L993.5,1286.052Z",
        fill: "rgb(192,141,46)",
      },
      {
        transform: "matrix(-1,0,0,1,1987,0)",
        d: "M993.5,1286.052L1122.304,1154.502L993.5,1472.887L993.5,1286.052Z",
        fill: "rgb(228,184,80)",
      },
    ],
  },
  {
    className: "punta punta-n",
    facets: [
      {
        transform: "matrix(0,-1,1.050613,0,-90.630523,2016.450848)",
        d: "M993.5,1263.89L1125.663,1152.455L993.5,1473.508L993.5,1263.89Z",
        fill: "rgb(235,192,89)",
      },
      {
        transform: "matrix(0,-1,1.050613,0,-269.397949,2016.450848)",
        d: "M993.5,1202.058L1125.663,1322.611L993.5,1434.063L993.5,1202.058Z",
        fill: "rgb(248,215,119)",
      },
      {
        transform: "matrix(0,1,1.050613,-0,-269.397949,29.450848)",
        d: "M993.5,1202.058L1125.051,1324.657L993.5,1434.063L993.5,1202.058Z",
        fill: "rgb(212,162,59)",
      },
      {
        transform: "matrix(0,0.995367,1.043917,-0,-80.764084,34.054019)",
        d: "M993.5,1262.563L1125.663,1152.455L993.5,1473.508L993.5,1262.563Z",
        fill: "rgb(185,133,38)",
      },
    ],
  },
  {
    className: "punta punta-w",
    facets: [
      {
        transform: "matrix(1,-0,0,-1.050613,-0.306175,2107.081371)",
        d: "M993.5,1263.89L1120.46,1157.699L993.5,1473.508L993.5,1263.89Z",
        fill: "rgb(205,149,35)",
      },
      {
        transform: "matrix(1,-0,0,-1.050613,-0.306175,2285.848797)",
        d: "M993.806,1202.058L1120.46,1327.855L993.5,1434.063L993.806,1202.058Z",
        fill: "rgb(214,163,59)",
      },
      {
        transform: "matrix(-1,-0,0,-1.050613,1986.693825,2285.848797)",
        d: "M993.194,1202.058L1119.848,1327.855L993.5,1434.063L993.194,1202.058Z",
        fill: "rgb(250,220,127)",
      },
      {
        transform: "matrix(-0.995367,-0,0,-1.043917,1982.090654,2097.214932)",
        d: "M993.5,1262.563L1120.436,1155.673L993.5,1473.508L993.5,1262.563Z",
        fill: "rgb(240,204,105)",
      },
    ],
  },
  {
    className: "punta punta-s",
    facets: [
      {
        transform: "matrix(-0,-1,-1.050613,0,2077.630523,2016.450848)",
        d: "M993.5,1263.89L1125.663,1152.455L993.5,1473.508L993.5,1263.89Z",
        fill: "rgb(235,192,89)",
      },
      {
        transform: "matrix(-0,-1,-1.050613,0,2256.397949,2016.450848)",
        d: "M993.5,1202.058L1125.663,1322.611L993.5,1434.063L993.5,1202.058Z",
        fill: "rgb(248,215,119)",
      },
      {
        transform: "matrix(-0,1,-1.050613,-0,2256.397949,29.450848)",
        d: "M993.5,1202.058L1125.051,1324.657L993.5,1434.063L993.5,1202.058Z",
        fill: "rgb(219,172,70)",
      },
      {
        transform: "matrix(-0,0.995367,-1.043917,-0,2067.764084,34.054019)",
        d: "M993.5,1262.563L1125.663,1152.455L993.5,1473.508L993.5,1262.563Z",
        fill: "rgb(204,154,54)",
      },
    ],
  },
] as const;
