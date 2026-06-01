import type { Metadata } from "next";
import localFont from "next/font/local";
import { notFound } from "next/navigation";

import { WelcomeGate } from "@/components/onboarding/welcome-gate";
import { PermissionGate } from "@/components/permissions/permission-gate";
import { isLocale, LOCALES } from "@/lib/i18n";
import { ONBOARDING_INIT_SCRIPT } from "@/lib/onboarding";
import { THEME_INIT_SCRIPT } from "@/lib/theme";

import { getDictionary } from "./dictionaries";

import "../globals.css";

const satoshi = localFont({
  src: [
    {
      path: "../../public/fonts/Satoshi-Variable.woff2",
      weight: "300 900",
      style: "normal",
    },
    {
      path: "../../public/fonts/Satoshi-VariableItalic.woff2",
      weight: "300 900",
      style: "italic",
    },
  ],
  variable: "--font-satoshi",
  display: "swap",
});

const cormorant = localFont({
  src: [
    {
      path: "../../public/fonts/CormorantGaramond-Variable.woff2",
      weight: "300 700",
      style: "normal",
    },
    {
      path: "../../public/fonts/CormorantGaramond-VariableItalic.woff2",
      weight: "300 700",
      style: "italic",
    },
  ],
  variable: "--font-cormorant",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Jack's Compass",
  description:
    "Una brújula para lo que quieras encontrar. A compass for whatever you're looking for.",
};

export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

export default async function LocaleLayout({
  children,
  params,
}: LayoutProps<"/[locale]">) {
  const { locale } = await params;

  if (!isLocale(locale)) notFound();

  const dict = await getDictionary(locale);

  return (
    // data-theme is owned by the no-flash Script + useTheme (not rendered here),
    // so a locale re-render never resets the user's theme; suppressHydrationWarning
    // covers the Script-set attribute differing from the bare SSR <html>.
    <html
      lang={locale}
      className={`${satoshi.variable} ${cormorant.variable} h-full`}
      suppressHydrationWarning
    >
      <body className="min-h-dvh flex flex-col">
        {/* No-flash theme init: a build-time constant (no user input), run
            synchronously before first paint to set the resolved theme and freeze
            transitions for the first frame. On a locale soft-nav the layout
            re-renders and React resets <html>'s data-theme; useTheme re-asserts it
            before paint (the script does not re-run on a client navigation). */}
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        {/* No-flash onboarding flag: marks <html data-onboarded> before paint so a
            returning visitor never flashes the SSR'd welcome. Same build-time
            constant pattern as the theme script — no user input reaches it. */}
        <script dangerouslySetInnerHTML={{ __html: ONBOARDING_INIT_SCRIPT }} />
        {/* The welcome shows on first launch and gates the permission gate's
            mount, so geolocation only auto-starts once "Set sail" is tapped. */}
        <WelcomeGate copy={dict.onboarding}>
          <PermissionGate
            copy={dict.permissions}
            calibrationPrompt={dict.calibration.prompt}
          >
            {children}
          </PermissionGate>
        </WelcomeGate>
      </body>
    </html>
  );
}
