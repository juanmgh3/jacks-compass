import { classifyWish } from "./wish-classification";

export type IdleSuggestion = { en: string; es: string };

// Curated wishes shown as tappable chips in the idle state, one term per locale.
// Every chip MUST be a wish the engine already recognizes (a joke-dictionary
// synonym or a literal keyword) so tapping it always resolves to a search — never
// invent terms here. The assertion below enforces that, fail-fast on import, in
// the same style as the dictionaries' collision checks.
export const IDLE_SUGGESTIONS: readonly IdleSuggestion[] = [
  { en: "love", es: "amor" },
  { en: "revenge", es: "venganza" },
  { en: "happiness", es: "felicidad" },
  { en: "answers", es: "respuestas" },
  { en: "home", es: "casa" },
];

function assertIdleSuggestionsAreRecognized(
  suggestions: readonly IdleSuggestion[],
): void {
  for (const { en, es } of suggestions) {
    for (const term of [en, es]) {
      if (classifyWish(term).kind === "unrecognized") {
        throw new Error(
          `Idle suggestion "${term}" is not a recognized wish (must be a joke synonym or literal keyword)`,
        );
      }
    }
  }
}

assertIdleSuggestionsAreRecognized(IDLE_SUGGESTIONS);
