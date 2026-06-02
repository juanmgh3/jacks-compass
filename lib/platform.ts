// Which settings location the user must visit to re-grant a permission. Used
// only to pick the literal settings-path copy in the permission gate's "denied"
// state — never to branch behavior, so user-agent sniffing is acceptable here.
// The exact menu wording is filled per platform in the dictionaries.
export type SettingsTarget =
  | "iosStandalone"
  | "iosBrowser"
  | "android"
  | "desktop"
  | "unknown";

function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  const displayModeStandalone =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(display-mode: standalone)").matches;
  // navigator.standalone is the non-standard iOS signal for home-screen web apps.
  const iosStandalone =
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return displayModeStandalone || iosStandalone;
}

function isIOS(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/i.test(ua)) return true;
  // iPadOS reports a desktop Safari UA; the touch-point count distinguishes it
  // from a real Mac.
  return /Macintosh/i.test(ua) && navigator.maxTouchPoints > 1;
}

function isAndroid(): boolean {
  if (typeof navigator === "undefined") return false;
  return /Android/i.test(navigator.userAgent);
}

export function detectSettingsTarget(): SettingsTarget {
  if (typeof navigator === "undefined") return "unknown";
  if (isIOS()) return isStandalone() ? "iosStandalone" : "iosBrowser";
  if (isAndroid()) return "android";
  return "desktop";
}
