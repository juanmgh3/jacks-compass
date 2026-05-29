// Collapses a raw search term to its canonical form so casing, surrounding and
// inner whitespace, and diacritics all compare equal ("Farmacía" === "farmacia").
// Shared by the joke dictionary and the literal keyword classifier so both paths
// normalize identically.
export function normalizeTerm(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .trim()
    .replace(/\s+/g, " ");
}
