import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { formatCurrency, formatDate, formatInputDate } from '../../utils/formatters';
import { exportToExcel, exportToPDF } from '../../utils/exportUtils';
import ReportFilterBar from '../../components/common/ReportFilterBar';
import { Landmark, RefreshCw } from 'lucide-react';

const BalanceSheetReport = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [startDate, setStartDate] = useState(formatInputDate(new Date('2026-04-01')));
  const [endDate, setEndDate] = useState(formatInputDate(new Date('2027-03-31')));

  const fetchBalanceSheet = async () => {
    try {
      setLoading(true);
      const res = await api.get('/reports/balance-sheet', {
        params: { startDate, endDate, asOfDate: endDate }
      });
      if (res.data) setData(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBalanceSheet();
  }, []);

  const handleExportExcel = () => {
    if (!data) return;
    const rows = [
      ...data.liabilities.items.map(l => ({ 'Side': 'Liabilities', 'Particulars': l.name, 'Group': l.group, 'Amount (₹)': l.amount })),
      { 'Side': 'Liabilities', 'Particulars': 'Net Profit / (Loss) for the period', 'Group': 'Capital', 'Amount (₹)': data.netProfit },
      { 'Side': 'Liabilities', 'Particulars': 'TOTAL LIABILITIES', 'Group': '', 'Amount (₹)': data.liabilities.total },
      ...data.assets.items.map(a => ({ 'Side': 'Assets', 'Particulars': a.name, 'Group': a.group, 'Amount (₹)': a.amount })),
      { 'Side': 'Assets', 'Particulars': 'TOTAL ASSETS', 'Group': '', 'Amount (₹)': data.assets.total }
    ];
    exportToExcel(rows, `Balance_Sheet_${startDate}_to_${endDate}`);
  };

  const handleExportPDF = () => {
    if (!data) return;
    const columns = ['Liabilities', 'Amount (₹)', 'Assets', 'Amount (₹)'];
    const maxLen = Math.max(data.liabilities.items.length + 1, data.assets.items.length);
    const rows = [];

    for (let i = 0; i < maxLen; i++) {
      const l = data.liabilities.items[i];
      const a = data.assets.items[i];
      let lText = l ? `${l.name} (${l.group})` : '';
      let lAmt = l ? formatCurrency(l.amount) : '';

      if (i === data.liabilities.items.length) {
        lText = 'Net Profit for the period';
        lAmt = formatCurrency(data.netProfit);
      }

      const aText = a ? `${a.name} (${a.group})` : '';
      const aAmt = a ? formatCurrency(a.amount) : '';

      rows.push([lText, lAmt, aText, aAmt]);
    }

    rows.push(['TOTAL LIABILITIES', formatCurrency(data.liabilities.total), 'TOTAL ASSETS', formatCurrency(data.assets.total)]);

    exportToPDF({
      title: `Balance Sheet Statement (${formatDate(startDate)} to ${formatDate(endDate)})`,
      columns,
      rows,
      fileName: `Balance_Sheet_${startDate}_to_${endDate}`
    });
  };

  return (
    <div className="space-y-4">
      {/* Title */}
      <div className="no-print bg-white p-4 rounded-2xl border border-slate-200/90 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center space-x-2">
          <div className="p-2 bg-blue-50 text-blue-700 rounded border border-blue-100 shrink-0">
            <Landmark className="w-5 h-5 text-blue-700" />
          </div>
          <div>
            <h1 className="text-sm font-bold text-indigo-950 uppercase tracking-wide">
              Balance Sheet Statement
            </h1>
            <p className="text-[11px] text-gray-500">
              Statutory financial position: Capital & Liabilities vs. Fixed & Current Assets
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-4 text-xs font-mono">
          <div className="bg-blue-50 border border-blue-200 px-3 py-1 rounded">
            <span className="text-gray-600">Total Liabilities: </span>
            <span className="font-bold text-blue-900">{formatCurrency(data?.liabilities?.total)}</span>
          </div>
          <div className="bg-emerald-50 border border-emerald-200 px-3 py-1 rounded">
            <span className="text-gray-600">Total Assets: </span>
            <span className="font-bold text-emerald-800">{formatCurrency(data?.assets?.total)}</span>
          </div>
        </div>
      </div>

      {/* Clean Print Header */}
      <div className="hidden print:block mb-3 text-center border-b-2 border-black pb-2">
        <h2 className="text-base font-bold uppercase tracking-wide">Balance Sheet Statement</h2>
        <div className="text-xs text-gray-700 font-mono">Period: {formatDate(startDate)} to {formatDate(endDate)}</div>
      </div>

      {/* Filter Bar with Date Range (From - To) */}
      <ReportFilterBar
        startDate={startDate}
        setStartDate={setStartDate}
        endDate={endDate}
        setEndDate={setEndDate}
        onApplyFilter={fetchBalanceSheet}
        onPrint={() => window.print()}
        onExportExcel={handleExportExcel}
        onExportPDF={handleExportPDF}
      />

      {/* Tally Style 2-Column Balance Sheet */}
      {loading ? (
        <div className="bg-white p-8 rounded-2xl border border-slate-200/90 shadow-sm text-center text-gray-500 text-xs">
          <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-indigo-600" />
          <span>Generating Balance Sheet...</span>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-x-auto text-xs">
          <div className="min-w-[760px]">
            {/* Header */}
            <div className="grid grid-cols-2 bg-indigo-50/80 border-b border-slate-200 font-bold text-indigo-950">
              <div className="p-2.5 border-r border-slate-200">Liabilities & Capital (₹)</div>
              <div className="p-2.5">Assets (Fixed & Current) (₹)</div>
            </div>

          <div className="grid grid-cols-2 divide-x divide-slate-200">
            {/* Left: Liabilities */}
            <div className="p-4 space-y-4">
              <div className="space-y-2">
                <div className="font-bold text-gray-800 uppercase tracking-wide border-b border-gray-100 pb-1">
                  Capital Account & Reserves
                </div>
                {data?.liabilities?.items
                  ?.filter(i => i.group.includes('Capital'))
                  .map((item, idx) => (
                    <div key={idx} className="flex justify-between pl-3 text-gray-800">
                      <span>{item.name}:</span>
                      <span className="font-mono font-medium">{formatCurrency(item.amount)}</span>
                    </div>
                  ))}

                {/* Net Profit row */}
                <div className="flex justify-between pl-3 font-semibold text-emerald-800 bg-emerald-50/50 p-1.5 rounded">
                  <span>Add: Net Profit for the Year:</span>
                  <span className="font-mono">{formatCurrency(data?.netProfit)}</span>
                </div>
              </div>

              <div className="space-y-2">
                <div className="font-bold text-gray-800 uppercase tracking-wide border-b border-gray-100 pb-1">
                  Current Liabilities & Provisions
                </div>
                {data?.liabilities?.items
                  ?.filter(i => !i.group.includes('Capital'))
                  .map((item, idx) => (
                    <div key={idx} className="flex justify-between pl-3 text-gray-700">
                      <div>
                        <span>{item.name}</span>
                        <span className="text-[10px] text-gray-400 block">[{item.group}]</span>
                      </div>
                      <span className="font-mono font-medium">{formatCurrency(item.amount)}</span>
                    </div>
                  ))}
              </div>
            </div>

            {/* Right: Assets */}
            <div className="p-4 space-y-4">
              <div className="space-y-2">
                <div className="font-bold text-gray-800 uppercase tracking-wide border-b border-gray-100 pb-1">
                  Fixed Assets
                </div>
                {data?.assets?.items
                  ?.filter(i => i.group.includes('Fixed Assets'))
                  .map((item, idx) => (
                    <div key={idx} className="flex justify-between pl-3 text-gray-800">
                      <span>{item.name}:</span>
                      <span className="font-mono font-medium">{formatCurrency(item.amount)}</span>
                    </div>
                  ))}
                {data?.assets?.items?.filter(i => i.group.includes('Fixed Assets')).length === 0 && (
                  <div className="text-[11px] text-gray-400 italic pl-3">No fixed asset ledgers configured</div>
                )}
              </div>

              <div className="space-y-2">
                <div className="font-bold text-gray-800 uppercase tracking-wide border-b border-gray-100 pb-1">
                  Current Assets & Bank / Cash
                </div>
                {data?.assets?.items
                  ?.filter(i => !i.group.includes('Fixed Assets'))
                  .map((item, idx) => (
                    <div key={idx} className="flex justify-between pl-3 text-gray-700">
                      <div>
                        <span>{item.name}</span>
                        <span className="text-[10px] text-gray-400 block">[{item.group}]</span>
                      </div>
                      <span className="font-mono font-medium">{formatCurrency(item.amount)}</span>
                    </div>
                  ))}
              </div>
            </div>
          </div>

          {/* Footer Grand Totals */}
          <div className="grid grid-cols-2 divide-x divide-slate-200 bg-indigo-50/80 border-t-2 border-slate-200 font-bold text-sm">
            <div className="p-3 flex justify-between items-center text-indigo-950">
              <span className="uppercase tracking-wider">Total Liabilities:</span>
              <span className="font-mono">{formatCurrency(data?.liabilities?.total)}</span>
            </div>
            <div className="p-3 flex justify-between items-center text-indigo-950">
              <span className="uppercase tracking-wider">Total Assets:</span>
              <span className="font-mono">{formatCurrency(data?.assets?.total)}</span>
            </div>
          </div>
        </div>
      </div>
      )}
    </div>
  );
};

export default BalanceSheetReport;
