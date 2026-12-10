import Papa from "papaparse";
import { locateHeader, rowsToTable, sheetRows, usedBounds } from "./excelCells";
import { datasetDisplayName, excelSizeError, loadWorkbook, MAX_TOTAL_ROWS, workbookUses1904 } from "./workbook";
import type { ParsedDataset, ParseError, RawRow } from "../../types/dataPipeline";

/* ================================================================
   VERDIO — Stage 1: File Validation & Parsing
   Accepts a CSV or Excel File, validates it, and returns a normalised
   ParsedDataset (or a typed error — this function never throws).
   Headers are trimmed; row values are left as raw strings — type
   coercion happens later, in cleanDataset.ts, once we've profiled
   the column.
   ================================================================ */

export const MAX_FILE_BYTES = 100 * 1024 * 1024; // 100MB — raised from 25MB; still client-side/in-browser processing, see note below
export const MAX_COLUMNS = 1_000;

export type ParseResult =
  | { ok: true;  data: ParsedDataset }
  | { ok: false; error: ParseError };

function normaliseHeaders(rows: Record<string, string>[]): { rows: RawRow[]; headers: string[] } {
  if (!rows.length) return { rows: [], headers: [] };
  const rawHeaders = Object.keys(rows[0]);
  const headerMap = new Map(rawHeaders.map(h => [h, h.trim()]));
  const headers = Array.from(headerMap.values());

  const cleaned = rows.map(row => {
    const out: RawRow = {};
    for (const raw of rawHeaders) {
      out[headerMap.get(raw)!] = (row[raw] ?? '').toString();
    }
    return out;
  });

  return { rows: cleaned, headers };
}

function parseDelimitedText(text: string, delimiter?: string): Promise<Record<string, string>[]> {
  return new Promise((resolve, reject) => {
    Papa.parse(text, {
      header: true,
      skipEmptyLines: true,
      delimiter,
      complete: r => resolve(r.data as Record<string, string>[]),
      error: (e: Error) => reject(e),
    });
  });
}

function jsonRecordsToRawRows(records: Record<string, unknown>[]): Record<string, string>[] {
  const keys = new Set<string>();
  records.forEach(record => Object.keys(record).forEach(key => keys.add(key)));
  return records.map(record => {
    const row: Record<string, string> = {};
    for (const key of keys) {
      const v = record[key];
      row[key] = v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v);
    }
    return row;
  });
}

/** Parses a file. For an Excel workbook, `sheet` picks the sheet (the first sheet when omitted). */
export async function parseDataset(file: File, sheet?: string): Promise<ParseResult> {
  if (!file || file.size === 0) {
    return { ok: false, error: { code: 'EMPTY_FILE', message: 'The selected file is empty.' } };
  }
  if (file.size > MAX_FILE_BYTES) {
    return { ok: false, error: { code: 'TOO_LARGE', message: `File is larger than ${MAX_FILE_BYTES / (1024 * 1024)}MB. Please split it into smaller files.` } };
  }

  const ext = (file.name.split('.').pop() || '').toLowerCase();
  const fileType: ParsedDataset['fileType'] =
    ext === 'xlsx' ? 'xlsx' : ext === 'xls' ? 'xls' : ext === 'tsv' ? 'tsv' : ext === 'json' ? 'json' : 'csv';
  if (fileType === 'xlsx' || fileType === 'xls') {
    const tooLarge = excelSizeError(file);
    if (tooLarge) return { ok: false, error: tooLarge };
  }

  try {
    let rawRows: Record<string, string>[];

    if (fileType === 'xlsx' || fileType === 'xls') {
      const XLSX = await import("xlsx");
      // Real cell values, not the text Excel displays (see excelCells.ts). The workbook is read once per File.
      const wb = await loadWorkbook(file);
      const ws = wb.Sheets[sheet ?? wb.SheetNames[0]];
      if (!ws) return { ok: false, error: { code: 'NO_ROWS', message: sheet === undefined ? 'The workbook has no readable sheets.' : `The sheet "${sheet}" was not found in this workbook.` } };
      const date1904 = workbookUses1904(wb);
      if (sheet === undefined) {
        rawRows = rowsToTable(sheetRows(XLSX, ws, date1904)).rows; // a whole file: the first row is the header, as always
      } else {
        // A sheet picked from a workbook may have title text above its table: start at the header row found when listing.
        const header = locateHeader(XLSX, ws, date1904);
        rawRows = header ? rowsToTable(sheetRows(XLSX, ws, date1904, header.row), header.row - usedBounds(XLSX, ws)!.minR).rows : [];
      }
    } else if (fileType === 'tsv') {
      const text = await file.text();
      rawRows = await parseDelimitedText(text, '\t');
    } else if (fileType === 'json') {
      const text = await file.text();
      let parsed: unknown;
      try { parsed = JSON.parse(text); } catch { return { ok: false, error: { code: 'PARSE_FAILED', message: 'This file is not valid JSON.' } }; }
      const arr = Array.isArray(parsed) ? parsed : Object.values(parsed as Record<string, unknown>).find(Array.isArray);
      if (!Array.isArray(arr) || !arr.every(item => typeof item === 'object' && item !== null && !Array.isArray(item))) {
        return { ok: false, error: { code: 'PARSE_FAILED', message: 'JSON files must contain an array of records (objects), or an object with one array field of records.' } };
      }
      rawRows = jsonRecordsToRawRows(arr as Record<string, unknown>[]);
    } else {
      const text = await file.text();
      rawRows = await parseDelimitedText(text);
    }

    if (!rawRows.length) {
      return { ok: false, error: { code: 'NO_ROWS', message: 'No data rows were found in this file.' } };
    }

    if (rawRows.length > MAX_TOTAL_ROWS) {
      return { ok: false, error: { code: 'TOO_LARGE', message: `This file has more than ${MAX_TOTAL_ROWS.toLocaleString('en-GB')} rows. Please split it into smaller files.` } };
    }
    if (Object.keys(rawRows[0]).length > MAX_COLUMNS) {
      return { ok: false, error: { code: 'TOO_LARGE', message: `This file has more than ${MAX_COLUMNS.toLocaleString('en-GB')} columns. Remove the columns you do not need and upload it again.` } };
    }

    const { rows, headers } = normaliseHeaders(rawRows);
    if (!headers.length) {
      return { ok: false, error: { code: 'NO_ROWS', message: 'Could not detect any columns in this file.' } };
    }

    return { ok: true, data: { rows, headers, fileName: sheet !== undefined && (fileType === 'xlsx' || fileType === 'xls') ? datasetDisplayName(file.name, sheet) : file.name, fileType } };
  } catch (e: any) {
    return { ok: false, error: { code: 'PARSE_FAILED', message: e?.message || 'Could not read this file.' } };
  }
}
