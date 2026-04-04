// ── Tab: raw spreadsheet preview table ──

interface PreviewTabProps {
  hasData: boolean;
  columnHeaders: string[];
  visibleData: any[][];
}

export default function PreviewTab({ hasData, columnHeaders, visibleData }: PreviewTabProps) {
  return (
    <div className="preview-tab-content">
      {!hasData ? (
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
  );
}
