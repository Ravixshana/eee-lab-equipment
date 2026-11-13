/**
 * Builds a CSV that opens cleanly in Excel.
 * Cells starting with = + - @ would be run as formulas by spreadsheet programs,
 * so they get a leading apostrophe (CSV injection protection).
 */
export function csvCell(value: unknown): string {
  let s = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(header: string[], rows: unknown[][]): string {
  const lines = [header, ...rows].map((r) => r.map(csvCell).join(","));
  // The byte order mark makes Excel read the file as UTF-8.
  return "﻿" + lines.join("\r\n") + "\r\n";
}
