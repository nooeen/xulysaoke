// ── App – thin orchestrator ──
// Composes the hook + sub-components; contains no business logic of its own.

import './App.css';
import { useExcelPreview } from './hooks/useExcelPreview';
import OptionsPanel from './components/OptionsPanel';
import PreviewTab from './components/PreviewTab';
import TransactionsTab from './components/TransactionsTab';
import AnalysisTab from './components/AnalysisTab';
import DrillDownTab from './components/DrillDownTab';

function App() {
  const {
    // State
    excelData,
    selectedSheet,
    setSelectedSheet,
    rowsToShow,
    setRowsToShow,
    colsToShow,
    setColsToShow,
    activeTab,
    setActiveTab,
    selectedTopAccount,
    setSelectedTopAccount,
    fileInputRef,
    colMappingStr,
    headerRowStr,
    setHeaderRowStr,
    topN,
    setTopN,
    filterAccount,
    setFilterAccount,
    filterMinSent,
    setFilterMinSent,
    filterMinReceived,
    setFilterMinReceived,
    filterAnchorDate,
    setFilterAnchorDate,

    // Derived
    transactions,
    uniqueAccounts,
    topNResult,
    filteredTransactions,
    topAccountTransactions,
    visibleData,
    columnHeaders,
    totalRows,
    totalCols,
    autoDetectedHeaderRow,

    // Handlers
    handleFileUpload,
    handleUploadClick,
    handleColMappingChange,
    resetColMapping,
  } = useExcelPreview();

  return (
    <div className="excel-preview-container">
      {/* ── LEFT PANEL ── */}
      <OptionsPanel
        fileInputRef={fileInputRef}
        onUploadClick={handleUploadClick}
        onFileChange={handleFileUpload}
        excelData={excelData}
        selectedSheet={selectedSheet}
        onSheetChange={setSelectedSheet}
        totalRows={totalRows}
        totalCols={totalCols}
        transactionCount={transactions.length}
        autoDetectedHeaderRow={autoDetectedHeaderRow}
        headerRowStr={headerRowStr}
        rowsToShow={rowsToShow}
        onRowsToShowChange={setRowsToShow}
        colsToShow={colsToShow}
        onColsToShowChange={setColsToShow}
        onShowAll={() => { setRowsToShow(totalRows); setColsToShow(totalCols); }}
        onResetDisplay={() => { setRowsToShow(100); setColsToShow(50); }}
        uniqueAccounts={uniqueAccounts}
        filterAccount={filterAccount}
        onFilterAccountChange={setFilterAccount}
        filterMinSent={filterMinSent}
        onFilterMinSentChange={setFilterMinSent}
        filterMinReceived={filterMinReceived}
        onFilterMinReceivedChange={setFilterMinReceived}
        filterAnchorDate={filterAnchorDate}
        onFilterAnchorDateChange={setFilterAnchorDate}
        onGoToTransactions={() => setActiveTab('transactions')}
        onGoToAnalysis={() => setActiveTab('analysis')}
        topN={topN}
        topNValue={topN}
        onTopNChange={setTopN}
        colMappingStr={colMappingStr}
        onColMappingChange={handleColMappingChange}
        onHeaderRowStrChange={setHeaderRowStr}
        onResetColMapping={resetColMapping}
      />

      {/* ── RIGHT PANEL ── */}
      <div className="preview-panel">
        {/* Tab bar */}
        {excelData && (
          <div className="tab-bar">
            <button
              className={`tab-btn ${activeTab === 'preview' ? 'active' : ''}`}
              onClick={() => setActiveTab('preview')}
            >
              Xem trước dữ liệu
            </button>
            <button
              className={`tab-btn ${activeTab === 'transactions' ? 'active' : ''}`}
              onClick={() => setActiveTab('transactions')}
            >
              Giao dịch ({filteredTransactions.length})
            </button>
            <button
              className={`tab-btn ${activeTab === 'analysis' ? 'active' : ''}`}
              onClick={() => setActiveTab('analysis')}
            >
              Phân tích Top {topN}
            </button>
          </div>
        )}

        {/* ── TAB: PREVIEW ── */}
        {activeTab === 'preview' && (
          <PreviewTab
            hasData={!!excelData}
            columnHeaders={columnHeaders}
            visibleData={visibleData}
          />
        )}

        {/* ── TAB: TRANSACTIONS ── */}
        {activeTab === 'transactions' && (
          <TransactionsTab
            transactions={transactions}
            filteredTransactions={filteredTransactions}
            filterAccount={filterAccount}
            filterAnchorDate={filterAnchorDate}
            filterMinSent={filterMinSent}
            filterMinReceived={filterMinReceived}
          />
        )}

        {/* ── TAB: ANALYSIS (top N list) ── */}
        {activeTab === 'analysis' && !selectedTopAccount && (
          <AnalysisTab
            topN={topN}
            topNResult={topNResult}
            totalTransactions={transactions.length}
            filterAccount={filterAccount}
            filterAnchorDate={filterAnchorDate}
            filterMinSent={filterMinSent}
            filterMinReceived={filterMinReceived}
            onSelectAccount={setSelectedTopAccount}
          />
        )}

        {/* ── TAB: ANALYSIS DRILL-DOWN ── */}
        {activeTab === 'analysis' && selectedTopAccount && (
          <DrillDownTab
            topN={topN}
            selectedAccount={selectedTopAccount}
            topAccountTransactions={topAccountTransactions}
            onBack={() => setSelectedTopAccount(null)}
          />
        )}
      </div>
    </div>
  );
}

export default App;
