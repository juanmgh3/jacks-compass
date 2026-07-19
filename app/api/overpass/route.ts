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
// The public Overpass instance fails transiently under load (observed in prod:
// bursts of upstream errors that clear within minutes). One short-backoff retry
// absorbs those blips; a sustained outage still surfaces as 502. Per-attempt
// budget: 2 × 12s + backoff stays under the client's own 30s fetch timeout.
const UPSTREAM_ATTEMPTS = 2;
const RETRY_BACKOFF_MS = 400;
const ATTEMPT_TIMEOUT_MS = 12_000;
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

  let lastFailure = "no attempt made";

  for (let attempt = 1; attempt <= UPSTREAM_ATTEMPTS; attempt += 1) {
    if (request.signal.aborted) break;
    if (attempt > 1) {
      await new Promise((resolve) => setTimeout(resolve, RETRY_BACKOFF_MS));
      if (request.signal.aborted) break;
    }

    const attemptController = new AbortController();
    const timer = setTimeout(
      () => attemptController.abort(),
      ATTEMPT_TIMEOUT_MS,
    );
    const onClientAbort = () => attemptController.abort();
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
        signal: attemptController.signal,
      });

      if (upstream.ok) {
        const payload = await upstream.text();
        return new Response(payload, {
          status: 200,
          headers: {
            "Content-Type": "application/json",
            "Cache-Control": CACHE_CONTROL,
          },
        });
      }

      lastFailure = `Overpass responded ${upstream.status}`;
    } catch (error) {
      lastFailure =
        error instanceof Error
          ? `Overpass request failed: ${error.message}`
          : "Overpass request failed: unknown error";
    } finally {
      clearTimeout(timer);
      request.signal.removeEventListener("abort", onClientAbort);
    }

    // Operational log, deliberately kept: Vercel runtime logs are the only place
    // upstream failure detail is visible (the 502 body never reaches the logs).
    console.error(
      `overpass upstream attempt ${attempt}/${UPSTREAM_ATTEMPTS}: ${lastFailure}`,
    );
  }

  return errorResponse(`${lastFailure}.`, 502);
}
