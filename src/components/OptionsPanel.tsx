// ── Left sidebar: file upload + all configuration controls ──

import type { ExcelData, ColMapping, ColMappingStr, TabType } from '../types';
import { DEFAULT_COL_MAPPING, COL_LABELS } from '../types';
import type { ChangeEvent, RefObject } from 'react';

interface OptionsPanelProps {
  // File
  fileInputRef: RefObject<HTMLInputElement | null>;
  onUploadClick: () => void;
  onFileChange: (e: ChangeEvent<HTMLInputElement>) => void;
  excelData: ExcelData | null;

  // Sheet selector
  selectedSheet: number;
  onSheetChange: (index: number) => void;
  totalRows: number;
  totalCols: number;
  transactionCount: number;
  autoDetectedHeaderRow: number | null;
  headerRowStr: string;

  // Display options
  rowsToShow: number;
  onRowsToShowChange: (n: number) => void;
  colsToShow: number;
  onColsToShowChange: (n: number) => void;
  onShowAll: () => void;
  onResetDisplay: () => void;

  // Filters
  uniqueAccounts: string[];
  filterAccount: string;
  onFilterAccountChange: (v: string) => void;
  filterMinSent: string;
  onFilterMinSentChange: (v: string) => void;
  filterMinReceived: string;
  onFilterMinReceivedChange: (v: string) => void;
  filterAnchorDate: string;
  onFilterAnchorDateChange: (v: string) => void;
  onGoToTransactions: () => void;
  onGoToAnalysis: () => void;
  topN: number;

  // Column mapping
  topNValue: number;
  onTopNChange: (n: number) => void;
  colMappingStr: ColMappingStr;
  onColMappingChange: (key: keyof ColMapping, value: string) => void;
  onHeaderRowStrChange: (v: string) => void;
  onResetColMapping: () => void;
}

export default function OptionsPanel({
  fileInputRef,
  onUploadClick,
  onFileChange,
  excelData,
  selectedSheet,
  onSheetChange,
  totalRows,
  totalCols,
  transactionCount,
  autoDetectedHeaderRow,
  headerRowStr,
  rowsToShow,
  onRowsToShowChange,
  colsToShow,
  onColsToShowChange,
  onShowAll,
  onResetDisplay,
  uniqueAccounts,
  filterAccount,
  onFilterAccountChange,
  filterMinSent,
  onFilterMinSentChange,
  filterMinReceived,
  onFilterMinReceivedChange,
  filterAnchorDate,
  onFilterAnchorDateChange,
  onGoToTransactions,
  onGoToAnalysis,
  topN,
  topNValue,
  onTopNChange,
  colMappingStr,
  onColMappingChange,
  onHeaderRowStrChange,
  onResetColMapping,
}: OptionsPanelProps) {
  return (
    <div className="options-panel">
      <h2>Xử lý sao kê</h2>

      {/* ── File upload ── */}
      <div className="option-section">
        <h3>Tải tệp lên</h3>
        <input
          type="file"
          ref={fileInputRef}
          onChange={onFileChange}
          accept=".xlsx,.xls,.csv"
          style={{ display: 'none' }}
        />
        <button onClick={onUploadClick} className="upload-btn">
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
                onChange={(e) => onSheetChange(Number(e.target.value))}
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
                <p>Giao dịch: {transactionCount}</p>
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
                    onChange={(e) => onRowsToShowChange(Math.max(1, Number(e.target.value)))}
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
                    onChange={(e) => onColsToShowChange(Math.max(1, Number(e.target.value)))}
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
              <button onClick={onShowAll} className="action-btn">
                Hiển thị tất cả
              </button>
              <button onClick={onResetDisplay} className="action-btn">
                Đặt lại
              </button>
            </div>

            {/* ── Analysis filters ── */}
            <div className="option-section">
              <h3>Bộ lọc giao dịch</h3>

              <div className="option-group">
                <label>
                  Số tài khoản nguồn:
                  <input
                    list="account-list"
                    type="text"
                    value={filterAccount}
                    onChange={(e) => onFilterAccountChange(e.target.value)}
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
                    onChange={(e) => onFilterMinSentChange(e.target.value)}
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
                    onChange={(e) => onFilterMinReceivedChange(e.target.value)}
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
                    onChange={(e) => onFilterAnchorDateChange(e.target.value)}
                    className="text-input"
                  />
                </label>
              </div>

              <button className="action-btn analysis-btn" onClick={onGoToTransactions}>
                Xem danh sách giao dịch
              </button>
              <button className="action-btn analysis-btn" onClick={onGoToAnalysis}>
                Xem phân tích Top {topN}
              </button>
            </div>
          </div>

          {/* ── GROUP: PHÂN TÍCH ── */}
          <div className="option-group-block analysis-group">
            <div className="option-group-title">Phân tích</div>

            {/* Top N */}
            <div className="option-section">
              <div className="option-group">
                <label>
                  Top N tài khoản:
                  <input
                    type="number"
                    value={topNValue}
                    onChange={(e) => onTopNChange(Math.max(1, Number(e.target.value)))}
                    min="1"
                    max="100"
                    className="text-input"
                  />
                </label>
              </div>
            </div>

            {/* Column mapping */}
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
                      onChange={(e) => onHeaderRowStrChange(e.target.value)}
                      placeholder={autoDetectedHeaderRow ? `Tự động: ${autoDetectedHeaderRow}` : 'Tự động'}
                      min="1"
                      className="text-input"
                    />
                  </label>
                </div>

                {(Object.keys(DEFAULT_COL_MAPPING) as Array<keyof ColMapping>).map(key => {
                  const isMulti = key === 'COUNTER_ACCOUNT' || key === 'COUNTER_NAME';
                  return (
                    <div className="option-group col-map-row" key={key}>
                      <label>
                        <span className="col-map-label">{COL_LABELS[key]}</span>
                        <input
                          type="text"
                          value={colMappingStr[key]}
                          onChange={(e) => onColMappingChange(key, e.target.value.toUpperCase())}
                          placeholder={isMulti ? 'A,B' : 'A'}
                          title={isMulti ? 'Có thể nhập nhiều cột, cách nhau bởi dấu phẩy (VD: J,K). Nếu cột đầu tiên trống sẽ thử cột tiếp theo.' : undefined}
                          className="text-input col-map-input"
                        />
                      </label>
                      {isMulti && (
                        <span className="col-map-hint">Nhiều cột: J,K</span>
                      )}
                    </div>
                  );
                })}

                <button className="action-btn reset-btn" onClick={onResetColMapping}>
                  Đặt lại mặc định
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
