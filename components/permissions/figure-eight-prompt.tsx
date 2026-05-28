"use client";

import { X } from "lucide-react";
import { useEffect, useRef } from "react";

type FigureEightCopy = {
  title: string;
  body: string;
  dismiss: string;
  closeLabel: string;
};

type FigureEightPromptProps = {
  copy: FigureEightCopy;
  onDismiss: () => void;
};

// PENDIENTE fase posterior: añadir un segundo botón "[COPY: empezar calibración]"
// que dispare el gesto de figura-8 y la detección de éxito. Por ahora el popup
// es solo informativo y un único botón cierra (idéntico al X).
export function FigureEightPrompt({ copy, onDismiss }: FigureEightPromptProps) {
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onDismiss();
    };
    window.addEventListener("keydown", onKeyDown);
    dialogRef.current?.focus();
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onDismiss]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-bg-overlay px-4 backdrop-blur-sm"
      onClick={onDismiss}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="figure-eight-title"
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
        className="relative w-full max-w-md rounded-r-4 bg-bg-elevated p-8 shadow-3 outline-none"
      >
        <button
          type="button"
          onClick={onDismiss}
          aria-label={copy.closeLabel}
          className="absolute right-4 top-4 inline-flex h-9 w-9 items-center justify-center rounded-r-2 text-ink-secondary transition-colors duration-[var(--dur-base)] ease-[var(--ease-out-soft)] hover:bg-bg-overlay hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass"
        >
          <X size={20} strokeWidth={1.6} />
        </button>

        <div className="flex flex-col gap-4 pr-8">
          <h2 id="figure-eight-title" className="h3">
            {copy.title}
          </h2>
          <p className="text-ink-secondary">{copy.body}</p>
        </div>

        <div className="mt-8 flex justify-end">
          <button
            type="button"
            onClick={onDismiss}
            className="rounded-r-3 bg-ink px-5 py-2.5 text-bg transition-colors duration-[var(--dur-base)] ease-[var(--ease-out-soft)] hover:bg-ink-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass"
          >
            {copy.dismiss}
          </button>
        </div>
      </div>
    </div>
  );
}
