// ── Main hook encapsulating all ExcelPreview state & derived data ──

import { useState, useRef, useMemo, type ChangeEvent } from 'react';
import * as XLSX from 'xlsx';

import type {
  ExcelData,
  SheetData,
  ColMapping,
  ColMappingStr,
  AccountSummary,
  TabType,
} from '../types';
import { DEFAULT_COL_MAPPING } from '../types';
import {
  colMappingToStr,
  colMappingFromStr,
  defaultColMappingStr,
  parseTransactions,
  applyTransactionFilters,
  getTopNAccounts,
  getVisibleData,
  getColumnHeaders,
  parseDate,
} from '../utils';

export function useExcelPreview() {
  // ── File / sheet state ──
  const [excelData, setExcelData] = useState<ExcelData | null>(null);
  const [selectedSheet, setSelectedSheet] = useState<number>(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // ── Preview display state ──
  const [rowsToShow, setRowsToShow] = useState<number>(100);
  const [colsToShow, setColsToShow] = useState<number>(50);

  // ── Tab / drill-down state ──
  const [activeTab, setActiveTab] = useState<TabType>('preview');
  const [selectedTopAccount, setSelectedTopAccount] = useState<AccountSummary | null>(null);

  // ── Column mapping (user-editable, stored as letter strings) ──
  const [colMappingStr, setColMappingStr] = useState<ColMappingStr>(defaultColMappingStr());

  // ── Header row override (empty = auto-detect) ──
  const [headerRowStr, setHeaderRowStr] = useState<string>('');

  // ── Analysis filter state ──
  const [topN, setTopN] = useState<number>(10);
  const [filterAccount, setFilterAccount] = useState<string>('');
  const [filterMinSent, setFilterMinSent] = useState<string>('');
  const [filterMinReceived, setFilterMinReceived] = useState<string>('');
  const [filterAnchorDate, setFilterAnchorDate] = useState<string>('');

  // ── Derived: parsed column mapping ──
  const colMapping = useMemo(() => colMappingFromStr(colMappingStr), [colMappingStr]);

  // ── Derived: header row override (0-based) ──
  const headerRowOverride = useMemo(() => {
    const n = parseInt(headerRowStr);
    return isNaN(n) ? undefined : n - 1; // user enters 1-based row number
  }, [headerRowStr]);

  // ── Derived: current sheet raw data ──
  const currentSheetData = useMemo<any[][]>(() => {
    if (!excelData || !excelData.sheets[selectedSheet]) return [];
    return excelData.sheets[selectedSheet].data;
  }, [excelData, selectedSheet]);

  // ── Derived: parsed transactions ──
  const { transactions, headerRow: detectedHeaderRow } = useMemo(() => {
    if (currentSheetData.length === 0) return { transactions: [], headerRow: -1 };
    return parseTransactions(currentSheetData, colMapping, headerRowOverride);
  }, [currentSheetData, colMapping, headerRowOverride]);

  // ── Derived: unique accounts for autocomplete ──
  const uniqueAccounts = useMemo(() => {
    const set = new Set(transactions.map(t => t.account));
    return Array.from(set).sort();
  }, [transactions]);

  // ── Shared filter object ──
  const analysisFilters = useMemo(() => ({
    startAccount: filterAccount,
    minSent: filterMinSent !== '' ? parseFloat(filterMinSent) : null,
    minReceived: filterMinReceived !== '' ? parseFloat(filterMinReceived) : null,
    anchorDate: filterAnchorDate ? new Date(filterAnchorDate) : null,
  }), [filterAccount, filterMinSent, filterMinReceived, filterAnchorDate]);

  // ── Derived: top N analysis result ──
  const topNResult = useMemo(() => {
    if (transactions.length === 0) return [];
    return getTopNAccounts(transactions, topN, analysisFilters);
  }, [transactions, topN, analysisFilters]);

  // ── Derived: filtered transactions for transaction list tab ──
  const filteredTransactions = useMemo(() => {
    return applyTransactionFilters(transactions, analysisFilters);
  }, [transactions, analysisFilters]);

  // ── Derived: drill-down transactions for selected top account ──
  const topAccountTransactions = useMemo(() => {
    if (!selectedTopAccount) return [];
    const filtered = applyTransactionFilters(transactions, analysisFilters);
    return filtered.filter(
      t => (t.counterAccount || 'UNKNOWN') === selectedTopAccount.account
    );
  }, [transactions, selectedTopAccount, analysisFilters]);

  // ── Derived: preview table data ──
  const visibleData = useMemo(
    () => getVisibleData(currentSheetData, rowsToShow, colsToShow),
    [currentSheetData, rowsToShow, colsToShow]
  );

  const columnHeaders = useMemo(
    () => getColumnHeaders(currentSheetData, colsToShow),
    [currentSheetData, colsToShow]
  );

  // ── Derived: sheet stats ──
  const currentSheet = excelData?.sheets[selectedSheet];
  const totalRows = currentSheet?.data.length ?? 0;
  const totalCols =
    currentSheet && currentSheet.data.length > 0
      ? Math.max(...currentSheet.data.map(row => (Array.isArray(row) ? row.length : 0)))
      : 0;

  const autoDetectedHeaderRow = detectedHeaderRow >= 0 ? detectedHeaderRow + 1 : null;

  // ── Handlers ──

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
            blankrows: true,
          });
          return { name: sheetName, data: jsonData as any[][] };
        });

        setExcelData({ sheets, fileName: file.name });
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

  const handleColMappingChange = (key: keyof ColMapping, value: string) => {
    setColMappingStr(prev => ({ ...prev, [key]: value }));
  };

  const resetColMapping = () => {
    setColMappingStr(colMappingToStr(DEFAULT_COL_MAPPING));
    setHeaderRowStr('');
  };

  const handleTabChange = (tab: TabType) => {
    setActiveTab(tab);
    setSelectedTopAccount(null);
  };

  return {
    // State
    excelData,
    selectedSheet,
    setSelectedSheet,
    rowsToShow,
    setRowsToShow,
    colsToShow,
    setColsToShow,
    activeTab,
    setActiveTab: handleTabChange,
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
    colMapping,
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
  };
}
