import { notFound } from "next/navigation";

import { LiveCompass } from "@/components/compass/live-compass";
import { isLocale } from "@/lib/i18n";

import { getDictionary } from "./dictionaries";

export default async function HomePage({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;

  if (!isLocale(locale)) notFound();

  const dict = await getDictionary(locale);

  return (
    <main className="flex flex-1 items-center justify-center px-6">
      <LiveCompass
        size="min(70vw, 360px)"
        degradedHint={dict.compass.degradedHint}
      />
    </main>
  );
}
