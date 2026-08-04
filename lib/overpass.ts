import { haversineDistance, type Coordinates } from "./bearing";
import { type TagFilter } from "./categories";
import { cacheGet, cacheSet } from "./overpass-cache";

export type OverpassCandidate = {
  lat: number;
  lon: number;
  distanceMeters: number;
  name?: string;
  address?: Record<string, string>;
  osmTags: Record<string, string>;
};

export type OverpassResult =
  | {
      status: "ok";
      candidates: OverpassCandidate[];
      searchRadiusMeters: number;
    }
  | { status: "no-results-in-range" }
  | { status: "connection-error" }
  // Overpass rents out a few per-IP slots and refuses when they are all taken. That
  // is a "wait a moment", not a broken connection, and the two must not share copy:
  // telling the user the seas are rough invites an immediate retry, which is the one
  // response that makes a rate limit last longer.
  | { status: "rate-limited" };

// The proxy relays Overpass's own 429 rather than folding it into its 502, so this
// status is the client's signal to say "wait", not "the connection broke".
const PROXY_RATE_LIMITED_STATUS = 429;

class RateLimitedError extends Error {}

const GEO_CELL_DECIMALS = 3;
// Decimals of latitude/longitude sent in the Overpass query body. 5 decimals is
// ~1.1 m — far more than POI search needs — while not transmitting the device's
// full-precision position. The local haversine still uses the raw origin.
const QUERY_COORD_DECIMALS = 5;
const RADIUS_LADDER_METERS = [1000, 3000, 9000, 25000] as const;
const MAX_CANDIDATES = 8;
// Upper bound on elements parsed from one Overpass response. This caps the parse
// loop's work (haversine + candidate allocation), NOT the memory peak: the full
// response is already materialized in heap by res.json() before this slice applies,
// so a true size defense — a Content-Length check or byte-limited read before
// json() — would be a separate mechanism (deferred, out of scope here).
// Sizing: the radius ladder returns at the first non-empty radius, so the largest
// legitimate response is a broad category (e.g. restaurant) at its first resolving
// radius in a dense metropolis — ~10–15k elements by OSM density. 50k leaves
// several× headroom so no real query is ever truncated (truncating could drop the
// nearest, since Overpass does not order by distance).
const MAX_RESPONSE_ELEMENTS = 50_000;
const OVERPASS_TIMEOUT_S = 25;
const FETCH_TIMEOUT_MS = 30_000;

// The browser cannot reach Overpass directly: it strips the required User-Agent
// (a forbidden request header) and Overpass's error responses omit CORS headers, so
// every cross-origin read is blocked. All Overpass traffic goes through our
// same-origin proxy (app/api/overpass/route.ts), which sets a real User-Agent
// server-side and is CDN-cacheable as a GET.
const OVERPASS_PROXY_PATH = "/api/overpass";

const inFlight = new Map<string, Promise<OverpassResult>>();

// Order-independent string identity for a filter set: predicates within a
// filter are AND-ed (sorted, joined with "+"), filters are OR-ed (sorted,
// joined with ","). Shared by the cache key and the search hook's dedup check.
export function canonicalFilters(filters: readonly TagFilter[]): string {
  return filters
    .map((filter) =>
      filter
        .map((tag) => `${tag.key}=${tag.value}`)
        .sort()
        .join("+"),
    )
    .sort()
    .join(",");
}

export function cacheKey(
  filters: readonly TagFilter[],
  origin: Coordinates,
): string {
  const latCell = origin.lat.toFixed(GEO_CELL_DECIMALS);
  const lonCell = origin.lon.toFixed(GEO_CELL_DECIMALS);
  return `${canonicalFilters(filters)}@${latCell},${lonCell}`;
}

function escapeOverpassLiteral(s: string): string {
  return s.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

export function buildOverpassQuery(
  filters: readonly TagFilter[],
  origin: Coordinates,
  radiusMeters: number,
): string {
  const lat = origin.lat.toFixed(QUERY_COORD_DECIMALS);
  const lon = origin.lon.toFixed(QUERY_COORD_DECIMALS);
  const clauses: string[] = [];
  for (const filter of filters) {
    // A filter's predicates are AND-ed by chaining bracket selectors on one
    // element clause (e.g. ["amenity"="place_of_worship"]["religion"="christian"]).
    const predicates = filter
      .map(
        (tag) =>
          `["${escapeOverpassLiteral(tag.key)}"="${escapeOverpassLiteral(tag.value)}"]`,
      )
      .join("");
    for (const type of ["node", "way", "relation"] as const) {
      clauses.push(
        `  ${type}${predicates}(around:${radiusMeters},${lat},${lon});`,
      );
    }
  }
  return [
    `[out:json][timeout:${OVERPASS_TIMEOUT_S}];`,
    "(",
    ...clauses,
    ");",
    "out center;",
  ].join("\n");
}

type RawElement = {
  type?: unknown;
  lat?: unknown;
  lon?: unknown;
  center?: { lat?: unknown; lon?: unknown };
  tags?: Record<string, unknown>;
};

function isValidLatLon(lat: number, lon: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    lat >= -90 &&
    lat <= 90 &&
    lon >= -180 &&
    lon <= 180
  );
}

function extractPoint(
  el: RawElement,
): { lat: number; lon: number } | undefined {
  if (
    el.type === "node" &&
    typeof el.lat === "number" &&
    typeof el.lon === "number" &&
    isValidLatLon(el.lat, el.lon)
  ) {
    return { lat: el.lat, lon: el.lon };
  }
  if (
    (el.type === "way" || el.type === "relation") &&
    el.center &&
    typeof el.center === "object" &&
    typeof el.center.lat === "number" &&
    typeof el.center.lon === "number" &&
    isValidLatLon(el.center.lat, el.center.lon)
  ) {
    return { lat: el.center.lat, lon: el.center.lon };
  }
  return undefined;
}

function extractStringTags(raw: unknown): Record<string, string> {
  if (!raw || typeof raw !== "object") return {};
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof v === "string") out[k] = v;
  }
  return out;
}

export function parseOverpassResponse(
  json: unknown,
  origin: Coordinates,
): OverpassCandidate[] {
  if (!json || typeof json !== "object") return [];
  const elements = (json as { elements?: unknown }).elements;
  if (!Array.isArray(elements)) return [];

  const candidates: OverpassCandidate[] = [];
  for (const el of elements.slice(0, MAX_RESPONSE_ELEMENTS)) {
    if (!el || typeof el !== "object") continue;
    const point = extractPoint(el as RawElement);
    if (!point) continue;

    const osmTags = extractStringTags((el as RawElement).tags);
    const name = osmTags["name"];
    const address: Record<string, string> = {};
    for (const [k, v] of Object.entries(osmTags)) {
      if (k.startsWith("addr:")) address[k] = v;
    }

    candidates.push({
      lat: point.lat,
      lon: point.lon,
      distanceMeters: haversineDistance(origin, point),
      name,
      address: Object.keys(address).length > 0 ? address : undefined,
      osmTags,
    });
  }
  return candidates;
}

async function fetchViaProxy(
  ql: string,
  signal?: AbortSignal,
): Promise<unknown> {
  const timeoutController = new AbortController();
  const timer = setTimeout(() => timeoutController.abort(), FETCH_TIMEOUT_MS);
  const onCallerAbort = () => timeoutController.abort();
  if (signal) {
    if (signal.aborted) timeoutController.abort();
    else signal.addEventListener("abort", onCallerAbort);
  }

  try {
    const res = await fetch(
      `${OVERPASS_PROXY_PATH}?data=${encodeURIComponent(ql)}`,
      {
        method: "GET",
        headers: { Accept: "application/json" },
        signal: timeoutController.signal,
      },
    );
    if (res.status === PROXY_RATE_LIMITED_STATUS) {
      throw new RateLimitedError(`Overpass proxy HTTP ${res.status}`);
    }
    if (!res.ok) {
      throw new Error(`Overpass proxy HTTP ${res.status}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
    if (signal) signal.removeEventListener("abort", onCallerAbort);
  }
}

async function runLadder(
  filters: readonly TagFilter[],
  origin: Coordinates,
  signal?: AbortSignal,
): Promise<OverpassResult> {
  for (const radius of RADIUS_LADDER_METERS) {
    const ql = buildOverpassQuery(filters, origin, radius);
    let json: unknown;
    try {
      json = await fetchViaProxy(ql, signal);
    } catch (error) {
      // Abandon the whole radius ladder either way: a wider radius is a heavier
      // query, so climbing it while rate-limited or disconnected only makes things
      // worse.
      return error instanceof RateLimitedError
        ? { status: "rate-limited" }
        : { status: "connection-error" };
    }
    const candidates = parseOverpassResponse(json, origin)
      .sort((a, b) => a.distanceMeters - b.distanceMeters)
      .slice(0, MAX_CANDIDATES);
    if (candidates.length > 0) {
      return { status: "ok", candidates, searchRadiusMeters: radius };
    }
  }
  return { status: "no-results-in-range" };
}

export function searchOverpass(params: {
  filters: readonly TagFilter[];
  origin: Coordinates;
  signal?: AbortSignal;
}): Promise<OverpassResult> {
  const { filters, origin, signal } = params;
  const key = cacheKey(filters, origin);

  const existing = inFlight.get(key);
  if (existing) return existing;

  const work = (async () => {
    const cached = await cacheGet(key);
    if (cached) return cached.result;

    const result = await runLadder(filters, origin, signal);
    // Only real answers are worth keeping; caching a failure would serve it back
    // long after the upstream recovered.
    if (result.status === "ok" || result.status === "no-results-in-range") {
      await cacheSet(key, result);
    }
    return result;
  })().finally(() => {
    inFlight.delete(key);
  });

  inFlight.set(key, work);
  return work;
}
