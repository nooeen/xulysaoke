// ── Tab: Top N counter-account analysis table ──

import type { AccountSummary } from '../types';
import { formatCurrency } from '../utils';

interface AnalysisTabProps {
  topN: number;
  topNResult: AccountSummary[];
  totalTransactions: number;
  filterAccount: string;
  filterAnchorDate: string;
  filterMinSent: string;
  filterMinReceived: string;
  onSelectAccount: (account: AccountSummary) => void;
}

export default function AnalysisTab({
  topN,
  topNResult,
  totalTransactions,
  filterAccount,
  filterAnchorDate,
  filterMinSent,
  filterMinReceived,
  onSelectAccount,
}: AnalysisTabProps) {
  return (
    <div className="analysis-panel">
      <div className="analysis-header">
        <h2>
          Top {topN} tài khoản giao dịch nhiều nhất
          {filterAccount && <span className="filter-badge">TK: {filterAccount}</span>}
          {filterAnchorDate && <span className="filter-badge">Từ: {filterAnchorDate}</span>}
          {filterMinSent && (
            <span className="filter-badge">Ra ≥ {Number(filterMinSent).toLocaleString('vi-VN')}</span>
          )}
          {filterMinReceived && (
            <span className="filter-badge">Vào ≥ {Number(filterMinReceived).toLocaleString('vi-VN')}</span>
          )}
        </h2>
        <p className="analysis-subtitle">
          Tổng giao dịch phân tích: <strong>{totalTransactions}</strong> &nbsp;|&nbsp;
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
                  onClick={() => onSelectAccount(row)}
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
  );
}
