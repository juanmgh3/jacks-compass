import { haversineDistance, type Coordinates } from "./bearing";
import { cacheGet, cacheSet } from "./overpass-cache";
import { type OSMTag } from "./joke-dictionary";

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
  | { status: "connection-error" };

const GEO_CELL_DECIMALS = 3;
const RADIUS_LADDER_METERS = [1000, 3000, 9000, 25000] as const;
const MAX_CANDIDATES = 8;
const OVERPASS_TIMEOUT_S = 25;
const FETCH_TIMEOUT_MS = 30_000;

const OVERPASS_PRIMARY =
  process.env.NEXT_PUBLIC_OVERPASS_URL ??
  "https://overpass-api.de/api/interpreter";
const OVERPASS_SECONDARY =
  process.env.NEXT_PUBLIC_OVERPASS_URL_SECONDARY ??
  "https://overpass.kumi.systems/api/interpreter";
const OVERPASS_USER_AGENT = "jacks-compass/0.1.0";

const inFlight = new Map<string, Promise<OverpassResult>>();

export function cacheKey(tags: OSMTag[], origin: Coordinates): string {
  const tagsCanonical = tags
    .map((t) => `${t.key}=${t.value}`)
    .sort()
    .join(",");
  const latCell = origin.lat.toFixed(GEO_CELL_DECIMALS);
  const lonCell = origin.lon.toFixed(GEO_CELL_DECIMALS);
  return `${tagsCanonical}@${latCell},${lonCell}`;
}

function escapeOverpassLiteral(s: string): string {
  return s.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

export function buildOverpassQuery(
  tags: OSMTag[],
  origin: Coordinates,
  radiusMeters: number,
): string {
  const lat = origin.lat.toFixed(7);
  const lon = origin.lon.toFixed(7);
  const clauses: string[] = [];
  for (const tag of tags) {
    const k = escapeOverpassLiteral(tag.key);
    const v = escapeOverpassLiteral(tag.value);
    for (const type of ["node", "way", "relation"] as const) {
      clauses.push(
        `  ${type}["${k}"="${v}"](around:${radiusMeters},${lat},${lon});`,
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

function extractPoint(
  el: RawElement,
): { lat: number; lon: number } | undefined {
  if (
    el.type === "node" &&
    typeof el.lat === "number" &&
    typeof el.lon === "number"
  ) {
    return { lat: el.lat, lon: el.lon };
  }
  if (
    (el.type === "way" || el.type === "relation") &&
    el.center &&
    typeof el.center === "object" &&
    typeof el.center.lat === "number" &&
    typeof el.center.lon === "number"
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
  for (const el of elements) {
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

async function fetchOverpassAt(
  endpoint: string,
  ql: string,
  signal?: AbortSignal,
): Promise<unknown> {
  const timeoutController = new AbortController();
  const timer = setTimeout(
    () => timeoutController.abort(),
    FETCH_TIMEOUT_MS,
  );
  const onCallerAbort = () => timeoutController.abort();
  if (signal) {
    if (signal.aborted) timeoutController.abort();
    else signal.addEventListener("abort", onCallerAbort);
  }

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        "User-Agent": OVERPASS_USER_AGENT,
        Accept: "application/json",
      },
      body: "data=" + encodeURIComponent(ql),
      signal: timeoutController.signal,
    });
    if (!res.ok) {
      throw new Error(`Overpass HTTP ${res.status}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
    if (signal) signal.removeEventListener("abort", onCallerAbort);
  }
}

async function fetchWithFallback(
  ql: string,
  signal?: AbortSignal,
): Promise<unknown> {
  try {
    return await fetchOverpassAt(OVERPASS_PRIMARY, ql, signal);
  } catch {
    return await fetchOverpassAt(OVERPASS_SECONDARY, ql, signal);
  }
}

async function runLadder(
  tags: OSMTag[],
  origin: Coordinates,
  signal?: AbortSignal,
): Promise<OverpassResult> {
  for (const radius of RADIUS_LADDER_METERS) {
    const ql = buildOverpassQuery(tags, origin, radius);
    let json: unknown;
    try {
      json = await fetchWithFallback(ql, signal);
    } catch {
      return { status: "connection-error" };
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
  tags: OSMTag[];
  origin: Coordinates;
  signal?: AbortSignal;
}): Promise<OverpassResult> {
  const { tags, origin, signal } = params;
  const key = cacheKey(tags, origin);

  const existing = inFlight.get(key);
  if (existing) return existing;

  const work = (async () => {
    const cached = await cacheGet(key);
    if (cached) return cached.result;

    const result = await runLadder(tags, origin, signal);
    if (result.status !== "connection-error") {
      await cacheSet(key, result);
    }
    return result;
  })().finally(() => {
    inFlight.delete(key);
  });

  inFlight.set(key, work);
  return work;
}
