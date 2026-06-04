import { NextResponse, type NextRequest } from "next/server";

import {
  DEFAULT_LOCALE,
  isLocale,
  LOCALE_COOKIE,
  LOCALES,
  type Locale,
} from "@/lib/i18n";

function localeFromAcceptLanguage(header: string | null): Locale | null {
  if (!header) return null;

  for (const raw of header.split(",")) {
    const tag = raw.trim().split(";")[0];
    const primary = tag.split("-")[0].toLowerCase();
    if (isLocale(primary)) return primary;
  }

  return null;
}

function resolveLocale(request: NextRequest): Locale {
  const cookieValue = request.cookies.get(LOCALE_COOKIE)?.value;
  if (cookieValue && isLocale(cookieValue)) return cookieValue;

  const fromHeader = localeFromAcceptLanguage(
    request.headers.get("accept-language"),
  );
  if (fromHeader) return fromHeader;

  return DEFAULT_LOCALE;
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const hasLocalePrefix = LOCALES.some(
    (locale) => pathname === `/${locale}` || pathname.startsWith(`/${locale}/`),
  );
  if (hasLocalePrefix) return;

  const locale = resolveLocale(request);
  const url = request.nextUrl.clone();
  url.pathname = `/${locale}${pathname}`;
  return NextResponse.redirect(url);
}

export const config = {
  // Exclude API routes (own their responses, no locale), Next internals, and any
  // path with a file extension. Without the `api` exclusion the locale redirect
  // captures /api/* and breaks the Overpass proxy route handler.
  matcher: ["/((?!api|_next|.*\\..*).*)"],
};
