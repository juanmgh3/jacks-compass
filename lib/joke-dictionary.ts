import { type CategoryId } from "./categories";
import { type Locale } from "./i18n";
import { normalizeTerm } from "./normalize-term";

export type WishTranslation =
  | { status: "recognized"; conceptId: string; categoryIds: CategoryId[] }
  | { status: "unrecognized" };

// Synonyms are partitioned by language. Classification flattens both lists (a
// wish in either language resolves the same concept); only the suggestion list
// reads a single locale, so a Spanish explorer never sees English wishes.
type LocalizedSynonyms = { en: string[]; es: string[] };

type StaticConcept = {
  id: string;
  kind: "static";
  synonyms: LocalizedSynonyms;
  categoryIds: CategoryId[];
};

type TimedConcept = {
  id: string;
  kind: "timed";
  synonyms: LocalizedSynonyms;
  resolve: (now: Date) => CategoryId[];
};

type Concept = StaticConcept | TimedConcept;

const PUERTO_BANDS: { from: number; to: number; categoryIds: CategoryId[] }[] = [
  { from: 0, to: 6, categoryIds: ["hotel", "convenience"] },
  { from: 6, to: 12, categoryIds: ["cafe"] },
  { from: 12, to: 20, categoryIds: ["park", "square"] },
  { from: 20, to: 24, categoryIds: ["bar"] },
];

function resolvePuertoCategories(now: Date): CategoryId[] {
  const hour = now.getHours();
  const band = PUERTO_BANDS.find((b) => hour >= b.from && hour < b.to);
  if (!band) {
    throw new Error(`No puerto band covers hour ${hour}`);
  }
  return band.categoryIds;
}

const CONCEPTS: readonly Concept[] = [
  {
    id: "amor",
    kind: "static",
    synonyms: {
      en: ["love", "romance"],
      es: ["amor", "cariño", "pareja", "romance"],
    },
    categoryIds: ["bar", "wine", "liquor"],
  },
  {
    id: "venganza",
    kind: "static",
    synonyms: { en: ["revenge"], es: ["venganza", "rencor"] },
    categoryIds: ["hardware"],
  },
  {
    id: "felicidad",
    kind: "static",
    synonyms: {
      en: ["happiness", "joy"],
      es: ["felicidad", "alegría"],
    },
    categoryIds: ["ice_cream", "bar"],
  },
  {
    id: "respuestas",
    kind: "static",
    synonyms: {
      en: ["answers", "truth"],
      es: ["respuestas", "verdad", "sentido"],
    },
    categoryIds: ["bookshop", "church"],
  },
  {
    id: "puerto",
    kind: "timed",
    synonyms: {
      en: ["home", "homeport", "harbor", "back home"],
      es: ["puerto", "casa", "hogar", "volver", "volver a casa"],
    },
    resolve: resolvePuertoCategories,
  },
];

type Indexes = {
  wordIndex: Map<string, string>;
  phraseIndex: { phrase: string; conceptId: string }[];
};

function buildIndexes(concepts: readonly Concept[]): Indexes {
  const wordIndex = new Map<string, string>();
  const phraseIndex: { phrase: string; conceptId: string }[] = [];
  const seenPhrases = new Map<string, string>();

  for (const concept of concepts) {
    for (const raw of [...concept.synonyms.en, ...concept.synonyms.es]) {
      const normalized = normalizeTerm(raw);
      if (!normalized) {
        throw new Error(
          `Joke dictionary error: empty synonym in concept "${concept.id}"`,
        );
      }
      const isPhrase = normalized.includes(" ");

      if (isPhrase) {
        const existing = seenPhrases.get(normalized);
        if (existing && existing !== concept.id) {
          throw new Error(
            `Joke dictionary collision: phrase "${normalized}" claimed by concepts "${existing}" and "${concept.id}"`,
          );
        }
        const existingWord = wordIndex.get(normalized);
        if (existingWord && existingWord !== concept.id) {
          throw new Error(
            `Joke dictionary collision: "${normalized}" claimed by concepts "${existingWord}" (word) and "${concept.id}" (phrase)`,
          );
        }
        seenPhrases.set(normalized, concept.id);
        phraseIndex.push({ phrase: normalized, conceptId: concept.id });
      } else {
        const existing = wordIndex.get(normalized);
        if (existing && existing !== concept.id) {
          throw new Error(
            `Joke dictionary collision: word "${normalized}" claimed by concepts "${existing}" and "${concept.id}"`,
          );
        }
        const existingPhrase = seenPhrases.get(normalized);
        if (existingPhrase && existingPhrase !== concept.id) {
          throw new Error(
            `Joke dictionary collision: "${normalized}" claimed by concepts "${existingPhrase}" (phrase) and "${concept.id}" (word)`,
          );
        }
        wordIndex.set(normalized, concept.id);
      }
    }
  }

  return { wordIndex, phraseIndex };
}

const { wordIndex: WORD_INDEX, phraseIndex: PHRASE_INDEX } =
  buildIndexes(CONCEPTS);

const CONCEPT_BY_ID = new Map(CONCEPTS.map((c) => [c.id, c]));

function categoriesForConcept(concept: Concept, now: Date): CategoryId[] {
  return concept.kind === "static" ? concept.categoryIds : concept.resolve(now);
}

function containsPhrase(normalizedInput: string, phrase: string): boolean {
  return ` ${normalizedInput} `.includes(` ${phrase} `);
}

export function translateWish(
  input: string,
  now: Date = new Date(),
): WishTranslation {
  const normalized = normalizeTerm(input);
  if (!normalized) {
    return { status: "unrecognized" };
  }

  for (const { phrase, conceptId } of PHRASE_INDEX) {
    if (containsPhrase(normalized, phrase)) {
      const concept = CONCEPT_BY_ID.get(conceptId);
      if (!concept) continue;
      return {
        status: "recognized",
        conceptId,
        categoryIds: categoriesForConcept(concept, now),
      };
    }
  }

  const tokens = normalized.split(" ");
  for (const token of tokens) {
    const conceptId = WORD_INDEX.get(token);
    if (!conceptId) continue;
    const concept = CONCEPT_BY_ID.get(conceptId);
    if (!concept) continue;
    return {
      status: "recognized",
      conceptId,
      categoryIds: categoriesForConcept(concept, now),
    };
  }

  return { status: "unrecognized" };
}

// Display-form synonyms (accents preserved) for the active locale's autocomplete
// suggestion list. The classifier re-normalizes on submit, so these round-trip
// cleanly.
export function jokeSynonyms(locale: Locale): string[] {
  return CONCEPTS.flatMap((concept) => concept.synonyms[locale]);
}
