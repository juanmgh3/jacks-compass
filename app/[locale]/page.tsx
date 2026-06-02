import { notFound } from "next/navigation";

import { CompassSearch } from "@/components/compass/compass-search";
import { SettingsLauncher } from "@/components/settings/settings-launcher";
import { isLocale } from "@/lib/i18n";

import { getDictionary } from "./dictionaries";

export default async function HomePage({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;

  if (!isLocale(locale)) notFound();

  const dict = await getDictionary(locale);

  return (
    <main className="flex flex-1 flex-col overflow-hidden">
      <CompassSearch
        size="min(70vw, 360px)"
        locale={locale}
        copy={dict.search}
        degradedCopy={dict.permissions.degraded}
        wordmark={dict.brand.wordmark}
        calibration={dict.calibration}
      />
      <SettingsLauncher locale={locale} copy={dict.settings} />
    </main>
  );
}
