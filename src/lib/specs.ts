/**
 * Product specifications are kept as plain text, one "Label: value" per line.
 * In a spreadsheet cell, lines can also be split with " ; ".
 */
export function cleanSpecs(text: string): string {
  return text
    .replace(/\r\n/g, "\n")
    .split(/\n| ; /)
    .map((l) => l.trim().replace(/\s+/g, " "))
    .filter(Boolean)
    .slice(0, 60)
    .join("\n");
}

/** Rows for the product page table. A line without a colon becomes a row with no label. */
export function parseSpecs(text: string | null | undefined): { label: string; value: string }[] {
  if (!text) return [];
  return cleanSpecs(text)
    .split("\n")
    .map((line) => {
      const i = line.indexOf(":");
      return i > 0 && i < 60 ? { label: line.slice(0, i).trim(), value: line.slice(i + 1).trim() } : { label: "", value: line };
    })
    .filter((r) => r.value || r.label);
}
