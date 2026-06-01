// First-launch welcome is a one-shot, gated by a single localStorage flag. The
// key is global (per-origin, not per-locale): once dismissed in either language
// the welcome never returns, until storage is cleared.
export const ONBOARDED_STORAGE_KEY = "jc:onboarded";
export const ONBOARDED_FLAG_VALUE = "1";

// Synchronous, blocking init that runs before first paint: if the welcome was
// already dismissed, mark <html data-onboarded> so the SSR'd welcome (the server
// can't read localStorage, so it always renders it) is hidden by CSS before it
// can flash on a return visit. Emitted verbatim into a <script> in the locale
// layout; a build-time constant composed only from the constants above — no user
// input ever reaches the dangerouslySetInnerHTML it feeds.
export const ONBOARDING_INIT_SCRIPT = [
  "(function(){try{",
  `if(localStorage.getItem(${JSON.stringify(ONBOARDED_STORAGE_KEY)})===${JSON.stringify(ONBOARDED_FLAG_VALUE)}){`,
  `document.documentElement.dataset.onboarded=${JSON.stringify(ONBOARDED_FLAG_VALUE)};`,
  "}",
  "}catch(_){}})();",
].join("");
