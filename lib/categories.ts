// A single OSM key=value predicate.
export type OSMTag = { key: string; value: string };

// One Overpass element clause: every predicate must co-occur on the same
// element (logical AND). Most real-world categories use a single predicate;
// `church` needs two (place_of_worship AND religion=christian) so it never
// resolves to a mosque or synagogue.
export type TagFilter = readonly OSMTag[];

export type CategoryId =
  | "bar"
  | "cafe"
  | "restaurant"
  | "supermarket"
  | "pharmacy"
  | "fuel"
  | "atm"
  | "hospital"
  | "park"
  | "hotel"
  | "bakery"
  | "bookshop"
  | "library"
  | "gym"
  | "church"
  | "liquor"
  | "ice_cream"
  | "hardware"
  | "wine"
  | "convenience"
  | "square";

// The single source of truth: every tag the app ever queries is defined here
// once. A category maps to a LIST of filters (logical OR) because OSM uses
// competing tags for the same real-world thing — matching only one would yield
// false-empty results. Tag values verified against the OSM wiki (2026).
export const CATEGORY_FILTERS: Record<CategoryId, readonly TagFilter[]> = {
  bar: [[{ key: "amenity", value: "bar" }], [{ key: "amenity", value: "pub" }]],
  cafe: [[{ key: "amenity", value: "cafe" }]],
  restaurant: [[{ key: "amenity", value: "restaurant" }]],
  supermarket: [[{ key: "shop", value: "supermarket" }]],
  pharmacy: [[{ key: "amenity", value: "pharmacy" }]],
  fuel: [[{ key: "amenity", value: "fuel" }]],
  atm: [[{ key: "amenity", value: "atm" }], [{ key: "amenity", value: "bank" }]],
  hospital: [[{ key: "amenity", value: "hospital" }]],
  park: [[{ key: "leisure", value: "park" }]],
  hotel: [[{ key: "tourism", value: "hotel" }]],
  bakery: [[{ key: "shop", value: "bakery" }]],
  bookshop: [[{ key: "shop", value: "books" }]],
  library: [[{ key: "amenity", value: "library" }]],
  gym: [[{ key: "leisure", value: "fitness_centre" }]],
  church: [
    [
      { key: "amenity", value: "place_of_worship" },
      { key: "religion", value: "christian" },
    ],
  ],
  liquor: [[{ key: "shop", value: "alcohol" }]],
  ice_cream: [
    [{ key: "amenity", value: "ice_cream" }],
    [{ key: "shop", value: "ice_cream" }],
  ],
  hardware: [
    [{ key: "shop", value: "hardware" }],
    [{ key: "shop", value: "doityourself" }],
  ],
  wine: [[{ key: "shop", value: "wine" }]],
  convenience: [[{ key: "shop", value: "convenience" }]],
  square: [[{ key: "place", value: "square" }]],
};

function canonicalFilter(filter: TagFilter): string {
  return filter
    .map((tag) => `${tag.key}=${tag.value}`)
    .sort()
    .join("+");
}

// Unions the filters of every given category into one OR-list, preserving order
// and dropping duplicates so two categories sharing a filter don't double-query.
export function tagsForCategories(ids: readonly CategoryId[]): TagFilter[] {
  const seen = new Set<string>();
  const filters: TagFilter[] = [];
  for (const id of ids) {
    for (const filter of CATEGORY_FILTERS[id]) {
      const canonical = canonicalFilter(filter);
      if (seen.has(canonical)) continue;
      seen.add(canonical);
      filters.push(filter);
    }
  }
  return filters;
}
