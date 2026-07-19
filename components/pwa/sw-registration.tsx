"use client";

import { useEffect } from "react";

export function SwRegistration() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // A failed registration degrades to a plain online-only page; nothing to surface.
    });
  }, []);

  return null;
}
