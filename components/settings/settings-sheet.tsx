"use client";

import { X } from "lucide-react";

import type { Dictionary } from "@/app/[locale]/dictionaries";
import { FacetedGearMark } from "@/components/settings/faceted-gear-mark";
import { Segmented } from "@/components/settings/segmented";
import { LOCALES, type Locale } from "@/lib/i18n";
import { THEME_PREFERENCES, type ThemePreference } from "@/lib/theme";

export type SettingsCopy = Dictionary["settings"];

// Search mode is reserved (pirate joke-dictionary vs literal POI search); the
// control is present but disabled until the feature lands.
const SEARCH_PLACEHOLDER_VALUE = "pirate";

type SettingsSheetProps = {
  copy: SettingsCopy;
  themePreference: ThemePreference;
  onThemeChange: (preference: ThemePreference) => void;
  locale: Locale;
  onLanguageChange: (locale: Locale) => void;
  languagePending: boolean;
  onClose: () => void;
};

export function SettingsSheet({
  copy,
  themePreference,
  onThemeChange,
  locale,
  onLanguageChange,
  languagePending,
  onClose,
}: SettingsSheetProps) {
  const themeLabels: Record<ThemePreference, string> = {
    system: copy.system,
    light: copy.light,
    dark: copy.dark,
  };
  const localeLabels: Record<Locale, string> = {
    en: copy.english,
    es: copy.spanish,
  };

  const themeOptions = THEME_PREFERENCES.map((value) => ({
    value,
    label: themeLabels[value],
  }));
  const localeOptions = LOCALES.map((value) => ({
    value,
    label: localeLabels[value],
  }));
  const searchOptions = [
    { value: "sober", label: copy.sober },
    { value: SEARCH_PLACEHOLDER_VALUE, label: copy.pirate },
  ] as const;

  return (
    <>
      <div className="jc-set-header">
        <FacetedGearMark size={44} />
        <h2 id="jc-set-title" className="jc-set-title">
          {copy.title}
        </h2>
        <button
          type="button"
          className="jc-panel-close"
          aria-label={copy.close}
          onClick={onClose}
        >
          <X size={18} strokeWidth={1.6} />
        </button>
      </div>

      <div className="jc-set-section">
        <p className="jc-set-label">{copy.appearance}</p>
        <Segmented
          options={themeOptions}
          value={themePreference}
          onChange={onThemeChange}
          ariaLabel={copy.appearance}
        />
        <p className="jc-set-help">{copy.appearanceHelp}</p>
      </div>

      <div className="jc-set-section">
        <p className="jc-set-label">{copy.language}</p>
        <Segmented
          options={localeOptions}
          value={locale}
          onChange={onLanguageChange}
          disabled={languagePending}
          ariaLabel={copy.language}
        />
        <p className="jc-set-help">{copy.languageHelp}</p>
      </div>

      <div className="jc-set-section">
        <p className="jc-set-label">
          {copy.search}
          <span className="jc-coming">{copy.soon}</span>
        </p>
        <Segmented
          options={searchOptions}
          value={SEARCH_PLACEHOLDER_VALUE}
          disabled
          ariaLabel={copy.search}
        />
        <p className="jc-set-help">{copy.searchHelp}</p>
      </div>
    </>
  );
}
