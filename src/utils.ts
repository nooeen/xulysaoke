// ── Pure utility functions for ExcelPreview feature ──

import type {
  ColMapping,
  ColMappingStr,
  Transaction,
  AccountSummary,
} from './types';
import { DEFAULT_COL_MAPPING } from './types';

// ── Number / Date / Currency helpers ──

export function parseNumber(val: any): number {
  if (val === null || val === undefined || val === '') return 0;
  const n = typeof val === 'number' ? val : parseFloat(String(val).replace(/,/g, ''));
  return isNaN(n) ? 0 : Math.abs(n);
}

export function parseDate(val: any): Date | null {
  if (!val) return null;
  // Excel serial number → JS Date
  if (typeof val === 'number' && val > 1000) {
    const excelEpoch = new Date(1899, 11, 30);
    const ms = excelEpoch.getTime() + val * 86400000;
    const d = new Date(ms);
    return isNaN(d.getTime()) ? null : d;
  }
  const s = String(val).trim();
  // dd/MM/yy HH:mm or dd/MM/yyyy
  const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);
  if (m) {
    let year = parseInt(m[3]);
    if (year < 100) year += 2000;
    return new Date(year, parseInt(m[2]) - 1, parseInt(m[1]));
  }
  // yyyy-MM-dd
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d;
}

export function formatCurrency(n: number): string {
  return n.toLocaleString('vi-VN') + ' VND';
}

// ── Column letter ↔ index helpers ──

/** Convert 0-based column index to Excel letter (0→A, 25→Z, 26→AA, …) */
export function colIndexToLetter(index: number): string {
  let letter = '';
  let n = index;
  while (n >= 0) {
    letter = String.fromCharCode(65 + (n % 26)) + letter;
    n = Math.floor(n / 26) - 1;
  }
  return letter;
}

/** Convert Excel column letter to 0-based index (A→0, Z→25, AA→26, …) */
export function colLetterToIndex(letter: string): number {
  const upper = letter.trim().toUpperCase();
  if (!upper || !/^[A-Z]+$/.test(upper)) return 0;
  let index = 0;
  for (let i = 0; i < upper.length; i++) {
    index = index * 26 + (upper.charCodeAt(i) - 64);
  }
  return index - 1;
}

const MULTI_COL_KEYS = new Set<keyof ColMapping>(['COUNTER_ACCOUNT', 'COUNTER_NAME']);

/** Serialise a ColMapping to user-editable strings.
 *  number   → "J"
 *  number[] → "J,K"
 */
export function colMappingToStr(m: ColMapping): ColMappingStr {
  return Object.fromEntries(
    (Object.entries(m) as [keyof ColMapping, number | number[]][]).map(([k, v]) => [
      k,
      Array.isArray(v)
        ? v.map(colIndexToLetter).join(',')
        : colIndexToLetter(v),
    ])
  ) as ColMappingStr;
}

/** Parse user-editable strings back to a ColMapping.
 *  Multi-column keys produce number[]; single-column keys produce number.
 */
export function colMappingFromStr(m: ColMappingStr): ColMapping {
  return Object.fromEntries(
    (Object.keys(m) as (keyof ColMapping)[]).map(k => {
      const indices = m[k]
        .split(',')
        .map(s => s.trim())
        .filter(s => s.length > 0)
        .map(colLetterToIndex);
      return [k, MULTI_COL_KEYS.has(k) ? indices : (indices[0] ?? 0)];
    })
  ) as ColMapping;
}

/** Return the first non-empty string value from a row across multiple column indices. */
function pickFirstNonEmpty(row: any[], indices: number[]): string {
  for (const idx of indices) {
    const val = String(row[idx] ?? '').trim();
    if (val) return val;
  }
  return '';
}

export function defaultColMappingStr(): ColMappingStr {
  return colMappingToStr(DEFAULT_COL_MAPPING);
}

// ── Transaction parsing ──

export function detectHeaderRow(data: any[][]): number {
  for (let i = 0; i < Math.min(20, data.length); i++) {
    const row = data[i];
    if (!Array.isArray(row)) continue;
    const rowStr = row.map(c => String(c ?? '').toLowerCase()).join('|');
    if (
      rowStr.includes('ghi nợ') ||
      rowStr.includes('ghi có') ||
      rowStr.includes('số tài khoản') ||
      rowStr.includes('debit') ||
      rowStr.includes('credit')
    ) {
      return i;
    }
  }
  return -1;
}

export function parseTransactions(
  data: any[][],
  col: ColMapping,
  headerRowOverride?: number,
): { transactions: Transaction[]; headerRow: number } {
  const headerRow =
    headerRowOverride !== undefined && headerRowOverride >= 0
      ? headerRowOverride
      : detectHeaderRow(data);
  const startRow = headerRow >= 0 ? headerRow + 1 : 1;

  const transactions: Transaction[] = [];
  for (let i = startRow; i < data.length; i++) {
    const row = data[i];
    if (!Array.isArray(row) || row.every(c => c === '' || c === null || c === undefined)) continue;

    const account = String(row[col.ACCOUNT] ?? '').trim();
    if (!account) continue;

    transactions.push({
      account,
      counterAccount: pickFirstNonEmpty(row, col.COUNTER_ACCOUNT),
      counterName: pickFirstNonEmpty(row, col.COUNTER_NAME),
      counterBank: String(row[col.COUNTER_BANK] ?? '').trim(),
      dateTime: String(row[col.DATETIME] ?? '').trim(),
      credit: parseNumber(row[col.CREDIT]),
      debit: parseNumber(row[col.DEBIT]),
      description: String(row[col.DESCRIPTION] ?? '').trim(),
    });
  }
  return { transactions, headerRow };
}

// ── Analysis helpers ──

export interface AnalysisFilters {
  startAccount: string;
  minSent: number | null;
  minReceived: number | null;
  anchorDate: Date | null;
}

export function applyTransactionFilters(
  transactions: Transaction[],
  filters: AnalysisFilters
): Transaction[] {
  let filtered = transactions;

  if (filters.startAccount.trim()) {
    filtered = filtered.filter(t => t.account === filters.startAccount.trim());
  }
  if (filters.minSent !== null) {
    filtered = filtered.filter(t => t.debit >= filters.minSent!);
  }
  if (filters.minReceived !== null) {
    filtered = filtered.filter(t => t.credit >= filters.minReceived!);
  }
  if (filters.anchorDate !== null) {
    filtered = filtered.filter(t => {
      const d = parseDate(t.dateTime);
      if (!d) return false;
      return d >= filters.anchorDate!;
    });
  }

  return filtered;
}

export function getTopNAccounts(
  transactions: Transaction[],
  n: number,
  filters: AnalysisFilters
): AccountSummary[] {
  const filtered = applyTransactionFilters(transactions, filters);

  const map = new Map<string, AccountSummary>();

  for (const t of filtered) {
    const counterAccount = t.counterAccount || 'UNKNOWN';

    if (!map.has(counterAccount)) {
      map.set(counterAccount, {
        account: counterAccount,
        name: t.counterName || '',
        totalDebit: 0,
        totalCredit: 0,
        totalAmount: 0,
        txnCount: 0,
      });
    }
    const entry = map.get(counterAccount)!;
    entry.totalDebit += t.debit;
    entry.totalCredit += t.credit;
    entry.totalAmount += t.debit + t.credit;
    entry.txnCount += 1;
    if (!entry.name && t.counterName) entry.name = t.counterName;
  }

  return Array.from(map.values())
    .sort((a, b) => b.totalAmount - a.totalAmount)
    .slice(0, n);
}

// ── Preview table helpers ──

export function getVisibleData(
  data: any[][],
  rowsToShow: number,
  colsToShow: number
): any[][] {
  return data.slice(0, rowsToShow).map(row =>
    Array.isArray(row) ? row.slice(0, colsToShow) : []
  );
}

export function getColumnHeaders(data: any[][], colsToShow: number): string[] {
  if (data.length === 0) return [];

  const maxCols = Math.min(
    Math.max(...data.map(row => (Array.isArray(row) ? row.length : 0))),
    colsToShow
  );

  return Array.from({ length: maxCols }, (_, i) => {
    const col = String.fromCharCode(65 + (i % 26));
    const prefix = i >= 26 ? String.fromCharCode(64 + Math.floor(i / 26)) : '';
    return prefix + col;
  });
}
