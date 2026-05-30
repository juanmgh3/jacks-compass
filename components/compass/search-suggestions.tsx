"use client";

import { type Suggestion } from "@/lib/suggestions";

type SearchSuggestionsProps = {
  suggestions: Suggestion[];
  activeIndex: number;
  listboxId: string;
  optionId: (index: number) => string;
  listboxLabel: string;
  onSelect: (suggestion: Suggestion) => void;
};

export function SearchSuggestions({
  suggestions,
  activeIndex,
  listboxId,
  optionId,
  listboxLabel,
  onSelect,
}: SearchSuggestionsProps) {
  return (
    <ul
      role="listbox"
      id={listboxId}
      aria-label={listboxLabel}
      className="absolute z-10 mt-1 w-full overflow-hidden rounded-r-3 border border-line bg-bg-elevated shadow-2"
    >
      {suggestions.map((suggestion, index) => {
        const isActive = index === activeIndex;
        return (
          <li
            key={suggestion.normalized}
            id={optionId(index)}
            role="option"
            aria-selected={isActive}
            // preventDefault keeps focus on the input so the input's blur does
            // not close the list before the click selects the option.
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => onSelect(suggestion)}
            className={`cursor-pointer px-4 py-2 text-center text-sm ${
              isActive ? "bg-brass-soft text-ink" : "text-ink-secondary"
            }`}
          >
            {suggestion.term}
          </li>
        );
      })}
    </ul>
  );
}
