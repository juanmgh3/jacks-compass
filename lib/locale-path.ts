import { isLocale, type Locale } from "@/lib/i18n";

// Swap the leading `/<locale>` segment of a pathname for another locale, used to
// turn the current route into its sibling in the target language. proxy.ts
// guarantees every served path is locale-prefixed; the no-prefix branch is a
// defensive fallback that prepends the locale.
export function swapLocaleInPath(pathname: string, next: Locale): string {
  const segments = pathname.split("/");

  if (segments.length > 1 && isLocale(segments[1])) {
    segments[1] = next;
    return segments.join("/");
  }

  return pathname === "/" ? `/${next}` : `/${next}${pathname}`;
}
