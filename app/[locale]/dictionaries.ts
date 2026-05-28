import "server-only";

import type { Locale } from "@/lib/i18n";

const loaders = {
  en: () => import("@/messages/en.json").then((m) => m.default),
  es: () => import("@/messages/es.json").then((m) => m.default),
} as const;

export type Dictionary = Awaited<ReturnType<(typeof loaders)[Locale]>>;

export function getDictionary(locale: Locale): Promise<Dictionary> {
  return loaders[locale]();
}
