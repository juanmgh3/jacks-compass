import { jokeSynonyms } from "./joke-dictionary";
import { normalizeTerm } from "./normalize-term";
import { LITERAL_KEYWORDS } from "./wish-classification";

export const SUGGESTION_MIN_QUERY_LENGTH = 3;
export const SUGGESTION_MAX_RESULTS = 6;

export type Suggestion = {
  term: string;
  normalized: string;
};

// Literal keywords first, then joke synonyms, deduped by normalized form so a
// term that ever lives in both sources is suggested once (literal wins). Built
// once at module load; matchSuggestions only filters this list.
function buildSuggestions(): Suggestion[] {
  const byNormalized = new Map<string, Suggestion>();
  for (const term of [...Object.keys(LITERAL_KEYWORDS), ...jokeSynonyms()]) {
    const normalized = normalizeTerm(term);
    if (!byNormalized.has(normalized)) {
      byNormalized.set(normalized, { term, normalized });
    }
  }
  return [...byNormalized.values()];
}

const ALL_SUGGESTIONS: readonly Suggestion[] = buildSuggestions();

export function matchSuggestions(
  query: string,
  limit: number = SUGGESTION_MAX_RESULTS,
): Suggestion[] {
  const normalizedQuery = normalizeTerm(query);
  if (normalizedQuery.length < SUGGESTION_MIN_QUERY_LENGTH) {
    return [];
  }

  const matches: Suggestion[] = [];
  for (const suggestion of ALL_SUGGESTIONS) {
    if (suggestion.normalized.startsWith(normalizedQuery)) {
      matches.push(suggestion);
      if (matches.length === limit) {
        break;
      }
    }
  }
  return matches;
}
