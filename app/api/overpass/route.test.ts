import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from "vitest";

import { GET } from "./route";

const VALID_QL =
  '[out:json][timeout:25];node["amenity"="cafe"](around:1000,48.8566,2.3522);out center;';

function requestFor(data: string | null): Request {
  const url = new URL("http://localhost/api/overpass");
  if (data !== null) url.searchParams.set("data", data);
  return new Request(url);
}

function upstreamOk(body: string) {
  return { ok: true, status: 200, text: async () => body };
}

let fetchMock: Mock;

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("GET /api/overpass — forwarding", () => {
  it("forwards a valid query to Overpass with a real User-Agent and POST body", async () => {
    fetchMock.mockResolvedValueOnce(upstreamOk('{"elements":[]}'));

    const res = await GET(requestFor(VALID_QL));

    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("application/json");
    expect(await res.text()).toBe('{"elements":[]}');

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [endpoint, init] = fetchMock.mock.calls[0] as [
      string,
      { method: string; headers: Record<string, string>; body: string },
    ];
    expect(endpoint).toContain("/api/interpreter");
    expect(init.method).toBe("POST");
    expect(init.headers["User-Agent"]).toMatch(/^jacks-compass\//);
    expect(init.body).toBe("data=" + encodeURIComponent(VALID_QL));
  });

  it("sets a shared CDN cache header on success", async () => {
    fetchMock.mockResolvedValueOnce(upstreamOk('{"elements":[]}'));

    const res = await GET(requestFor(VALID_QL));

    expect(res.headers.get("cache-control")).toContain("s-maxage=600");
    expect(res.headers.get("cache-control")).toContain("stale-while-revalidate");
  });
});

describe("GET /api/overpass — input validation", () => {
  it("rejects a missing data parameter without calling Overpass", async () => {
    const res = await GET(requestFor(null));
    expect(res.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects a query that is not an Overpass [out:json] request", async () => {
    const res = await GET(requestFor("[out:csv];out;"));
    expect(res.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects an oversized query", async () => {
    const huge = "[out:json];" + "a".repeat(5000);
    const res = await GET(requestFor(huge));
    expect(res.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("does not cache validation failures", async () => {
    const res = await GET(requestFor(null));
    expect(res.headers.get("cache-control")).toBe("no-store");
  });
});

describe("GET /api/overpass — upstream failure and retry", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("retries a transient upstream failure and succeeds on the second attempt", async () => {
    fetchMock
      .mockResolvedValueOnce({ ok: false, status: 502, text: async () => "" })
      .mockResolvedValueOnce(upstreamOk('{"elements":[]}'));

    const res = await GET(requestFor(VALID_QL));

    expect(res.status).toBe(200);
    expect(await res.text()).toBe('{"elements":[]}');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("maps an Overpass non-2xx on every attempt to 502 and does not cache it", async () => {
    fetchMock
      .mockResolvedValueOnce({ ok: false, status: 504, text: async () => "" })
      .mockResolvedValueOnce({ ok: false, status: 504, text: async () => "" });

    const res = await GET(requestFor(VALID_QL));

    expect(res.status).toBe(502);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("maps an upstream network error on every attempt to 502", async () => {
    fetchMock
      .mockRejectedValueOnce(new TypeError("network down"))
      .mockRejectedValueOnce(new TypeError("network down"));

    const res = await GET(requestFor(VALID_QL));

    expect(res.status).toBe(502);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("relays an upstream 429 as 429 rather than folding it into 502", async () => {
    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 429,
      headers: new Headers(),
      text: async () => "",
    });

    const res = await GET(requestFor(VALID_QL));

    expect(res.status).toBe(429);
    expect(res.headers.get("cache-control")).toBe("no-store");
  });

  it("does not retry a rate limit — a second attempt only burns the next slot", async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 429,
      headers: new Headers(),
      text: async () => "",
    });

    await GET(requestFor(VALID_QL));

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("passes Overpass's Retry-After through so the client need not guess", async () => {
    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 429,
      headers: new Headers({ "Retry-After": "30" }),
      text: async () => "",
    });

    const res = await GET(requestFor(VALID_QL));

    expect(res.headers.get("retry-after")).toBe("30");
  });

  it("short-circuits on 429 even when a later attempt would have succeeded", async () => {
    fetchMock
      .mockResolvedValueOnce({
        ok: false,
        status: 429,
        headers: new Headers(),
        text: async () => "",
      })
      .mockResolvedValueOnce(upstreamOk('{"elements":[]}'));

    const res = await GET(requestFor(VALID_QL));

    expect(res.status).toBe(429);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("does not retry once the client has aborted", async () => {
    const controller = new AbortController();
    const url = new URL("http://localhost/api/overpass");
    url.searchParams.set("data", VALID_QL);
    const request = new Request(url, { signal: controller.signal });

    fetchMock.mockImplementationOnce(async () => {
      controller.abort();
      throw new DOMException("aborted", "AbortError");
    });

    const res = await GET(request);

    expect(res.status).toBe(502);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
