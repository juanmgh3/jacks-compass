import type { Metadata } from "next";
import localFont from "next/font/local";
import { notFound } from "next/navigation";

import { PermissionGate } from "@/components/permissions/permission-gate";
import { isLocale, LOCALES } from "@/lib/i18n";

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
    <html
      lang={locale}
      data-theme="light"
      className={`${satoshi.variable} ${cormorant.variable} h-full`}
    >
      <body className="min-h-full flex flex-col">
        <PermissionGate
          copy={dict.permissions}
          calibrationPrompt={dict.calibration.prompt}
        >
          {children}
        </PermissionGate>
      </body>
    </html>
  );
}
