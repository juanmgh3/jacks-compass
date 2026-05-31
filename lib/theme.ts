export type ThemePreference = "system" | "light" | "dark";
export type ResolvedTheme = "light" | "dark";

export const THEME_PREFERENCES: readonly ThemePreference[] = [
  "system",
  "light",
  "dark",
] as const;

export const DEFAULT_THEME_PREFERENCE: ThemePreference = "system";

export const THEME_STORAGE_KEY = "jc-theme";

// Removed from <html> after first paint so the very first render never animates.
export const THEME_BOOT_CLASS = "jc-theme-booting";

export const PREFERS_DARK_QUERY = "(prefers-color-scheme: dark)";

export function isThemePreference(value: unknown): value is ThemePreference {
  return value === "system" || value === "light" || value === "dark";
}

export function resolveTheme(
  preference: ThemePreference,
  prefersDark: boolean,
): ResolvedTheme {
  if (preference === "system") return prefersDark ? "dark" : "light";
  return preference;
}

// Synchronous, blocking init that runs before first paint to set data-theme from
// the stored preference (or the OS scheme for "system"), avoiding a light→dark
// flash on load. Emitted verbatim into a <script> in the locale layout. The
// string is a build-time constant composed only from the constants above — no
// user input ever reaches it — so the dangerouslySetInnerHTML it feeds is safe.
export const THEME_INIT_SCRIPT = [
  "(function(){try{",
  `var k=${JSON.stringify(THEME_STORAGE_KEY)};`,
  `var p=localStorage.getItem(k);`,
  `if(p!=="light"&&p!=="dark"&&p!=="system")p=${JSON.stringify(DEFAULT_THEME_PREFERENCE)};`,
  `var dark=window.matchMedia&&window.matchMedia(${JSON.stringify(PREFERS_DARK_QUERY)}).matches;`,
  `var t=p==="system"?(dark?"dark":"light"):p;`,
  `var e=document.documentElement;`,
  `e.dataset.theme=t;`,
  `e.classList.add(${JSON.stringify(THEME_BOOT_CLASS)});`,
  "}catch(_){}})();",
].join("");
