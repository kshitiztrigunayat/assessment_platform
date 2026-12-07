"use client";
// Browser-side Excel helpers (SheetJS). The server still re-validates everything it receives.
import * as XLSX from "xlsx";
import type { SheetRow } from "./validate";

/** Read the first sheet; headers matched case-insensitively; blank rows and extra columns ignored. */
export async function readSheet(file: File): Promise<SheetRow[]> {
  const wb = XLSX.read(await file.arrayBuffer(), { type: "array" });
  const ws = wb.Sheets[wb.SheetNames[0]];
  if (!ws) return [];
  const grid = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, raw: false, defval: "", blankrows: false });
  if (!grid.length) return [];
  const headers = (grid[0] as unknown[]).map((h) => String(h).trim().toLowerCase());
  const rows: SheetRow[] = [];
  // sheet_to_json with blankrows:false drops blanks, so recover true Excel row numbers from the range.
  const range = XLSX.utils.decode_range(ws["!ref"] ?? "A1");
  let excelRow = range.s.r + 1; // header row (1-based)
  for (let r = range.s.r + 1; r <= range.e.r; r++) {
    const cells: Record<string, string> = {};
    let any = false;
    headers.forEach((h, c) => {
      const cell = ws[XLSX.utils.encode_cell({ r, c: range.s.c + c })];
      const v = cell ? String(cell.w ?? cell.v ?? "").trim() : "";
      if (h) cells[h] = v;
      if (v) any = true;
    });
    excelRow = r + 1;
    if (any) rows.push({ row: excelRow, cells });
  }
  return rows;
}

export function downloadXlsx(filename: string, header: string[], rows: (string | number)[][]) {
  const ws = XLSX.utils.aoa_to_sheet([header, ...rows]);
  ws["!cols"] = header.map((h, i) => ({ wch: Math.min(60, Math.max(h.length, ...rows.map((r) => String(r[i] ?? "").length)) + 2) }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Sheet1");
  XLSX.writeFile(wb, filename);
}
