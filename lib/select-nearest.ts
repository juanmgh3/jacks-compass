import { type OverpassCandidate } from "./overpass";

// Picks the single closest candidate by great-circle distance. Does not assume
// the input is pre-sorted, so it stays correct regardless of how the Overpass
// client orders its results.
export function selectNearest(
  candidates: readonly OverpassCandidate[],
): OverpassCandidate | null {
  let nearest: OverpassCandidate | null = null;
  for (const candidate of candidates) {
    if (nearest === null || candidate.distanceMeters < nearest.distanceMeters) {
      nearest = candidate;
    }
  }
  return nearest;
}
