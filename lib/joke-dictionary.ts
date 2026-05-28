export type OSMTag = { key: string; value: string };

export type WishTranslation =
  | { status: "recognized"; conceptId: string; tags: OSMTag[] }
  | { status: "unrecognized" };

type StaticConcept = {
  id: string;
  kind: "static";
  synonyms: string[];
  tags: OSMTag[];
};

type TimedConcept = {
  id: string;
  kind: "timed";
  synonyms: string[];
  resolve: (now: Date) => OSMTag[];
};

type Concept = StaticConcept | TimedConcept;

const PUERTO_BANDS: { from: number; to: number; tags: OSMTag[] }[] = [
  {
    from: 0,
    to: 6,
    tags: [
      { key: "tourism", value: "hotel" },
      { key: "shop", value: "convenience" },
    ],
  },
  {
    from: 6,
    to: 12,
    tags: [{ key: "amenity", value: "cafe" }],
  },
  {
    from: 12,
    to: 20,
    tags: [
      { key: "leisure", value: "park" },
      { key: "place", value: "square" },
    ],
  },
  {
    from: 20,
    to: 24,
    tags: [
      { key: "amenity", value: "bar" },
      { key: "amenity", value: "pub" },
    ],
  },
];

function resolvePuertoTags(now: Date): OSMTag[] {
  const hour = now.getHours();
  const band = PUERTO_BANDS.find((b) => hour >= b.from && hour < b.to);
  if (!band) {
    throw new Error(`No puerto band covers hour ${hour}`);
  }
  return band.tags;
}

const CONCEPTS: readonly Concept[] = [
  {
    id: "amor",
    kind: "static",
    synonyms: ["amor", "love", "cariño", "pareja", "romance"],
    tags: [
      { key: "amenity", value: "bar" },
      { key: "amenity", value: "pub" },
      { key: "shop", value: "wine" },
      { key: "shop", value: "alcohol" },
    ],
  },
  {
    id: "venganza",
    kind: "static",
    synonyms: ["venganza", "revenge", "rencor"],
    tags: [
      { key: "shop", value: "hardware" },
      { key: "shop", value: "doityourself" },
    ],
  },
  {
    id: "felicidad",
    kind: "static",
    synonyms: ["felicidad", "happiness", "alegría", "joy"],
    tags: [
      { key: "amenity", value: "ice_cream" },
      { key: "shop", value: "ice_cream" },
      { key: "amenity", value: "bar" },
    ],
  },
  {
    id: "respuestas",
    kind: "static",
    synonyms: ["respuestas", "answers", "verdad", "truth", "sentido"],
    tags: [
      { key: "shop", value: "books" },
      { key: "amenity", value: "place_of_worship" },
    ],
  },
  {
    id: "puerto",
    kind: "timed",
    synonyms: [
      "puerto",
      "casa",
      "hogar",
      "home",
      "homeport",
      "harbor",
      "volver",
      "volver a casa",
      "back home",
    ],
    resolve: resolvePuertoTags,
  },
];

function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .trim()
    .replace(/\s+/g, " ");
}

type Indexes = {
  wordIndex: Map<string, string>;
  phraseIndex: { phrase: string; conceptId: string }[];
};

function buildIndexes(concepts: readonly Concept[]): Indexes {
  const wordIndex = new Map<string, string>();
  const phraseIndex: { phrase: string; conceptId: string }[] = [];
  const seenPhrases = new Map<string, string>();

  for (const concept of concepts) {
    for (const raw of concept.synonyms) {
      const normalized = normalize(raw);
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

function tagsForConcept(concept: Concept, now: Date): OSMTag[] {
  return concept.kind === "static" ? concept.tags : concept.resolve(now);
}

function containsPhrase(normalizedInput: string, phrase: string): boolean {
  return ` ${normalizedInput} `.includes(` ${phrase} `);
}

export function translateWish(
  input: string,
  now: Date = new Date(),
): WishTranslation {
  const normalized = normalize(input);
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
        tags: tagsForConcept(concept, now),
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
      tags: tagsForConcept(concept, now),
    };
  }

  return { status: "unrecognized" };
}
