// ── Shared types for ExcelPreview feature ──

export interface SheetData {
  name: string;
  data: any[][];
}

export interface ExcelData {
  sheets: SheetData[];
  fileName: string;
}

// Default bank statement column indices (0-based).
// COUNTER_ACCOUNT and COUNTER_NAME accept multiple columns: the first non-empty
// value across the listed columns is used.
// DEFAULT_COL_MAPPING is supporting TCB statements
export const DEFAULT_COL_MAPPING = {
  ACCOUNT: 0,
  COUNTER_ACCOUNT: [9, 11] as number[],
  COUNTER_NAME: [10, 12] as number[],
  COUNTER_BANK: 13,
  DATETIME: 14,
  CREDIT: 5,
  DEBIT: 4,
  DESCRIPTION: 7,
} as const satisfies RawColMapping;

// Internal constraint type – keeps the satisfies check clean
interface RawColMapping {
  ACCOUNT: number;
  COUNTER_ACCOUNT: number | number[];
  COUNTER_NAME: number | number[];
  COUNTER_BANK: number;
  DATETIME: number;
  CREDIT: number;
  DEBIT: number;
  DESCRIPTION: number;
}

export type ColMapping = {
  ACCOUNT: number;
  COUNTER_ACCOUNT: number[];
  COUNTER_NAME: number[];
  COUNTER_BANK: number;
  DATETIME: number;
  CREDIT: number;
  DEBIT: number;
  DESCRIPTION: number;
};

// Human-readable labels for each column key
export const COL_LABELS: Record<keyof ColMapping, string> = {
  ACCOUNT: 'Số tài khoản',
  COUNTER_ACCOUNT: 'TK đối ứng',
  COUNTER_NAME: 'Tên TK đối ứng',
  COUNTER_BANK: 'Ngân hàng đối ứng',
  DATETIME: 'Ngày giờ giao dịch',
  CREDIT: 'Tiền vào (Ghi có)',
  DEBIT: 'Tiền ra (Ghi nợ)',
  DESCRIPTION: 'Diễn giải',
};

export interface Transaction {
  account: string;
  counterAccount: string;
  counterName: string;
  counterBank: string;
  dateTime: string;
  credit: number;
  debit: number;
  description: string;
}

export interface AccountSummary {
  account: string;
  name: string;
  totalDebit: number;
  totalCredit: number;
  totalAmount: number;
  txnCount: number;
}

export type TabType = 'preview' | 'analysis' | 'transactions';

// State for column mapping stored as strings (for controlled inputs)
export type ColMappingStr = Record<keyof ColMapping, string>;
