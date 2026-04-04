// ── Tab: drill-down transactions for a selected top account ──

import type { AccountSummary, Transaction } from '../types';
import { formatCurrency } from '../utils';

interface DrillDownTabProps {
  topN: number;
  selectedAccount: AccountSummary;
  topAccountTransactions: Transaction[];
  onBack: () => void;
}

export default function DrillDownTab({
  topN,
  selectedAccount,
  topAccountTransactions,
  onBack,
}: DrillDownTabProps) {
  return (
    <div className="analysis-panel">
      <div className="analysis-header">
        <div className="drilldown-nav">
          <button className="back-btn" onClick={onBack}>
            ← Quay lại Top {topN}
          </button>
        </div>
        <h2>
          Giao dịch với tài khoản&nbsp;
          <span className="account-highlight">{selectedAccount.account}</span>
          {selectedAccount.name && (
            <span className="filter-badge">{selectedAccount.name}</span>
          )}
        </h2>
        <p className="analysis-subtitle">
          Tổng tiền ra:{' '}
          <strong className="debit-text">{formatCurrency(selectedAccount.totalDebit)}</strong>
          &nbsp;|&nbsp;
          Tổng tiền vào:{' '}
          <strong className="credit-text">{formatCurrency(selectedAccount.totalCredit)}</strong>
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
  );
}
