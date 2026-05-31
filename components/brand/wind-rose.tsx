type WindRoseProps = {
  size?: number | string;
  className?: string;
  title?: string;
};

// The faceted brand rose, transcribed verbatim from public/logo.svg. The four
// cardinal points are grouped as .punta-{n,e,s,w} so the Puntas loader can fade
// them in cascade; every other consumer (Respiración, the future watermark)
// treats the whole rose as one mark. Brass facet fills are hard-coded on purpose
// — brass is an anchor colour that survives both themes, so the rose never
// dissolves into grey. The needle's rombo (RomboArt in compass.tsx) is a separate
// piece and is not derived from this.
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
        <g className="punta punta-e">
          <g transform="matrix(0,-1.60656,1.43001,0,-658.231087,2676.37136)">
            <path
              d="M947.285,1064.977L1029.168,1155.049L865.401,1155.049L947.285,1064.977Z"
              fill="rgb(248,215,117)"
            />
          </g>
          <g transform="matrix(-0,-1.60656,-1.43001,0,2645.231087,2676.37136)">
            <path
              d="M947.285,1064.977L1029.168,1155.049L865.401,1155.049L947.285,1064.977Z"
              fill="rgb(199,148,49)"
            />
          </g>
          <path
            d="M993.5,1286.052L1122.304,1154.502L993.5,1472.887L993.5,1286.052Z"
            fill="rgb(192,141,46)"
          />
          <g transform="matrix(-1,0,0,1,1987,0)">
            <path
              d="M993.5,1286.052L1122.304,1154.502L993.5,1472.887L993.5,1286.052Z"
              fill="rgb(228,184,80)"
            />
          </g>
        </g>
        <g className="punta punta-n">
          <g transform="matrix(0,-1,1.050613,0,-90.630523,2016.450848)">
            <path
              d="M993.5,1263.89L1125.663,1152.455L993.5,1473.508L993.5,1263.89Z"
              fill="rgb(235,192,89)"
            />
          </g>
          <g transform="matrix(0,-1,1.050613,0,-269.397949,2016.450848)">
            <path
              d="M993.5,1202.058L1125.663,1322.611L993.5,1434.063L993.5,1202.058Z"
              fill="rgb(248,215,119)"
            />
          </g>
          <g transform="matrix(0,1,1.050613,-0,-269.397949,29.450848)">
            <path
              d="M993.5,1202.058L1125.051,1324.657L993.5,1434.063L993.5,1202.058Z"
              fill="rgb(212,162,59)"
            />
          </g>
          <g transform="matrix(0,0.995367,1.043917,-0,-80.764084,34.054019)">
            <path
              d="M993.5,1262.563L1125.663,1152.455L993.5,1473.508L993.5,1262.563Z"
              fill="rgb(185,133,38)"
            />
          </g>
        </g>
        <g className="punta punta-w">
          <g transform="matrix(1,-0,0,-1.050613,-0.306175,2107.081371)">
            <path
              d="M993.5,1263.89L1120.46,1157.699L993.5,1473.508L993.5,1263.89Z"
              fill="rgb(205,149,35)"
            />
          </g>
          <g transform="matrix(1,-0,0,-1.050613,-0.306175,2285.848797)">
            <path
              d="M993.806,1202.058L1120.46,1327.855L993.5,1434.063L993.806,1202.058Z"
              fill="rgb(214,163,59)"
            />
          </g>
          <g transform="matrix(-1,-0,0,-1.050613,1986.693825,2285.848797)">
            <path
              d="M993.194,1202.058L1119.848,1327.855L993.5,1434.063L993.194,1202.058Z"
              fill="rgb(250,220,127)"
            />
          </g>
          <g transform="matrix(-0.995367,-0,0,-1.043917,1982.090654,2097.214932)">
            <path
              d="M993.5,1262.563L1120.436,1155.673L993.5,1473.508L993.5,1262.563Z"
              fill="rgb(240,204,105)"
            />
          </g>
        </g>
        <g className="punta punta-s">
          <g transform="matrix(-0,-1,-1.050613,0,2077.630523,2016.450848)">
            <path
              d="M993.5,1263.89L1125.663,1152.455L993.5,1473.508L993.5,1263.89Z"
              fill="rgb(235,192,89)"
            />
          </g>
          <g transform="matrix(-0,-1,-1.050613,0,2256.397949,2016.450848)">
            <path
              d="M993.5,1202.058L1125.663,1322.611L993.5,1434.063L993.5,1202.058Z"
              fill="rgb(248,215,119)"
            />
          </g>
          <g transform="matrix(-0,1,-1.050613,-0,2256.397949,29.450848)">
            <path
              d="M993.5,1202.058L1125.051,1324.657L993.5,1434.063L993.5,1202.058Z"
              fill="rgb(219,172,70)"
            />
          </g>
          <g transform="matrix(-0,0.995367,-1.043917,-0,2067.764084,34.054019)">
            <path
              d="M993.5,1262.563L1125.663,1152.455L993.5,1473.508L993.5,1262.563Z"
              fill="rgb(204,154,54)"
            />
          </g>
        </g>
      </g>
    </svg>
  );
}
