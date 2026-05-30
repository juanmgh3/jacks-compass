import {
  tagsForCategories,
  type CategoryId,
  type TagFilter,
} from "./categories";
import { translateWish } from "./joke-dictionary";
import { normalizeTerm } from "./normalize-term";

export type Classification =
  | { kind: "joke"; conceptId: string; categoryIds: CategoryId[]; filters: TagFilter[] }
  | { kind: "literal"; categoryId: CategoryId; filters: TagFilter[] }
  | { kind: "unrecognized" };

// The 15 user-approved literal categories, each reachable by its bilingual
// keywords. Keys are already normalized (lowercase, no diacritics) so lookup is
// an exact match on the normalized term — multi-word input and fuzzy matching
// deliberately fall through to unrecognized. Joke-only categories (liquor,
// ice_cream, hardware, wine, convenience, square) are intentionally absent: they
// are reachable only through the joke dictionary.
export const LITERAL_KEYWORDS: Record<string, CategoryId> = {
  bar: "bar",
  cafe: "cafe",
  coffee: "cafe",
  restaurant: "restaurant",
  restaurante: "restaurant",
  supermarket: "supermarket",
  supermercado: "supermarket",
  pharmacy: "pharmacy",
  farmacia: "pharmacy",
  fuel: "fuel",
  gas: "fuel",
  gasolina: "fuel",
  gasolinera: "fuel",
  petrol: "fuel",
  atm: "atm",
  cajero: "atm",
  bank: "atm",
  banco: "atm",
  hospital: "hospital",
  park: "park",
  parque: "park",
  hotel: "hotel",
  bakery: "bakery",
  panaderia: "bakery",
  bookshop: "bookshop",
  bookstore: "bookshop",
  libreria: "bookshop",
  library: "library",
  biblioteca: "library",
  gym: "gym",
  gimnasio: "gym",
  church: "church",
  iglesia: "church",
};

// Fails fast at module load if a keyword were ever wired to two categories, the
// same invariant the joke dictionary enforces for its synonyms.
function assertNoKeywordCollisions(map: Record<string, CategoryId>): void {
  const seen = new Map<string, CategoryId>();
  for (const [keyword, categoryId] of Object.entries(map)) {
    const normalized = normalizeTerm(keyword);
    const existing = seen.get(normalized);
    if (existing && existing !== categoryId) {
      throw new Error(
        `Literal keyword collision: "${normalized}" claimed by categories "${existing}" and "${categoryId}"`,
      );
    }
    seen.set(normalized, categoryId);
  }
}

assertNoKeywordCollisions(LITERAL_KEYWORDS);

export function classifyWish(
  input: string,
  now: Date = new Date(),
): Classification {
  const joke = translateWish(input, now);
  if (joke.status === "recognized") {
    return {
      kind: "joke",
      conceptId: joke.conceptId,
      categoryIds: joke.categoryIds,
      filters: tagsForCategories(joke.categoryIds),
    };
  }

  const categoryId = LITERAL_KEYWORDS[normalizeTerm(input)];
  if (categoryId) {
    return {
      kind: "literal",
      categoryId,
      filters: tagsForCategories([categoryId]),
    };
  }

  return { kind: "unrecognized" };
}
