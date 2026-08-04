import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type Mock,
} from "vitest";

import { type Coordinates } from "./bearing";
import { type OSMTag } from "./categories";
import {
  buildOverpassQuery,
  cacheKey,
  parseOverpassResponse,
  searchOverpass,
} from "./overpass";
import { cacheGet, cacheSet } from "./overpass-cache";

vi.mock("./overpass-cache", () => ({
  cacheGet: vi.fn(),
  cacheSet: vi.fn(),
}));

const GRANADA: Coordinates = { lat: 37.1773, lon: -3.5986 };
const BAR: OSMTag = { key: "amenity", value: "bar" };
const PUB: OSMTag = { key: "amenity", value: "pub" };

let fetchMock: Mock;

function jsonOk(body: unknown) {
  return { ok: true, status: 200, json: async () => body };
}

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  vi.mocked(cacheGet).mockReset().mockResolvedValue(null);
  vi.mocked(cacheSet).mockReset().mockResolvedValue(undefined);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("buildOverpassQuery", () => {
  it("emits header, union of node/way/relation per filter, and out center", () => {
    const ql = buildOverpassQuery(
      [[BAR], [{ key: "shop", value: "wine" }]],
      GRANADA,
      1000,
    );

    expect(ql).toContain("[out:json][timeout:25];");
    expect(ql.trim().endsWith("out center;")).toBe(true);

    expect(ql).toMatch(
      /node\["amenity"="bar"\]\(around:1000,37\.17730,-3\.59860\);/,
    );
    expect(ql).toMatch(
      /way\["amenity"="bar"\]\(around:1000,37\.17730,-3\.59860\);/,
    );
    expect(ql).toMatch(
      /relation\["amenity"="bar"\]\(around:1000,37\.17730,-3\.59860\);/,
    );
    expect(ql).toMatch(/node\["shop"="wine"\]\(around:1000,/);
  });

  it("emits a conjunctive filter as one clause per element type, for node/way/relation", () => {
    const ql = buildOverpassQuery(
      [
        [
          { key: "amenity", value: "place_of_worship" },
          { key: "religion", value: "christian" },
        ],
      ],
      GRANADA,
      1000,
    );
    for (const type of ["node", "way", "relation"]) {
      expect(ql).toContain(
        `${type}["amenity"="place_of_worship"]["religion"="christian"](around:1000,`,
      );
    }
    expect(ql.trim().endsWith("out center;")).toBe(true);
  });

  it("threads the radius value through every clause", () => {
    const ql = buildOverpassQuery([[BAR]], GRANADA, 9000);
    expect(ql).toContain("around:9000,");
    expect(ql).not.toContain("around:1000,");
  });

  it("truncates coordinates to 5 decimals so the full-precision position is not sent", () => {
    const ql = buildOverpassQuery(
      [[BAR]],
      { lat: 37.17731234, lon: -3.59867891 },
      1000,
    );
    expect(ql).toContain("around:1000,37.17731,-3.59868");
    // No coordinate carries 6+ decimals (radius and header have none either).
    expect(ql).not.toMatch(/\d\.\d{6,}/);
  });
});

describe("parseOverpassResponse", () => {
  it("reads lat/lon from nodes, center.lat/center.lon from ways and relations", () => {
    const json = {
      elements: [
        {
          type: "node",
          lat: GRANADA.lat + 0.001,
          lon: GRANADA.lon,
          tags: { name: "Node Bar" },
        },
        {
          type: "way",
          center: { lat: GRANADA.lat + 0.002, lon: GRANADA.lon },
          tags: { name: "Way Bar" },
        },
        {
          type: "relation",
          center: { lat: GRANADA.lat + 0.003, lon: GRANADA.lon },
          tags: { name: "Relation Bar" },
        },
      ],
    };
    const out = parseOverpassResponse(json, GRANADA);
    expect(out).toHaveLength(3);
    expect(out.map((c) => c.name)).toEqual([
      "Node Bar",
      "Way Bar",
      "Relation Bar",
    ]);
    for (const c of out) {
      expect(c.distanceMeters).toBeGreaterThan(0);
    }
  });

  it("drops ways and relations without a center", () => {
    const json = {
      elements: [
        { type: "way", tags: { name: "Way No Center" } },
        { type: "relation", tags: { name: "Rel No Center" } },
        {
          type: "node",
          lat: GRANADA.lat + 0.001,
          lon: GRANADA.lon,
          tags: { name: "Survivor" },
        },
      ],
    };
    const out = parseOverpassResponse(json, GRANADA);
    expect(out).toHaveLength(1);
    expect(out[0].name).toBe("Survivor");
  });

  it("extracts addr:* tags as the address record and leaves osmTags raw", () => {
    const json = {
      elements: [
        {
          type: "node",
          lat: GRANADA.lat + 0.001,
          lon: GRANADA.lon,
          tags: {
            name: "Librería del Sur",
            "addr:street": "Calle Real",
            "addr:housenumber": "42",
            shop: "books",
          },
        },
      ],
    };
    const [c] = parseOverpassResponse(json, GRANADA);
    expect(c.address).toEqual({
      "addr:street": "Calle Real",
      "addr:housenumber": "42",
    });
    expect(c.osmTags["shop"]).toBe("books");
    expect(c.osmTags["addr:street"]).toBe("Calle Real");
  });

  it("returns an empty array for malformed input", () => {
    expect(parseOverpassResponse(null, GRANADA)).toEqual([]);
    expect(parseOverpassResponse({}, GRANADA)).toEqual([]);
    expect(parseOverpassResponse({ elements: "no" }, GRANADA)).toEqual([]);
  });

  it("drops points with non-finite or out-of-range coordinates", () => {
    const json = {
      elements: [
        { type: "node", lat: Number.NaN, lon: GRANADA.lon, tags: { name: "NaN" } },
        { type: "node", lat: Infinity, lon: GRANADA.lon, tags: { name: "Inf" } },
        { type: "node", lat: 91, lon: 0, tags: { name: "Lat>90" } },
        { type: "node", lat: -91, lon: 0, tags: { name: "Lat<-90" } },
        { type: "node", lat: 0, lon: 181, tags: { name: "Lon>180" } },
        { type: "node", lat: 0, lon: -181, tags: { name: "Lon<-180" } },
        {
          type: "way",
          center: { lat: 200, lon: 200 },
          tags: { name: "Bad Center" },
        },
        {
          type: "node",
          lat: GRANADA.lat + 0.001,
          lon: GRANADA.lon,
          tags: { name: "Survivor" },
        },
      ],
    };
    const out = parseOverpassResponse(json, GRANADA);
    expect(out).toHaveLength(1);
    expect(out[0].name).toBe("Survivor");
  });

  it("caps the number of elements it parses (MAX_RESPONSE_ELEMENTS = 50000)", () => {
    const elements = Array.from({ length: 50_001 }, (_, i) => ({
      type: "node",
      lat: GRANADA.lat + i * 1e-7, // stays well within range and finite
      lon: GRANADA.lon,
      tags: { name: `POI ${i}` },
    }));
    const out = parseOverpassResponse({ elements }, GRANADA);
    expect(out).toHaveLength(50_000);
  });
});

describe("cacheKey", () => {
  it("canonicalizes filter order", () => {
    expect(cacheKey([[BAR], [PUB]], GRANADA)).toBe(
      cacheKey([[PUB], [BAR]], GRANADA),
    );
  });

  it("collapses origins that differ only past the 3rd decimal", () => {
    const a = cacheKey([[BAR]], { lat: 37.1771, lon: -3.5986 });
    const b = cacheKey([[BAR]], { lat: 37.1774, lon: -3.5986 });
    expect(a).toBe(b);
  });

  it("separates origins that differ in the 3rd decimal", () => {
    const a = cacheKey([[BAR]], { lat: 37.177, lon: -3.5986 });
    const b = cacheKey([[BAR]], { lat: 37.178, lon: -3.5986 });
    expect(a).not.toBe(b);
  });
});

describe("searchOverpass — happy path", () => {
  it("returns candidates sorted by distance and sliced to the top 8", async () => {
    const elements = Array.from({ length: 10 }, (_, i) => ({
      type: "node",
      lat: GRANADA.lat + (10 - i) * 0.0005,
      lon: GRANADA.lon,
      tags: { name: `POI ${i}` },
    }));
    fetchMock.mockResolvedValueOnce(jsonOk({ elements }));

    const result = await searchOverpass({
      filters: [[{ key: "happy-path", value: "sort" }]],
      origin: GRANADA,
    });

    expect(result.status).toBe("ok");
    if (result.status !== "ok") return;
    expect(result.candidates).toHaveLength(8);
    const distances = result.candidates.map((c) => c.distanceMeters);
    expect(distances).toEqual([...distances].sort((a, b) => a - b));
    expect(result.searchRadiusMeters).toBe(1000);
    expect(vi.mocked(cacheSet)).toHaveBeenCalledTimes(1);
  });
});

describe("searchOverpass — radius ladder", () => {
  it("expands through empty radii and reports the one that resolved", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonOk({ elements: [] }))
      .mockResolvedValueOnce(jsonOk({ elements: [] }))
      .mockResolvedValueOnce(
        jsonOk({
          elements: [
            {
              type: "node",
              lat: GRANADA.lat + 0.01,
              lon: GRANADA.lon,
              tags: { name: "Far Bar" },
            },
          ],
        }),
      );

    const result = await searchOverpass({
      filters: [[{ key: "ladder", value: "expand" }]],
      origin: GRANADA,
    });

    expect(result.status).toBe("ok");
    if (result.status !== "ok") return;
    expect(result.searchRadiusMeters).toBe(9000);
    expect(result.candidates).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(3);

    const lastUrl = String(fetchMock.mock.calls[2][0]);
    expect(decodeURIComponent(lastUrl)).toContain("around:9000");
  });

  it("returns no-results-in-range after exhausting the ladder", async () => {
    for (let i = 0; i < 4; i++) {
      fetchMock.mockResolvedValueOnce(jsonOk({ elements: [] }));
    }

    const result = await searchOverpass({
      filters: [[{ key: "ladder", value: "exhaust" }]],
      origin: GRANADA,
    });

    expect(result).toEqual({ status: "no-results-in-range" });
    expect(fetchMock).toHaveBeenCalledTimes(4);
    expect(vi.mocked(cacheSet)).toHaveBeenCalledWith(expect.any(String), {
      status: "no-results-in-range",
    });
  });
});

describe("searchOverpass — connection error", () => {
  it("returns connection-error when the proxy request fails, without trying further radii", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("proxy down"));

    const result = await searchOverpass({
      filters: [[{ key: "connection", value: "fail" }]],
      origin: GRANADA,
    });

    expect(result).toEqual({ status: "connection-error" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(vi.mocked(cacheSet)).not.toHaveBeenCalled();
  });
});

describe("searchOverpass — rate limit", () => {
  it("reports a proxy 429 as rate-limited, not as a connection error", async () => {
    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 429,
      json: async () => ({ error: "Overpass responded 429." }),
    });

    const result = await searchOverpass({
      filters: [[{ key: "rate", value: "limited" }]],
      origin: GRANADA,
    });

    expect(result).toEqual({ status: "rate-limited" });
  });

  it("stops the radius ladder and caches nothing when rate-limited", async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 429,
      json: async () => ({ error: "Overpass responded 429." }),
    });

    await searchOverpass({
      filters: [[{ key: "rate", value: "ladder" }]],
      origin: GRANADA,
    });

    // A wider radius is a heavier query — climbing the ladder while rate-limited
    // would only deepen the limit.
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(vi.mocked(cacheSet)).not.toHaveBeenCalled();
  });
});

describe("searchOverpass — cache", () => {
  it("returns the cached result without fetching when cacheGet hits", async () => {
    const cached = {
      result: {
        status: "ok" as const,
        candidates: [
          {
            lat: GRANADA.lat + 0.001,
            lon: GRANADA.lon,
            distanceMeters: 111,
            name: "Cached Bar",
            osmTags: { name: "Cached Bar", amenity: "bar" },
          },
        ],
        searchRadiusMeters: 1000,
      },
      storedAt: Date.now(),
    };
    vi.mocked(cacheGet).mockResolvedValueOnce(cached);

    const result = await searchOverpass({
      filters: [[{ key: "cache", value: "hit" }]],
      origin: GRANADA,
    });

    expect(result).toEqual(cached.result);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(vi.mocked(cacheSet)).not.toHaveBeenCalled();
  });
});

describe("searchOverpass — in-flight dedup", () => {
  it("shares one promise between concurrent identical calls", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonOk({
        elements: [
          {
            type: "node",
            lat: GRANADA.lat + 0.001,
            lon: GRANADA.lon,
            tags: { name: "Once" },
          },
        ],
      }),
    );

    const args = {
      filters: [[{ key: "dedup", value: "test" }]],
      origin: GRANADA,
    };
    const p1 = searchOverpass(args);
    const p2 = searchOverpass(args);
    expect(p1).toBe(p2);

    const [r1, r2] = await Promise.all([p1, p2]);
    expect(r1).toEqual(r2);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(vi.mocked(cacheGet)).toHaveBeenCalledTimes(1);
  });
});
