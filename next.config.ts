import type { NextConfig } from "next";

// Extra origins allowed to reach the dev server, beyond localhost. Next 16 blocks
// cross-origin dev requests by default; `npm run dev:mobile` sets DEV_LAN_ORIGINS
// to this machine's current LAN IP so a phone on the same Wi-Fi can load it.
// Unset in normal `next dev` and in production — purely a dev convenience.
const devLanOrigins = (process.env.DEV_LAN_ORIGINS ?? "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

const nextConfig: NextConfig = {
  ...(devLanOrigins.length > 0 ? { allowedDevOrigins: devLanOrigins } : {}),
};

export default nextConfig;
