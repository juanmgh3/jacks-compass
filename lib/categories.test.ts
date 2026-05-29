import { describe, expect, it } from "vitest";

import { CATEGORY_FILTERS, tagsForCategories, type CategoryId } from "./categories";

describe("CATEGORY_FILTERS", () => {
  it("models church as a single conjunctive filter of place_of_worship + christian", () => {
    expect(CATEGORY_FILTERS.church).toEqual([
      [
        { key: "amenity", value: "place_of_worship" },
        { key: "religion", value: "christian" },
      ],
    ]);
  });

  it("models ice_cream as two competing single-predicate filters", () => {
    expect(CATEGORY_FILTERS.ice_cream).toEqual([
      [{ key: "amenity", value: "ice_cream" }],
      [{ key: "shop", value: "ice_cream" }],
    ]);
  });

  it("models bar as amenity=bar plus amenity=pub", () => {
    expect(CATEGORY_FILTERS.bar).toEqual([
      [{ key: "amenity", value: "bar" }],
      [{ key: "amenity", value: "pub" }],
    ]);
  });

  it("gives every category at least one filter", () => {
    for (const id of Object.keys(CATEGORY_FILTERS) as CategoryId[]) {
      expect(CATEGORY_FILTERS[id].length).toBeGreaterThan(0);
    }
  });
});

describe("tagsForCategories", () => {
  it("flattens multiple categories into the union of their filters in order", () => {
    expect(tagsForCategories(["bar", "wine", "liquor"])).toEqual([
      [{ key: "amenity", value: "bar" }],
      [{ key: "amenity", value: "pub" }],
      [{ key: "shop", value: "wine" }],
      [{ key: "shop", value: "alcohol" }],
    ]);
  });

  it("dedupes a filter that appears via two categories", () => {
    expect(tagsForCategories(["bar", "bar"])).toEqual([
      [{ key: "amenity", value: "bar" }],
      [{ key: "amenity", value: "pub" }],
    ]);
  });
});
