<div align="center">
  <img src="./public/icon-north.png" width="96" alt="Jack's Compass" />
  <h1>Jack's Compass</h1>
  <p><em>This needle has never once pointed north.<br/>It points to whatever you're looking for.</em></p>
  <p><a href="https://jacks-compass.vercel.app">Live demo →</a></p>
</div>

<!-- DEMO: drag a short screen recording (.mp4) of the app here — search → needle
settling → phone turning while the needle holds its bearing. Record the installed
PWA (no browser bar). GitHub embeds it as a player. Stills (light + dark) can go
below as .png. -->

## What it is

Jack's Compass is a PWA — a website that installs and behaves like a native app.
You type what you want to find ("coffee", "a bookshop", "the nearest bar") and the
needle turns toward the closest match around you, driven by your device's location
and heading. You hold the phone up and follow it; it isn't a map you pan.

Pirate-themed in spirit, not in looks: the playfulness lives in the behavior (some
wishes are read with a wink), while the visual design stays clean and restrained.

## How it works

- **Location + heading** — the browser's Geolocation and Device Orientation APIs
  give your position and which way you're facing.
- **Bearing math** — the initial bearing from you to the target is computed with the
  haversine / `atan2` formulas (`lib/bearing.ts`, unit-tested).
- **Points of interest** — matches come from the [Overpass API](https://overpass-api.de/)
  over OpenStreetMap data. No API key, no cost.
- **Mostly client-side** — a thin same-origin proxy (`app/api/overpass`) forwards
  search requests to Overpass to satisfy browser CORS/User-Agent constraints; all
  other logic runs in your browser.

## Stack

- [Next.js 16](https://nextjs.org/) (App Router)
- TypeScript (strict)
- [Tailwind CSS v4](https://tailwindcss.com/)
- [Framer Motion](https://www.framer.com/motion/) for the complex animations
- Self-hosted fonts, installable PWA
- Deployed on [Vercel](https://vercel.com/)

Bilingual EN/ES, with a hand-rolled i18n layer (locale segments + `proxy.ts`), no
i18n framework.

## Status

Phase 1 — functional MVP: the compass aims, search works, it's installable as a PWA,
and the UI is fully bilingual. Polish (microcopy, transitions), the onboarding
animation, and a "ports" globe view of places you've visited are later phases.
Expect rough edges.

## Running locally

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # Vitest — bearing math
```

The compass needs real sensors (location + orientation), which browsers only expose
over HTTPS on an actual device. To test on your phone:

```bash
npm run dev:mobile  # serves HTTPS over your LAN IP (self-signed cert)
```

First run per machine: open the firewall port (the script prints the exact command)
and accept the self-signed certificate on the phone.

## Privacy

There's no server collecting you. Your location is read on the device to compute the
bearing and sent to the public Overpass API (via the proxy) only to find nearby
places. App state (language, theme, cached results) stays in your browser via
localStorage and IndexedDB. No analytics, no tracking.

## License

[PolyForm Noncommercial 1.0.0](./LICENSE) — source-available, free for noncommercial
use.
