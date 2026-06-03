// Dev server for testing on a real phone on the same Wi-Fi.
//
// Why this exists: the compass needs Geolocation + DeviceOrientation, which
// browsers only expose in a secure context. `localhost` counts as secure, but a
// LAN IP over plain HTTP does NOT — the phone would be stuck on the permission
// screen. So this serves HTTPS (self-signed via Next's `--experimental-https`),
// binds every interface, and whitelists this machine's current LAN IP in
// `allowedDevOrigins` (Next 16 blocks cross-origin dev requests otherwise).
// Detecting the IP on each run means there is no hard-coded address to churn
// when DHCP reassigns it.
//
// One-time per machine: open the dev port through the OS firewall (this script
// prints the command) and accept the self-signed certificate on the phone.

import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import os from "node:os";

const require = createRequire(import.meta.url);

const PORT = process.env.PORT ?? "3000";

function detectLanIPv4() {
  const found = [];
  for (const addresses of Object.values(os.networkInterfaces())) {
    for (const addr of addresses ?? []) {
      if (addr.family === "IPv4" && !addr.internal) found.push(addr.address);
    }
  }
  const isPrivate = (ip) =>
    /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip);
  return found.find(isPrivate) ?? found[0] ?? null;
}

const ip = detectLanIPv4();
const env = { ...process.env };
if (ip) env.DEV_LAN_ORIGINS = ip;

const rule = "-".repeat(58);
console.log(`\n${rule}`);
console.log("  Jack's Compass - dev for mobile (same Wi-Fi, HTTPS)");
console.log(rule);
if (ip) {
  console.log(`  Phone:  https://${ip}:${PORT}/en`);
  console.log("          (accept the self-signed certificate warning)");
} else {
  console.log("  No LAN IPv4 detected - are you connected to Wi-Fi?");
}
console.log(`  Local:  https://localhost:${PORT}/en`);
console.log(rule);
console.log("  First run downloads mkcert and generates a local certificate.");
console.log("  Phone can't connect? Open the firewall port once (Windows):");
console.log(
  `    New-NetFirewallRule -DisplayName "Next dev ${PORT}" -Direction Inbound \\`,
);
console.log(
  `      -Protocol TCP -LocalPort ${PORT} -Action Allow -Profile Private`,
);
console.log(`${rule}\n`);

// Run Next's bin directly with this Node — no shell, so no arg-escaping concerns
// and it works the same on Windows, macOS and Linux.
//
// `--webpack` pins the bundler: Next 16 defaults `dev` to Turbopack, which
// fork-bombs the dev server on Windows here (hundreds of node workers, OOM).
// Keep this in sync with the `dev` script in package.json. See CLAUDE.md
// "Dev bundler" for the why and the do-not-remove warning.
const nextBin = require.resolve("next/dist/bin/next");
const child = spawn(
  process.execPath,
  [nextBin, "dev", "--webpack", "--experimental-https", "--hostname", "0.0.0.0", "--port", PORT],
  { stdio: "inherit", env },
);
child.on("exit", (code) => process.exit(code ?? 0));
