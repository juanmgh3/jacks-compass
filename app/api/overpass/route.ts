// Same-origin proxy for the Overpass API. The browser cannot call Overpass
// directly: it strips the required User-Agent (a forbidden request header) and
// Overpass's error responses carry no CORS headers, so every cross-origin read is
// blocked. This handler runs server-side, where the User-Agent is settable and there
// is no CORS, then returns the response to the same-origin client.
//
// It is a GET so Vercel's CDN can cache identical queries (POST responses are never
// cached): same area + category → one shared edge hit across users, which cuts calls
// from our single shared egress IP against Overpass's tight per-IP rate limit.

export const runtime = "nodejs";

const OVERPASS_ENDPOINT =
  process.env.OVERPASS_URL ?? "https://overpass-api.de/api/interpreter";
// Overpass etiquette asks for an identifying User-Agent with a contact URL.
const OVERPASS_USER_AGENT =
  "jacks-compass/0.1.0 (+https://jacks-compass.vercel.app)";
const UPSTREAM_TIMEOUT_MS = 30_000;
// Generous ceiling for our category queries (a few hundred bytes is typical). Caps
// what this public endpoint will relay to Overpass.
const MAX_QUERY_LENGTH = 4_000;
const REQUIRED_QUERY_PREFIX = "[out:json]";
// Serve fresh for 10 minutes, then serve stale for up to a day while revalidating in
// the background. POIs change rarely, so this trades negligible staleness for a large
// drop in upstream calls.
const CACHE_CONTROL = "public, s-maxage=600, stale-while-revalidate=86400";

function errorResponse(message: string, status: number): Response {
  return Response.json(
    { error: message },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

export async function GET(request: Request): Promise<Response> {
  const query = new URL(request.url).searchParams.get("data");

  if (!query) {
    return errorResponse("Missing 'data' query parameter.", 400);
  }
  if (query.length > MAX_QUERY_LENGTH) {
    return errorResponse("Query exceeds the maximum allowed length.", 400);
  }
  if (!query.startsWith(REQUIRED_QUERY_PREFIX)) {
    return errorResponse("Query must be an Overpass [out:json] request.", 400);
  }

  const timeoutController = new AbortController();
  const timer = setTimeout(() => timeoutController.abort(), UPSTREAM_TIMEOUT_MS);
  const onClientAbort = () => timeoutController.abort();
  request.signal.addEventListener("abort", onClientAbort);

  try {
    const upstream = await fetch(OVERPASS_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        "User-Agent": OVERPASS_USER_AGENT,
        Accept: "application/json",
      },
      body: "data=" + encodeURIComponent(query),
      signal: timeoutController.signal,
    });

    if (!upstream.ok) {
      return errorResponse(`Overpass responded ${upstream.status}.`, 502);
    }

    const payload = await upstream.text();
    return new Response(payload, {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": CACHE_CONTROL,
      },
    });
  } catch (error) {
    const reason = error instanceof Error ? error.message : "unknown error";
    return errorResponse(`Overpass request failed: ${reason}.`, 502);
  } finally {
    clearTimeout(timer);
    request.signal.removeEventListener("abort", onClientAbort);
  }
}
