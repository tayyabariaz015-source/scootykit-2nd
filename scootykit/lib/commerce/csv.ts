/** One CSV cell, quoted, with spreadsheet formula injection neutralised (=, +, -, @, tab, CR at the start). */
export function csvCell(v: unknown): string {
  const s = String(v ?? "");
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

/** Rows to CSV text. Numbers stay plain so spreadsheets can add them up. */
export function toCsv(rows: unknown[][]): string {
  return rows.map((r) => r.map((v) => (typeof v === "number" && Number.isFinite(v) ? String(v) : csvCell(v))).join(",")).join("\n");
}
