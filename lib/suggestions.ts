import { jokeSynonyms } from "./joke-dictionary";
import { type Locale } from "./i18n";
import { normalizeTerm } from "./normalize-term";
import { literalKeywords } from "./wish-classification";

export const SUGGESTION_MIN_QUERY_LENGTH = 3;
export const SUGGESTION_MAX_RESULTS = 6;

export type Suggestion = {
  term: string;
  normalized: string;
};

// Literal keywords first, then joke synonyms, deduped by normalized form so a
// term that ever lives in both sources is suggested once (literal wins). Built
// once per locale at module load; matchSuggestions only filters the active
// locale's list, so an explorer only ever sees wishes in their own language.
function buildSuggestions(locale: Locale): Suggestion[] {
  const byNormalized = new Map<string, Suggestion>();
  for (const term of [...literalKeywords(locale), ...jokeSynonyms(locale)]) {
    const normalized = normalizeTerm(term);
    if (!byNormalized.has(normalized)) {
      byNormalized.set(normalized, { term, normalized });
    }
  }
  return [...byNormalized.values()];
}

const SUGGESTIONS_BY_LOCALE: Record<Locale, readonly Suggestion[]> = {
  en: buildSuggestions("en"),
  es: buildSuggestions("es"),
};

export function matchSuggestions(
  query: string,
  locale: Locale,
  limit: number = SUGGESTION_MAX_RESULTS,
): Suggestion[] {
  const normalizedQuery = normalizeTerm(query);
  if (normalizedQuery.length < SUGGESTION_MIN_QUERY_LENGTH) {
    return [];
  }

  const matches: Suggestion[] = [];
  for (const suggestion of SUGGESTIONS_BY_LOCALE[locale]) {
    if (suggestion.normalized.startsWith(normalizedQuery)) {
      matches.push(suggestion);
      if (matches.length === limit) {
        break;
      }
    }
  }
  return matches;
}
