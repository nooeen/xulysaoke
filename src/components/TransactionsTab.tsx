// ── Tab: filtered transaction list ──

import type { Transaction } from '../types';
import { formatCurrency } from '../utils';

interface TransactionsTabProps {
  transactions: Transaction[];
  filteredTransactions: Transaction[];
  filterAccount: string;
  filterAnchorDate: string;
  filterMinSent: string;
  filterMinReceived: string;
}

export default function TransactionsTab({
  transactions,
  filteredTransactions,
  filterAccount,
  filterAnchorDate,
  filterMinSent,
  filterMinReceived,
}: TransactionsTabProps) {
  const totalCredit = filteredTransactions.reduce((sum, t) => sum + (t.credit || 0), 0);
  const totalDebit = filteredTransactions.reduce((sum, t) => sum + (t.debit || 0), 0);

  return (
    <div className="analysis-panel">
      <div className="analysis-header">
        <h2>
          Danh sách giao dịch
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
          Tổng giao dịch: <strong>{transactions.length}</strong> &nbsp;|&nbsp;
          Kết quả lọc: <strong>{filteredTransactions.length}</strong> giao dịch &nbsp;|&nbsp;
          Tiền vào: <strong className="credit-cell">{formatCurrency(totalCredit)}</strong> &nbsp;|&nbsp;
          Tiền ra: <strong className="debit-cell">{formatCurrency(totalDebit)}</strong>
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
            <tfoot>
              <tr className="totals-row">
                <td className="row-header" colSpan={6} style={{ textAlign: 'right', fontWeight: 700 }}>
                  Tổng cộng
                </td>
                <td className="amount-col credit-cell" style={{ fontWeight: 700 }}>
                  {formatCurrency(totalCredit)}
                </td>
                <td className="amount-col debit-cell" style={{ fontWeight: 700 }}>
                  {formatCurrency(totalDebit)}
                </td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
}
