import type { MetadataRoute } from "next";

// Web app manifest, served by Next as /manifest.webmanifest with an auto-injected
// <link rel="manifest">. This is the one piece installability strictly requires
// today (Chrome installs from the menu with no service worker since v108/v112; iOS
// never needed one). No SW here on purpose — the automatic Android install banner
// and offline support are Phase 3.
//
// proxy.ts does not touch this route: its matcher excludes any path containing a
// dot, and "manifest.webmanifest" has one, so the file is served directly (200, no
// locale redirect).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Jack's Compass",
    // Android may truncate the home-screen label (~12 chars); shorten to "Compass"
    // here if it reads badly on device.
    short_name: "Jack's Compass",
    description:
      "Una brújula para lo que quieras encontrar. A compass for whatever you're looking for.",
    // proxy.ts redirects "/" to /[locale]. Note: an installed iOS PWA runs in a
    // standalone context with a cookie store separate from Safari, so the first
    // launch cannot inherit the NEXT_LOCALE choice made in Safari and falls back to
    // Accept-Language autodetect. It still resolves a locale — it just doesn't carry
    // over the previous pick. Once the user chooses a language inside the PWA, the
    // cookie persists in the standalone store.
    start_url: "/",
    display: "standalone",
    // Layout is a portrait column (100dvh, bottom-anchored control); landscape would
    // crowd it. Heading stays correct under rotation regardless — this lock is purely
    // layout. iOS ignores this field; it only affects the installed Android PWA.
    orientation: "portrait",
    // Static splash/toolbar colors for the Android install UI, from the real --bg
    // tokens in app/globals.css. The live per-scheme browser-chrome color comes from
    // the viewport.themeColor media entries in app/[locale]/layout.tsx.
    background_color: "#FAF8F5",
    theme_color: "#FAF8F5",
    icons: [
      {
        src: "/icons/logo-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/logo-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
    ],
  };
}
