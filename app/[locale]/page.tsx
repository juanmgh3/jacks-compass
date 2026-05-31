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
        degradedHint={dict.compass.degradedHint}
        locale={locale}
        copy={dict.search}
        wordmark={dict.brand.wordmark}
        calibration={dict.calibration}
      />
      <SettingsLauncher locale={locale} copy={dict.settings} />
    </main>
  );
}
