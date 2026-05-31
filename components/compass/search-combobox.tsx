"use client";

import { Search } from "lucide-react";
import {
  type ChangeEvent,
  type FormEvent,
  type KeyboardEvent,
  useId,
  useState,
} from "react";

import { SearchSuggestions } from "@/components/compass/search-suggestions";
import { BreathingLoader } from "@/components/loaders/breathing-loader";
import { type Locale } from "@/lib/i18n";
import { matchSuggestions, type Suggestion } from "@/lib/suggestions";

const LISTBOX_ID_SUFFIX = "-listbox";
const OPTION_ID_SUFFIX = "-option-";
const NO_ACTIVE_OPTION = -1;

type SearchComboboxProps = {
  value: string;
  onChange: (value: string) => void;
  onSubmit: (value: string) => void;
  placeholder: string;
  listboxLabel: string;
  locale: Locale;
  busy: boolean;
};

export function SearchCombobox({
  value,
  onChange,
  onSubmit,
  placeholder,
  listboxLabel,
  locale,
  busy,
}: SearchComboboxProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(NO_ACTIVE_OPTION);

  const baseId = useId();
  const listboxId = `${baseId}${LISTBOX_ID_SUFFIX}`;
  const optionId = (index: number) => `${baseId}${OPTION_ID_SUFFIX}${index}`;

  const suggestions = matchSuggestions(value, locale);
  const showList = isOpen && suggestions.length > 0;
  const hasActiveOption =
    activeIndex >= 0 && activeIndex < suggestions.length;

  const closeList = () => {
    setIsOpen(false);
    setActiveIndex(NO_ACTIVE_OPTION);
  };

  const selectSuggestion = (suggestion: Suggestion) => {
    onChange(suggestion.term);
    onSubmit(suggestion.term);
    closeList();
  };

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    onChange(event.target.value);
    setActiveIndex(NO_ACTIVE_OPTION);
    setIsOpen(true);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSubmit(value);
    closeList();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      if (suggestions.length === 0) return;
      event.preventDefault();
      setIsOpen(true);
      setActiveIndex((current) =>
        current + 1 >= suggestions.length ? 0 : current + 1,
      );
      return;
    }
    if (event.key === "ArrowUp") {
      if (suggestions.length === 0) return;
      event.preventDefault();
      setIsOpen(true);
      setActiveIndex((current) =>
        current <= 0 ? suggestions.length - 1 : current - 1,
      );
      return;
    }
    if (event.key === "Enter" && showList && hasActiveOption) {
      // A highlighted option wins; otherwise Enter falls through to the form's
      // native submit, so an off-list term still reaches the unrecognized flow.
      event.preventDefault();
      selectSuggestion(suggestions[activeIndex]);
      return;
    }
    if (event.key === "Escape" && showList) {
      event.preventDefault();
      closeList();
      return;
    }
    if (event.key === "Tab") {
      closeList();
    }
  };

  return (
    <form onSubmit={handleSubmit} className="jc-search">
      <span className="jc-search-icon">
        {busy ? (
          <BreathingLoader size={20} revMs={4000} />
        ) : (
          <Search size={17} strokeWidth={1.6} aria-hidden />
        )}
      </span>
      <input
        type="search"
        role="combobox"
        aria-expanded={showList}
        aria-controls={showList ? listboxId : undefined}
        aria-autocomplete="list"
        aria-activedescendant={hasActiveOption ? optionId(activeIndex) : undefined}
        aria-label={placeholder}
        value={value}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        onBlur={closeList}
        placeholder={placeholder}
        className="jc-field"
      />

      {showList ? (
        <SearchSuggestions
          suggestions={suggestions}
          activeIndex={activeIndex}
          listboxId={listboxId}
          optionId={optionId}
          listboxLabel={listboxLabel}
          onSelect={selectSuggestion}
        />
      ) : null}
    </form>
  );
}
