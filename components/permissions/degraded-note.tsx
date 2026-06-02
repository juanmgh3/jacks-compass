type DegradedNoteProps = {
  copy: string;
};

// Carácter, no aviso de error: Cormorant italic al pie, sin iconografía, sin
// caja. Sólo para "calibración saltada" (la aguja sigue viva): el degradado sin
// orientación vive ahora en el dial, no aquí.
export function DegradedNote({ copy }: DegradedNoteProps) {
  return (
    <p
      role="status"
      className="aside-serif pointer-events-none fixed inset-x-0 bottom-0 px-4 pb-6 text-center"
    >
      {copy}
    </p>
  );
}
