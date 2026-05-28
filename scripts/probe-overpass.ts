import { translateWish } from "@/lib/joke-dictionary";
import { searchOverpass } from "@/lib/overpass";

const DEFAULT_GRANADA = { lat: 37.1773, lon: -3.5986 };
const PRIMARY_TAG_KEYS = ["amenity", "shop", "tourism", "leisure", "place"];

function pickPrimaryTag(tags: Record<string, string>): string {
  for (const key of PRIMARY_TAG_KEYS) {
    const value = tags[key];
    if (value) return `${key}=${value}`;
  }
  return "—";
}

function print(label: string, value: unknown): void {
  console.log(`${label}: ${JSON.stringify(value, null, 2)}`);
}

async function main(): Promise<void> {
  const [concept, latArg, lonArg] = process.argv.slice(2);
  if (!concept) {
    console.error(
      "usage: tsx scripts/probe-overpass.ts <concept> [lat] [lon]",
    );
    process.exit(1);
  }

  const origin = {
    lat: latArg ? Number(latArg) : DEFAULT_GRANADA.lat,
    lon: lonArg ? Number(lonArg) : DEFAULT_GRANADA.lon,
  };
  if (!Number.isFinite(origin.lat) || !Number.isFinite(origin.lon)) {
    console.error("lat/lon must be finite numbers");
    process.exit(1);
  }

  const wish = translateWish(concept, new Date());
  print("wish", { input: concept, translation: wish });

  if (wish.status !== "recognized") return;

  print("origin", origin);

  const result = await searchOverpass({ tags: wish.tags, origin });

  if (result.status !== "ok") {
    print("result", { status: result.status });
    return;
  }

  print("result", {
    status: result.status,
    searchRadiusMeters: result.searchRadiusMeters,
    candidates: result.candidates.map((c) => ({
      name: c.name ?? "(no name)",
      distanceMeters: Math.round(c.distanceMeters),
      primaryTag: pickPrimaryTag(c.osmTags),
      lat: c.lat,
      lon: c.lon,
    })),
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
