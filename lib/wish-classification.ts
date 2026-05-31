import {
  tagsForCategories,
  type CategoryId,
  type TagFilter,
} from "./categories";
import { type Locale } from "./i18n";
import { translateWish } from "./joke-dictionary";
import { normalizeTerm } from "./normalize-term";

export type Classification =
  | { kind: "joke"; conceptId: string; categoryIds: CategoryId[]; filters: TagFilter[] }
  | { kind: "literal"; categoryId: CategoryId; filters: TagFilter[] }
  | { kind: "unrecognized" };

// The 15 user-approved literal categories, each reachable by its keywords. One
// row per keyword, tagged with the language whose suggestion list it belongs to;
// cognates spelled identically in both languages (bar, hotel, hospital) appear
// once per locale so each list is self-contained. Terms are stored normalized
// (lowercase, no diacritics) so the classifier lookup is an exact match — joke-
// only categories (liquor, ice_cream, hardware, wine, convenience, square) are
// intentionally absent, reachable only through the joke dictionary.
type LiteralKeyword = { term: string; locale: Locale; categoryId: CategoryId };

const LITERAL_KEYWORD_ENTRIES: readonly LiteralKeyword[] = [
  { term: "bar", locale: "en", categoryId: "bar" },
  { term: "bar", locale: "es", categoryId: "bar" },
  { term: "coffee", locale: "en", categoryId: "cafe" },
  { term: "cafe", locale: "es", categoryId: "cafe" },
  { term: "restaurant", locale: "en", categoryId: "restaurant" },
  { term: "restaurante", locale: "es", categoryId: "restaurant" },
  { term: "supermarket", locale: "en", categoryId: "supermarket" },
  { term: "supermercado", locale: "es", categoryId: "supermarket" },
  { term: "pharmacy", locale: "en", categoryId: "pharmacy" },
  { term: "farmacia", locale: "es", categoryId: "pharmacy" },
  { term: "fuel", locale: "en", categoryId: "fuel" },
  { term: "gas", locale: "en", categoryId: "fuel" },
  { term: "petrol", locale: "en", categoryId: "fuel" },
  { term: "gasolina", locale: "es", categoryId: "fuel" },
  { term: "gasolinera", locale: "es", categoryId: "fuel" },
  { term: "atm", locale: "en", categoryId: "atm" },
  { term: "bank", locale: "en", categoryId: "atm" },
  { term: "cajero", locale: "es", categoryId: "atm" },
  { term: "banco", locale: "es", categoryId: "atm" },
  { term: "hospital", locale: "en", categoryId: "hospital" },
  { term: "hospital", locale: "es", categoryId: "hospital" },
  { term: "park", locale: "en", categoryId: "park" },
  { term: "parque", locale: "es", categoryId: "park" },
  { term: "hotel", locale: "en", categoryId: "hotel" },
  { term: "hotel", locale: "es", categoryId: "hotel" },
  { term: "bakery", locale: "en", categoryId: "bakery" },
  { term: "panaderia", locale: "es", categoryId: "bakery" },
  { term: "bookshop", locale: "en", categoryId: "bookshop" },
  { term: "bookstore", locale: "en", categoryId: "bookshop" },
  { term: "libreria", locale: "es", categoryId: "bookshop" },
  { term: "library", locale: "en", categoryId: "library" },
  { term: "biblioteca", locale: "es", categoryId: "library" },
  { term: "gym", locale: "en", categoryId: "gym" },
  { term: "gimnasio", locale: "es", categoryId: "gym" },
  { term: "church", locale: "en", categoryId: "church" },
  { term: "iglesia", locale: "es", categoryId: "church" },
];

// Fails fast at module load if a keyword were ever wired to two categories, the
// same invariant the joke dictionary enforces for its synonyms. A term repeated
// across locales for the SAME category (the cognates) is allowed.
function assertNoKeywordCollisions(entries: readonly LiteralKeyword[]): void {
  const seen = new Map<string, CategoryId>();
  for (const { term, categoryId } of entries) {
    const normalized = normalizeTerm(term);
    const existing = seen.get(normalized);
    if (existing && existing !== categoryId) {
      throw new Error(
        `Literal keyword collision: "${normalized}" claimed by categories "${existing}" and "${categoryId}"`,
      );
    }
    seen.set(normalized, categoryId);
  }
}

assertNoKeywordCollisions(LITERAL_KEYWORD_ENTRIES);

// Flat normalized-keyword → category map for classification (reads every locale).
export const LITERAL_KEYWORDS: Record<string, CategoryId> = Object.fromEntries(
  LITERAL_KEYWORD_ENTRIES.map(({ term, categoryId }) => [
    normalizeTerm(term),
    categoryId,
  ]),
);

// Display-form literal keywords for the active locale's suggestion list.
export function literalKeywords(locale: Locale): string[] {
  return LITERAL_KEYWORD_ENTRIES.filter((entry) => entry.locale === locale).map(
    (entry) => entry.term,
  );
}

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
