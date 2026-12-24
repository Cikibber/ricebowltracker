// Leading = + - @ (and tab/CR) make Excel/Sheets evaluate a cell as a formula.
const FORMULA_START = /^[=+\-@\t\r]/;
// Indonesian-locale Excel splits on `;`, so text after one can start a new cell.
const FORMULA_AFTER_SEPARATOR = /([;\t\r\n][\s"]*)(?=[=+\-@])/g;

export function escapeCsvCell(value: unknown): string {
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  const text = String(value ?? '');
  const inner = text.replace(FORMULA_AFTER_SEPARATOR, "$1'");
  const safe = FORMULA_START.test(inner) ? `'${inner}` : inner;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function toCsv(rows: ReadonlyArray<Record<string, unknown>>): string {
  if (rows.length === 0) return '';
  const headers = [...new Set(rows.flatMap((row) => Object.keys(row)))];
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => headers.map((h) => escapeCsvCell(row[h] ?? '')).join(',')),
  ];
  return lines.join('\n');
}

/** Excel needs a UTF-8 BOM to read non-ASCII customer names correctly. */
export const CSV_BOM = '\uFEFF';
