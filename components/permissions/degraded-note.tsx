export type DegradedCause = "denied" | "unsupported" | "calibrationSkipped";

type DegradedNoteProps = {
  cause: DegradedCause;
  copy: Record<DegradedCause, string>;
};

// Carácter, no aviso de error: Cormorant italic al pie, sin iconografía,
// sin caja. Voz definitiva llega en fase 2.
export function DegradedNote({ cause, copy }: DegradedNoteProps) {
  return (
    <p
      role="status"
      className="aside-serif pointer-events-none fixed inset-x-0 bottom-0 px-4 pb-6 text-center"
    >
      {copy[cause]}
    </p>
  );
}
