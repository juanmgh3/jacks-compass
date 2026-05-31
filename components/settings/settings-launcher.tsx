"use client";

import { usePathname, useRouter } from "next/navigation";
import { type PointerEvent, useEffect, useRef, useState, useTransition } from "react";

import type { Dictionary } from "@/app/[locale]/dictionaries";
import { SettingsButton } from "@/components/settings/settings-button";
import { SettingsSheet } from "@/components/settings/settings-sheet";
import { useTheme } from "@/hooks/use-theme";
import { LOCALE_COOKIE, type Locale } from "@/lib/i18n";
import { swapLocaleInPath } from "@/lib/locale-path";

const LOCALE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365; // one year
const SWIPE_CLOSE_THRESHOLD_PX = 96;

type SettingsLauncherProps = {
  locale: Locale;
  copy: Dictionary["settings"];
};

// Owns the open state and wires the sheet to the real theme store and locale
// router. The scrim + sheet stay mounted (inert + hidden when closed) so both
// enter and exit animations come from the CSS class toggle, with no mount
// state machine.
export function SettingsLauncher({ locale, copy }: SettingsLauncherProps) {
  const [open, setOpen] = useState(false);
  const { preference, setPreference } = useTheme();
  const router = useRouter();
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();

  const buttonRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const drag = useRef({ active: false, startY: 0, lastDy: 0, pointerId: -1 });
  const wasOpen = useRef(false);

  // Move focus into the dialog on open; return it to the gear on close.
  useEffect(() => {
    if (open) {
      dialogRef.current?.focus();
    } else if (wasOpen.current) {
      buttonRef.current?.focus();
    }
    wasOpen.current = open;
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  // Real locale navigation: persist the choice in the cookie proxy.ts reads
  // first, then rebuild the [locale] route. The remount closes the sheet, so the
  // dismissal reads as "done"; replace (not push) keeps Back out of the toggle.
  const changeLanguage = (next: Locale) => {
    if (next === locale) return;
    document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=${LOCALE_COOKIE_MAX_AGE}; samesite=lax`;
    setOpen(false);
    startTransition(() => {
      router.replace(swapLocaleInPath(pathname, next), { scroll: false });
    });
  };

  const onHandlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    drag.current = {
      active: true,
      startY: event.clientY,
      lastDy: 0,
      pointerId: event.pointerId,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    dialogRef.current?.classList.add("is-dragging");
  };

  const onHandlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!drag.current.active) return;
    const dy = Math.max(0, event.clientY - drag.current.startY);
    drag.current.lastDy = dy;
    if (dialogRef.current) {
      dialogRef.current.style.transform = `translateY(${dy}px)`;
    }
  };

  const endDrag = (event: PointerEvent<HTMLDivElement>, allowClose: boolean) => {
    if (!drag.current.active) return;
    drag.current.active = false;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    const dialog = dialogRef.current;
    if (dialog) {
      dialog.classList.remove("is-dragging");
      dialog.style.transform = ""; // hand the transform back to the stylesheet
    }
    if (allowClose && drag.current.lastDy > SWIPE_CLOSE_THRESHOLD_PX) {
      setOpen(false);
    }
    drag.current.lastDy = 0;
  };

  return (
    <>
      <div className="jc-prod-header">
        <SettingsButton
          ref={buttonRef}
          ariaLabel={copy.title}
          onActivate={() => setOpen(true)}
        />
      </div>

      <div
        className={`jc-set-scrim${open ? " is-open" : ""}`}
        onClick={() => setOpen(false)}
        inert={!open || undefined}
        aria-hidden={!open || undefined}
      >
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="jc-set-title"
          tabIndex={-1}
          className="jc-sheet"
          onClick={(event) => event.stopPropagation()}
        >
          <div
            className="jc-sheet-handle"
            aria-hidden="true"
            onPointerDown={onHandlePointerDown}
            onPointerMove={onHandlePointerMove}
            onPointerUp={(event) => endDrag(event, true)}
            onPointerCancel={(event) => endDrag(event, false)}
          />
          <SettingsSheet
            copy={copy}
            themePreference={preference}
            onThemeChange={setPreference}
            locale={locale}
            onLanguageChange={changeLanguage}
            languagePending={isPending}
            onClose={() => setOpen(false)}
          />
        </div>
      </div>
    </>
  );
}
