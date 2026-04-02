import { useState, useRef, useMemo, type ChangeEvent } from 'react';
import * as XLSX from 'xlsx';
import './ExcelPreview.css';

interface SheetData {
  name: string;
  data: any[][];
}

interface ExcelData {
  sheets: SheetData[];
  fileName: string;
}

// Default bank statement column indices (0-based)
const DEFAULT_COL_MAPPING = {
  ACCOUNT: 0,
  COUNTER_ACCOUNT: 9,
  COUNTER_NAME: 10,
  COUNTER_BANK: 13,
  DATETIME: 14,
  CREDIT: 5,
  DEBIT: 4,
  DESCRIPTION: 7,
};

type ColMapping = typeof DEFAULT_COL_MAPPING;

// Human-readable labels for each column key
const COL_LABELS: Record<keyof ColMapping, string> = {
  ACCOUNT: 'Số tài khoản',
  COUNTER_ACCOUNT: 'TK đối ứng',
  COUNTER_NAME: 'Tên chủ TK đối ứng',
  COUNTER_BANK: 'Ngân hàng đối ứng',
  DATETIME: 'Ngày giờ giao dịch',
  CREDIT: 'Tiền vào (Ghi có)',
  DEBIT: 'Tiền ra (Ghi nợ)',
  DESCRIPTION: 'Diễn giải',
};

interface Transaction {
  account: string;
  counterAccount: string;
  counterName: string;
  counterBank: string;
  dateTime: string;
  credit: number;
  debit: number;
  description: string;
}

interface AccountSummary {
  account: string;
  name: string;
  totalDebit: number;
  totalCredit: number;
  totalAmount: number;
  txnCount: number;
}

function parseNumber(val: any): number {
  if (val === null || val === undefined || val === '') return 0;
  const n = typeof val === 'number' ? val : parseFloat(String(val).replace(/,/g, ''));
  return isNaN(n) ? 0 : Math.abs(n);
}

function parseDate(val: any): Date | null {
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

function formatCurrency(n: number): string {
  return n.toLocaleString('vi-VN') + ' VND';
}

function detectHeaderRow(data: any[][]): number {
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

function parseTransactions(
  data: any[][],
  col: ColMapping,
  headerRowOverride?: number
): { transactions: Transaction[]; headerRow: number } {
  const headerRow = headerRowOverride !== undefined && headerRowOverride >= 0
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
      counterAccount: String(row[col.COUNTER_ACCOUNT] ?? '').trim(),
      counterName: String(row[col.COUNTER_NAME] ?? '').trim(),
      counterBank: String(row[col.COUNTER_BANK] ?? '').trim(),
      dateTime: String(row[col.DATETIME] ?? '').trim(),
      credit: parseNumber(row[col.CREDIT]),
      debit: parseNumber(row[col.DEBIT]),
      description: String(row[col.DESCRIPTION] ?? '').trim(),
    });
  }
  return { transactions, headerRow };
}

function getTopNAccounts(
  transactions: Transaction[],
  n: number,
  filters: {
    startAccount: string;
    minSent: number | null;
    minReceived: number | null;
    anchorDate: Date | null;
  }
): AccountSummary[] {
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

type TabType = 'preview' | 'analysis' | 'transactions';

// State for column mapping stored as strings (for controlled inputs)
type ColMappingStr = Record<keyof ColMapping, string>;

/** Convert 0-based column index to Excel letter (0→A, 25→Z, 26→AA, …) */
function colIndexToLetter(index: number): string {
  let letter = '';
  let n = index;
  while (n >= 0) {
    letter = String.fromCharCode(65 + (n % 26)) + letter;
    n = Math.floor(n / 26) - 1;
  }
  return letter;
}

/** Convert Excel column letter to 0-based index (A→0, Z→25, AA→26, …) */
function colLetterToIndex(letter: string): number {
  const upper = letter.trim().toUpperCase();
  if (!upper || !/^[A-Z]+$/.test(upper)) return 0;
  let index = 0;
  for (let i = 0; i < upper.length; i++) {
    index = index * 26 + (upper.charCodeAt(i) - 64);
  }
  return index - 1;
}

function colMappingToStr(m: ColMapping): ColMappingStr {
  return Object.fromEntries(
    Object.entries(m).map(([k, v]) => [k, colIndexToLetter(v as number)])
  ) as ColMappingStr;
}

function colMappingFromStr(m: ColMappingStr): ColMapping {
  return Object.fromEntries(
    Object.entries(m).map(([k, v]) => [k, colLetterToIndex(v)])
  ) as ColMapping;
}

export default function ExcelPreview() {
  const [excelData, setExcelData] = useState<ExcelData | null>(null);
  const [selectedSheet, setSelectedSheet] = useState<number>(0);
  const [rowsToShow, setRowsToShow] = useState<number>(100);
  const [colsToShow, setColsToShow] = useState<number>(50);
  const [activeTab, setActiveTab] = useState<TabType>('preview');
  const [selectedTopAccount, setSelectedTopAccount] = useState<AccountSummary | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Column mapping (user-editable)
  const [colMappingStr, setColMappingStr] = useState<ColMappingStr>(
    colMappingToStr(DEFAULT_COL_MAPPING)
  );
  // Header row override (-1 = auto-detect)
  const [headerRowStr, setHeaderRowStr] = useState<string>('');

  // Analysis filters
  const [topN, setTopN] = useState<number>(10);
  const [filterAccount, setFilterAccount] = useState<string>('');
  const [filterMinSent, setFilterMinSent] = useState<string>('');
  const [filterMinReceived, setFilterMinReceived] = useState<string>('');
  const [filterAnchorDate, setFilterAnchorDate] = useState<string>('');

  const colMapping = useMemo(() => colMappingFromStr(colMappingStr), [colMappingStr]);

  const headerRowOverride = useMemo(() => {
    const n = parseInt(headerRowStr);
    return isNaN(n) ? undefined : n - 1; // user enters 1-based row number
  }, [headerRowStr]);

  const handleColMappingChange = (key: keyof ColMapping, value: string) => {
    setColMappingStr(prev => ({ ...prev, [key]: value }));
  };

  const resetColMapping = () => {
    setColMappingStr(colMappingToStr(DEFAULT_COL_MAPPING));
    setHeaderRowStr('');
  };

  const handleFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const data = event.target?.result;
        const workbook = XLSX.read(data, { type: 'binary' });

        const sheets: SheetData[] = workbook.SheetNames.map((sheetName) => {
          const worksheet = workbook.Sheets[sheetName];
          const jsonData = XLSX.utils.sheet_to_json(worksheet, {
            header: 1,
            defval: '',
            blankrows: true
          });
          return {
            name: sheetName,
            data: jsonData as any[][]
          };
        });

        setExcelData({
          sheets,
          fileName: file.name
        });
        setSelectedSheet(0);
      } catch (error) {
        console.error('Error reading Excel file:', error);
        alert('Lỗi khi đọc tệp Excel. Vui lòng đảm bảo đây là tệp Excel hợp lệ.');
      }
    };

    reader.readAsBinaryString(file);
  };

  const handleUploadClick = () => {
    fileInputRef.current?.click();
  };

  const getCurrentSheetData = () => {
    if (!excelData || !excelData.sheets[selectedSheet]) return [];
    return excelData.sheets[selectedSheet].data;
  };

  const getVisibleData = () => {
    const data = getCurrentSheetData();
    return data.slice(0, rowsToShow).map(row =>
      Array.isArray(row) ? row.slice(0, colsToShow) : []
    );
  };

  const getColumnHeaders = () => {
    const data = getCurrentSheetData();
    if (data.length === 0) return [];

    const maxCols = Math.min(
      Math.max(...data.map(row => Array.isArray(row) ? row.length : 0)),
      colsToShow
    );

    return Array.from({ length: maxCols }, (_, i) => {
      const col = String.fromCharCode(65 + (i % 26));
      const prefix = i >= 26 ? String.fromCharCode(64 + Math.floor(i / 26)) : '';
      return prefix + col;
    });
  };

  // Parse transactions from current sheet using user-defined column mapping
  const { transactions, headerRow: detectedHeaderRow } = useMemo(() => {
    const data = getCurrentSheetData();
    if (data.length === 0) return { transactions: [], headerRow: -1 };
    return parseTransactions(data, colMapping, headerRowOverride);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [excelData, selectedSheet, colMapping, headerRowOverride]);

  // Unique accounts for autocomplete
  const uniqueAccounts = useMemo(() => {
    const set = new Set(transactions.map(t => t.account));
    return Array.from(set).sort();
  }, [transactions]);

  // Top N analysis result
  const topNResult = useMemo(() => {
    if (transactions.length === 0) return [];
    return getTopNAccounts(transactions, topN, {
      startAccount: filterAccount,
      minSent: filterMinSent !== '' ? parseFloat(filterMinSent) : null,
      minReceived: filterMinReceived !== '' ? parseFloat(filterMinReceived) : null,
      anchorDate: filterAnchorDate ? new Date(filterAnchorDate) : null,
    });
  }, [transactions, topN, filterAccount, filterMinSent, filterMinReceived, filterAnchorDate]);

  // Filtered transactions for transaction list tab
  const filteredTransactions = useMemo(() => {
    let filtered = transactions;
    if (filterAccount.trim()) {
      filtered = filtered.filter(t => t.account === filterAccount.trim());
    }
    if (filterMinSent !== '') {
      filtered = filtered.filter(t => t.debit >= parseFloat(filterMinSent));
    }
    if (filterMinReceived !== '') {
      filtered = filtered.filter(t => t.credit >= parseFloat(filterMinReceived));
    }
    if (filterAnchorDate) {
      const anchor = new Date(filterAnchorDate);
      filtered = filtered.filter(t => {
        const d = parseDate(t.dateTime);
        return d ? d >= anchor : false;
      });
    }
    return filtered;
  }, [transactions, filterAccount, filterMinSent, filterMinReceived, filterAnchorDate]);

  // Transactions for the selected top account drill-down (filtered by same analysis filters + counter account)
  const topAccountTransactions = useMemo(() => {
    if (!selectedTopAccount) return [];
    let filtered = transactions;
    if (filterAccount.trim()) {
      filtered = filtered.filter(t => t.account === filterAccount.trim());
    }
    if (filterMinSent !== '') {
      filtered = filtered.filter(t => t.debit >= parseFloat(filterMinSent));
    }
    if (filterMinReceived !== '') {
      filtered = filtered.filter(t => t.credit >= parseFloat(filterMinReceived));
    }
    if (filterAnchorDate) {
      const anchor = new Date(filterAnchorDate);
      filtered = filtered.filter(t => {
        const d = parseDate(t.dateTime);
        return d ? d >= anchor : false;
      });
    }
    return filtered.filter(t => (t.counterAccount || 'UNKNOWN') === selectedTopAccount.account);
  }, [transactions, selectedTopAccount, filterAccount, filterMinSent, filterMinReceived, filterAnchorDate]);

  const visibleData = getVisibleData();
  const columnHeaders = getColumnHeaders();
  const currentSheet = excelData?.sheets[selectedSheet];
  const totalRows = currentSheet?.data.length || 0;
  const totalCols = currentSheet && currentSheet.data.length > 0
    ? Math.max(...currentSheet.data.map(row => Array.isArray(row) ? row.length : 0))
    : 0;

  const autoDetectedHeaderRow = detectedHeaderRow >= 0 ? detectedHeaderRow + 1 : null;

  return (
    <div className="excel-preview-container">
      {/* ── LEFT PANEL ── */}
      <div className="options-panel">
        <h2>Xử lý sao kê</h2>

        {/* File upload */}
        <div className="option-section">
          <h3>Tải tệp lên</h3>
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileUpload}
            accept=".xlsx,.xls,.csv"
            style={{ display: 'none' }}
          />
          <button onClick={handleUploadClick} className="upload-btn">
            Chọn tệp Excel
          </button>
          {excelData && (
            <div className="file-info">
              <p><strong>Tệp:</strong> {excelData.fileName}</p>
            </div>
          )}
        </div>

        {excelData && (
          <>
            {/* ── GROUP: XEM TRƯỚC ── */}
            <div className="option-group-block preview-group">
              <div className="option-group-title">Xem trước</div>

              {/* Sheet selector */}
              <div className="option-section">
                <h3>Chọn trang tính</h3>
                <select
                  value={selectedSheet}
                  onChange={(e) => setSelectedSheet(Number(e.target.value))}
                  className="sheet-select"
                >
                  {excelData.sheets.map((sheet, index) => (
                    <option key={index} value={index}>
                      {sheet.name}
                    </option>
                  ))}
                </select>
                <div className="sheet-info">
                  <p>Tổng số hàng: {totalRows}</p>
                  <p>Tổng số cột: {totalCols}</p>
                  <p>Giao dịch: {transactions.length}</p>
                  {autoDetectedHeaderRow && !headerRowStr && (
                    <p>Hàng tiêu đề (tự động): {autoDetectedHeaderRow}</p>
                  )}
                </div>
              </div>

              {/* Display options */}
              <div className="option-section">
                <h3>Tùy chọn hiển thị</h3>
                <div className="option-group">
                  <label>
                    Số hàng hiển thị:
                    <input
                      type="number"
                      value={rowsToShow}
                      onChange={(e) => setRowsToShow(Math.max(1, Number(e.target.value)))}
                      min="1"
                      max={totalRows}
                    />
                  </label>
                </div>
                <div className="option-group">
                  <label>
                    Số cột hiển thị:
                    <input
                      type="number"
                      value={colsToShow}
                      onChange={(e) => setColsToShow(Math.max(1, Number(e.target.value)))}
                      min="1"
                      max={totalCols}
                    />
                  </label>
                </div>
                <div className="display-info">
                  <p>Đang hiển thị: {Math.min(rowsToShow, totalRows)} × {Math.min(colsToShow, totalCols)}</p>
                </div>
              </div>

              {/* Quick actions */}
              <div className="option-section">
                <h3>Thao tác nhanh</h3>
                <button
                  onClick={() => { setRowsToShow(totalRows); setColsToShow(totalCols); }}
                  className="action-btn"
                >
                  Hiển thị tất cả
                </button>
                <button
                  onClick={() => { setRowsToShow(100); setColsToShow(50); }}
                  className="action-btn"
                >
                  Đặt lại
                </button>
              </div>

              {/* ── ANALYSIS FILTERS ── */}
              <div className="option-section">
                <h3>Bộ lọc giao dịch</h3>

                <div className="option-group">
                  <label>
                    Số tài khoản nguồn:
                    <input
                      list="account-list"
                      type="text"
                      value={filterAccount}
                      onChange={(e) => setFilterAccount(e.target.value)}
                      placeholder="Để trống = tất cả"
                      className="text-input"
                    />
                    <datalist id="account-list">
                      {uniqueAccounts.map(acc => (
                        <option key={acc} value={acc} />
                      ))}
                    </datalist>
                  </label>
                </div>

                <div className="option-group">
                  <label>
                    Tiền ra tối thiểu (VND):
                    <input
                      type="number"
                      value={filterMinSent}
                      onChange={(e) => setFilterMinSent(e.target.value)}
                      placeholder="Không giới hạn"
                      min="0"
                      className="text-input"
                    />
                  </label>
                </div>

                <div className="option-group">
                  <label>
                    Tiền vào tối thiểu (VND):
                    <input
                      type="number"
                      value={filterMinReceived}
                      onChange={(e) => setFilterMinReceived(e.target.value)}
                      placeholder="Không giới hạn"
                      min="0"
                      className="text-input"
                    />
                  </label>
                </div>

                <div className="option-group">
                  <label>
                    Từ ngày:
                    <input
                      type="date"
                      value={filterAnchorDate}
                      onChange={(e) => setFilterAnchorDate(e.target.value)}
                      className="text-input"
                    />
                  </label>
                </div>

                <button
                  className="action-btn analysis-btn"
                  onClick={() => setActiveTab('transactions')}
                >
                  Xem danh sách giao dịch
                </button>
                <button
                  className="action-btn analysis-btn"
                  onClick={() => setActiveTab('analysis')}
                >
                  Xem phân tích Top {topN}
                </button>
              </div>
            </div>

            {/* ── GROUP: PHÂN TÍCH ── */}
            <div className="option-group-block analysis-group">
              <div className="option-group-title">Phân tích</div>

              {/* ── TOP N ── */}
              <div className="option-section">
                <div className="option-group">
                  <label>
                    Top N tài khoản:
                    <input
                      type="number"
                      value={topN}
                      onChange={(e) => setTopN(Math.max(1, Number(e.target.value)))}
                      min="1"
                      max="100"
                      className="text-input"
                    />
                  </label>
                </div>
              </div>

              {/* ── COLUMN MAPPING ── */}
              <div className="option-section">
                <h3>Cấu hình cột dữ liệu</h3>

                <div className="col-mapping-body">
                  <p className="col-mapping-hint">
                    Nhập ký hiệu cột (A, B, C, …). Hàng tiêu đề sẽ được tự động phát hiện hoặc bạn có thể chỉ định bên dưới.
                  </p>

                  <div className="option-group">
                    <label>
                      Hàng tiêu đề (số hàng, bắt đầu từ 1):
                      <input
                        type="number"
                        value={headerRowStr}
                        onChange={(e) => setHeaderRowStr(e.target.value)}
                        placeholder={autoDetectedHeaderRow ? `Tự động: ${autoDetectedHeaderRow}` : 'Tự động'}
                        min="1"
                        className="text-input"
                      />
                    </label>
                  </div>

                  {(Object.keys(DEFAULT_COL_MAPPING) as Array<keyof ColMapping>).map(key => (
                    <div className="option-group col-map-row" key={key}>
                      <label>
                        <span className="col-map-label">{COL_LABELS[key]}</span>
                        <input
                          type="text"
                          value={colMappingStr[key]}
                          onChange={(e) => handleColMappingChange(key, e.target.value.toUpperCase())}
                          placeholder="A"
                          className="text-input col-map-input"
                        />
                      </label>
                    </div>
                  ))}

                  <button className="action-btn reset-btn" onClick={resetColMapping}>
                    Đặt lại mặc định
                  </button>
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      {/* ── RIGHT PANEL ── */}
      <div className="preview-panel">
        {/* Tabs */}
        {excelData && (
          <div className="tab-bar">
            <button
              className={`tab-btn ${activeTab === 'preview' ? 'active' : ''}`}
              onClick={() => { setActiveTab('preview'); setSelectedTopAccount(null); }}
            >
              Xem trước dữ liệu
            </button>
            <button
              className={`tab-btn ${activeTab === 'transactions' ? 'active' : ''}`}
              onClick={() => { setActiveTab('transactions'); setSelectedTopAccount(null); }}
            >
              Giao dịch ({filteredTransactions.length})
            </button>
            <button
              className={`tab-btn ${activeTab === 'analysis' ? 'active' : ''}`}
              onClick={() => { setActiveTab('analysis'); setSelectedTopAccount(null); }}
            >
              Phân tích Top {topN}
            </button>
          </div>
        )}

        {/* ── TAB: PREVIEW ── */}
        {activeTab === 'preview' && (
          <div className="preview-tab-content">
            {!excelData ? (
              <div className="empty-state">
                <p>Chưa có tệp nào. Vui lòng tải lên tệp Excel để xem trước.</p>
              </div>
            ) : (
              <div className="table-container">
                <table className="excel-table">
                  <thead>
                    <tr>
                      <th className="row-header">#</th>
                      {columnHeaders.map((header, index) => (
                        <th key={index}>{header}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {visibleData.map((row, rowIndex) => (
                      <tr key={rowIndex}>
                        <td className="row-header">{rowIndex + 1}</td>
                        {columnHeaders.map((_, colIndex) => (
                          <td key={colIndex}>
                            {row[colIndex] !== undefined && row[colIndex] !== null
                              ? String(row[colIndex])
                              : ''}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ── TAB: TRANSACTIONS ── */}
        {activeTab === 'transactions' && (
          <div className="analysis-panel">
            <div className="analysis-header">
              <h2>
                Danh sách giao dịch
                {filterAccount && <span className="filter-badge">TK: {filterAccount}</span>}
                {filterAnchorDate && <span className="filter-badge">Từ: {filterAnchorDate}</span>}
                {filterMinSent && <span className="filter-badge">Ra ≥ {Number(filterMinSent).toLocaleString('vi-VN')}</span>}
                {filterMinReceived && <span className="filter-badge">Vào ≥ {Number(filterMinReceived).toLocaleString('vi-VN')}</span>}
              </h2>
              <p className="analysis-subtitle">
                Tổng giao dịch: <strong>{transactions.length}</strong> &nbsp;|&nbsp;
                Kết quả lọc: <strong>{filteredTransactions.length}</strong> giao dịch
              </p>
            </div>

            {filteredTransactions.length === 0 ? (
              <div className="empty-state">
                <p>Không có giao dịch phù hợp với bộ lọc hiện tại.</p>
              </div>
            ) : (
              <div className="table-container">
                <table className="excel-table analysis-table">
                  <thead>
                    <tr>
                      <th className="row-header">#</th>
                      <th>Số tài khoản</th>
                      <th>TK đối ứng</th>
                      <th>Tên chủ TK đối ứng</th>
                      <th>Ngân hàng đối ứng</th>
                      <th>Ngày giờ</th>
                      <th className="amount-col">Tiền vào (VND)</th>
                      <th className="amount-col">Tiền ra (VND)</th>
                      <th>Diễn giải</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredTransactions.map((t, idx) => (
                      <tr key={idx}>
                        <td className="row-header">{idx + 1}</td>
                        <td className="account-cell">{t.account}</td>
                        <td className="account-cell">{t.counterAccount || '—'}</td>
                        <td>{t.counterName || '—'}</td>
                        <td>{t.counterBank || '—'}</td>
                        <td>{t.dateTime || '—'}</td>
                        <td className="amount-col credit-cell">
                          {t.credit > 0 ? formatCurrency(t.credit) : '—'}
                        </td>
                        <td className="amount-col debit-cell">
                          {t.debit > 0 ? formatCurrency(t.debit) : '—'}
                        </td>
                        <td className="description-cell">{t.description || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ── TAB: ANALYSIS ── */}
        {activeTab === 'analysis' && !selectedTopAccount && (
          <div className="analysis-panel">
            <div className="analysis-header">
              <h2>
                Top {topN} tài khoản giao dịch nhiều nhất
                {filterAccount && <span className="filter-badge">TK: {filterAccount}</span>}
                {filterAnchorDate && <span className="filter-badge">Từ: {filterAnchorDate}</span>}
                {filterMinSent && <span className="filter-badge">Ra ≥ {Number(filterMinSent).toLocaleString('vi-VN')}</span>}
                {filterMinReceived && <span className="filter-badge">Vào ≥ {Number(filterMinReceived).toLocaleString('vi-VN')}</span>}
              </h2>
              <p className="analysis-subtitle">
                Tổng giao dịch phân tích: <strong>{transactions.length}</strong> &nbsp;|&nbsp;
                Kết quả: <strong>{topNResult.length}</strong> tài khoản
                &nbsp;—&nbsp;<span className="click-hint">Nhấn vào một hàng để xem giao dịch</span>
              </p>
            </div>

            {topNResult.length === 0 ? (
              <div className="empty-state">
                <p>Không có dữ liệu phù hợp với bộ lọc hiện tại.</p>
              </div>
            ) : (
              <div className="table-container">
                <table className="excel-table analysis-table">
                  <thead>
                    <tr>
                      <th className="row-header">#</th>
                      <th>TK đối ứng</th>
                      <th>Tên chủ TK đối ứng</th>
                      <th className="amount-col">Tổng tiền ra (VND)</th>
                      <th className="amount-col">Tổng tiền vào (VND)</th>
                      <th className="amount-col">Tổng giao dịch (VND)</th>
                      <th className="count-col">Số lần GD</th>
                    </tr>
                  </thead>
                  <tbody>
                    {topNResult.map((row, idx) => (
                      <tr
                        key={row.account}
                        className={`clickable-row${idx === 0 ? ' top-row' : ''}`}
                        onClick={() => setSelectedTopAccount(row)}
                        title="Nhấn để xem giao dịch của tài khoản này"
                      >
                        <td className="row-header">{idx + 1}</td>
                        <td className="account-cell">{row.account}</td>
                        <td>{row.name || '—'}</td>
                        <td className="amount-col debit-cell">{formatCurrency(row.totalDebit)}</td>
                        <td className="amount-col credit-cell">{formatCurrency(row.totalCredit)}</td>
                        <td className="amount-col total-cell">{formatCurrency(row.totalAmount)}</td>
                        <td className="count-col">{row.txnCount}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ── TAB: ANALYSIS DRILL-DOWN ── */}
        {activeTab === 'analysis' && selectedTopAccount && (
          <div className="analysis-panel">
            <div className="analysis-header">
              <div className="drilldown-nav">
                <button
                  className="back-btn"
                  onClick={() => setSelectedTopAccount(null)}
                >
                  ← Quay lại Top {topN}
                </button>
              </div>
              <h2>
                Giao dịch với tài khoản&nbsp;
                <span className="account-highlight">{selectedTopAccount.account}</span>
                {selectedTopAccount.name && (
                  <span className="filter-badge">{selectedTopAccount.name}</span>
                )}
              </h2>
              <p className="analysis-subtitle">
                Tổng tiền ra: <strong className="debit-text">{formatCurrency(selectedTopAccount.totalDebit)}</strong>
                &nbsp;|&nbsp;
                Tổng tiền vào: <strong className="credit-text">{formatCurrency(selectedTopAccount.totalCredit)}</strong>
                &nbsp;|&nbsp;
                Số giao dịch: <strong>{topAccountTransactions.length}</strong>
              </p>
            </div>

            {topAccountTransactions.length === 0 ? (
              <div className="empty-state">
                <p>Không có giao dịch nào với tài khoản này.</p>
              </div>
            ) : (
              <div className="table-container">
                <table className="excel-table analysis-table">
                  <thead>
                    <tr>
                      <th className="row-header">#</th>
                      <th>Số tài khoản</th>
                      <th>TK đối ứng</th>
                      <th>Tên chủ TK đối ứng</th>
                      <th>Ngân hàng đối ứng</th>
                      <th>Ngày giờ</th>
                      <th className="amount-col">Tiền vào (VND)</th>
                      <th className="amount-col">Tiền ra (VND)</th>
                      <th>Diễn giải</th>
                    </tr>
                  </thead>
                  <tbody>
                    {topAccountTransactions.map((t, idx) => (
                      <tr key={idx}>
                        <td className="row-header">{idx + 1}</td>
                        <td className="account-cell">{t.account}</td>
                        <td className="account-cell">{t.counterAccount || '—'}</td>
                        <td>{t.counterName || '—'}</td>
                        <td>{t.counterBank || '—'}</td>
                        <td>{t.dateTime || '—'}</td>
                        <td className="amount-col credit-cell">
                          {t.credit > 0 ? formatCurrency(t.credit) : '—'}
                        </td>
                        <td className="amount-col debit-cell">
                          {t.debit > 0 ? formatCurrency(t.debit) : '—'}
                        </td>
                        <td className="description-cell">{t.description || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
