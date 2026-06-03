import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { RomboArt } from "./compass";

// Regression guard for the lib/rombo-art.ts extraction: RomboArt must render
// byte-for-byte what it rendered before the refactor. The oracle below is the
// pre-refactor JSX transcribed verbatim; both go through the same renderer, so any
// drift in the extracted facet data (a transposed digit, a reordered facet) fails
// here rather than silently shifting the live needle.
function RomboArtPreRefactor() {
  return (
    <g>
      <g transform="matrix(0.646359,0,0,-1.136713,351.144191,2203.532302)">
        <path
          d="M993.5,1263.89C1003.223,1191.422 1053.15,1164.676 1120.46,1157.699L993.5,1473.508C978.295,1402.915 959.463,1332.15 993.5,1263.89Z"
          fill="rgb(205,149,35)"
        />
      </g>
      <g transform="matrix(0.646359,0,0,-1.136713,351.144191,2396.950052)">
        <path
          d="M993.806,1202.058L1120.46,1327.855L993.5,1434.063C946.941,1358.537 952.018,1281.009 993.806,1202.058Z"
          fill="rgb(214,163,59)"
        />
      </g>
      <g transform="matrix(-0.646359,0,0,-1.136713,1635.460011,2396.950052)">
        <path
          d="M993.194,1202.058L1119.848,1327.855C1069.533,1408.634 1028.394,1438.631 993.5,1434.063L993.194,1202.058Z"
          fill="rgb(250,220,127)"
        />
      </g>
      <g transform="matrix(-0.643364,0,0,-1.129468,1632.484709,2192.857289)">
        <path
          d="M993.5,1262.563L1120.436,1155.673L993.5,1473.508L993.5,1262.563Z"
          fill="rgb(240,204,105)"
        />
      </g>
    </g>
  );
}

describe("RomboArt", () => {
  it("renders byte-identical to the pre-refactor markup", () => {
    expect(renderToStaticMarkup(<RomboArt />)).toBe(
      renderToStaticMarkup(<RomboArtPreRefactor />),
    );
  });
});
