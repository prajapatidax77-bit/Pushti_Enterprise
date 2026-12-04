import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { formatCurrency, formatDate, formatInputDate } from '../../utils/formatters';
import { exportToExcel, exportToPDF } from '../../utils/exportUtils';
import ReportFilterBar from '../../components/common/ReportFilterBar';
import { TrendingUp, RefreshCw } from 'lucide-react';

const ProfitLossReport = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [startDate, setStartDate] = useState(formatInputDate(new Date('2026-04-01')));
  const [endDate, setEndDate] = useState(formatInputDate(new Date('2027-03-31')));

  const fetchReport = async () => {
    try {
      setLoading(true);
      const res = await api.get('/reports/profit-loss', {
        params: { startDate, endDate }
      });
      if (res.data) setData(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReport();
  }, []);

  const handleExportExcel = () => {
    if (!data) return;
    const rows = [
      { 'Component': 'Sales Turnover', 'Amount (₹)': data.sales?.total },
      { 'Component': 'Direct Incomes', 'Amount (₹)': data.directIncome?.total },
      { 'Component': 'Cost of Purchases', 'Amount (₹)': -data.purchases?.total },
      { 'Component': 'Direct Expenses', 'Amount (₹)': -data.directExpense?.total },
      { 'Component': 'GROSS PROFIT', 'Amount (₹)': data.grossProfit },
      { 'Component': 'Indirect Incomes', 'Amount (₹)': data.indirectIncome?.total },
      { 'Component': 'Indirect Expenses', 'Amount (₹)': -data.indirectExpense?.total },
      { 'Component': 'NET PROFIT / (LOSS)', 'Amount (₹)': data.netProfit }
    ];
    exportToExcel(rows, 'Profit_And_Loss_Statement');
  };

  const handleExportPDF = () => {
    if (!data) return;
    const columns = ['Trading & P&L Heads', 'Amount (₹)'];
    const rows = [
      ['Sales Turnover', formatCurrency(data.sales?.total)],
      ['Direct Incomes', formatCurrency(data.directIncome?.total)],
      ['Cost of Purchases', formatCurrency(data.purchases?.total)],
      ['Direct Expenses', formatCurrency(data.directExpense?.total)],
      ['GROSS PROFIT', formatCurrency(data.grossProfit)],
      ['Indirect Incomes', formatCurrency(data.indirectIncome?.total)],
      ['Indirect Expenses', formatCurrency(data.indirectExpense?.total)],
      ['NET PROFIT', formatCurrency(data.netProfit)]
    ];
    exportToPDF({
      title: `Trading and Profit & Loss Statement (${formatDate(startDate)} to ${formatDate(endDate)})`,
      columns,
      rows,
      fileName: 'Profit_And_Loss_Statement'
    });
  };

  return (
    <div className="space-y-4">
      {/* Title */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center space-x-2">
          <div className="p-2 bg-emerald-50 text-emerald-700 rounded border border-emerald-100 shrink-0">
            <TrendingUp className="w-5 h-5 text-emerald-600" />
          </div>
          <div>
            <h1 className="text-sm font-bold text-indigo-950 uppercase tracking-wide">
              Trading and Profit & Loss Statement
            </h1>
            <p className="text-[11px] text-gray-500">
              Statutory financial statement showing Gross Profit and Net Profit/Loss
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-4 text-xs font-mono">
          <div className="bg-blue-50 border border-blue-200 px-3 py-1 rounded">
            <span className="text-gray-600">Gross Profit: </span>
            <span className="font-bold text-blue-900">{formatCurrency(data?.grossProfit)}</span>
          </div>
          <div className="bg-emerald-50 border border-emerald-200 px-3 py-1 rounded">
            <span className="text-gray-600">Net Profit: </span>
            <span className="font-bold text-emerald-800 text-sm">{formatCurrency(data?.netProfit)}</span>
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <ReportFilterBar
        startDate={startDate}
        setStartDate={setStartDate}
        endDate={endDate}
        setEndDate={setEndDate}
        onApplyFilter={fetchReport}
        onPrint={() => window.print()}
        onExportExcel={handleExportExcel}
        onExportPDF={handleExportPDF}
      />

      {/* Tally Style 2-Column Trading & P&L Statement */}
      {loading ? (
        <div className="bg-white p-8 rounded-2xl border border-slate-200/90 shadow-sm text-center text-gray-500 text-xs">
          <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-indigo-600" />
          <span>Calculating Profit & Loss Statement...</span>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-x-auto text-xs">
          <div className="min-w-[760px]">
            {/* Header */}
            <div className="grid grid-cols-2 bg-indigo-50/80 border-b border-slate-200 font-bold text-indigo-950">
              <div className="p-2.5 border-r border-slate-200">Particulars (Expenses / Debits)</div>
              <div className="p-2.5">Particulars (Incomes / Credits)</div>
            </div>

          {/* Section 1: Trading Account */}
          <div className="grid grid-cols-2 divide-x divide-slate-200 border-b-2 border-gray-400">
            {/* Left: Purchases & Direct Expenses */}
            <div className="p-4 space-y-3">
              <div className="font-bold text-gray-800 uppercase tracking-wide border-b border-gray-100 pb-1">
                To Purchases & Direct Costs
              </div>

              <div className="space-y-1">
                <div className="flex justify-between font-semibold text-gray-800">
                  <span>Purchase Accounts:</span>
                  <span className="font-mono">{formatCurrency(data?.purchases?.total)}</span>
                </div>
                {data?.purchases?.items?.map((item, i) => (
                  <div key={i} className="flex justify-between text-gray-500 text-[11px] pl-3">
                    <span>&bull; {item.name}</span>
                    <span className="font-mono">{formatCurrency(item.amount)}</span>
                  </div>
                ))}
              </div>

              <div className="space-y-1">
                <div className="flex justify-between font-semibold text-gray-800">
                  <span>Direct Expenses:</span>
                  <span className="font-mono">{formatCurrency(data?.directExpense?.total)}</span>
                </div>
                {data?.directExpense?.items?.map((item, i) => (
                  <div key={i} className="flex justify-between text-gray-500 text-[11px] pl-3">
                    <span>&bull; {item.name}</span>
                    <span className="font-mono">{formatCurrency(item.amount)}</span>
                  </div>
                ))}
              </div>

              {/* Gross Profit Carried Down */}
              <div className="pt-4 border-t border-gray-200 flex justify-between font-bold text-blue-900 bg-blue-50/50 p-2 rounded">
                <span>To Gross Profit c/d:</span>
                <span className="font-mono">{formatCurrency(data?.grossProfit)}</span>
              </div>
            </div>

            {/* Right: Sales & Direct Incomes */}
            <div className="p-4 space-y-3">
              <div className="font-bold text-gray-800 uppercase tracking-wide border-b border-gray-100 pb-1">
                By Sales & Revenues
              </div>

              <div className="space-y-1">
                <div className="flex justify-between font-semibold text-gray-800">
                  <span>Sales Accounts (Turnover):</span>
                  <span className="font-mono">{formatCurrency(data?.sales?.total)}</span>
                </div>
                {data?.sales?.items?.map((item, i) => (
                  <div key={i} className="flex justify-between text-gray-500 text-[11px] pl-3">
                    <span>&bull; {item.name}</span>
                    <span className="font-mono">{formatCurrency(item.amount)}</span>
                  </div>
                ))}
              </div>

              <div className="space-y-1">
                <div className="flex justify-between font-semibold text-gray-800">
                  <span>Direct Incomes:</span>
                  <span className="font-mono">{formatCurrency(data?.directIncome?.total)}</span>
                </div>
                {data?.directIncome?.items?.map((item, i) => (
                  <div key={i} className="flex justify-between text-gray-500 text-[11px] pl-3">
                    <span>&bull; {item.name}</span>
                    <span className="font-mono">{formatCurrency(item.amount)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Section 2: Profit & Loss Account */}
          <div className="grid grid-cols-2 divide-x divide-slate-200">
            {/* Left: Indirect Expenses & Net Profit */}
            <div className="p-4 space-y-3">
              <div className="font-bold text-gray-800 uppercase tracking-wide border-b border-gray-100 pb-1">
                To Indirect Expenses
              </div>

              <div className="space-y-1">
                <div className="flex justify-between font-semibold text-gray-800">
                  <span>Operating & Admin Expenses:</span>
                  <span className="font-mono">{formatCurrency(data?.indirectExpense?.total)}</span>
                </div>
                {data?.indirectExpense?.items?.map((item, i) => (
                  <div key={i} className="flex justify-between text-gray-600 text-[11px] pl-3">
                    <span>&bull; {item.name}</span>
                    <span className="font-mono">{formatCurrency(item.amount)}</span>
                  </div>
                ))}
              </div>

              {/* Net Profit Transfer to Capital */}
              <div className="pt-6 border-t border-gray-200 flex justify-between font-bold text-emerald-900 bg-emerald-50 p-2.5 rounded text-sm">
                <span>To Net Profit Transferred to Capital:</span>
                <span className="font-mono">{formatCurrency(data?.netProfit)}</span>
              </div>
            </div>

            {/* Right: Gross Profit b/d & Indirect Incomes */}
            <div className="p-4 space-y-3">
              <div className="font-bold text-gray-800 uppercase tracking-wide border-b border-gray-100 pb-1">
                By Incomes & Receipts
              </div>

              <div className="flex justify-between font-bold text-blue-900 bg-blue-50/50 p-2 rounded">
                <span>By Gross Profit b/d:</span>
                <span className="font-mono">{formatCurrency(data?.grossProfit)}</span>
              </div>

              <div className="space-y-1">
                <div className="flex justify-between font-semibold text-gray-800">
                  <span>Indirect Incomes:</span>
                  <span className="font-mono">{formatCurrency(data?.indirectIncome?.total)}</span>
                </div>
                {data?.indirectIncome?.items?.map((item, i) => (
                  <div key={i} className="flex justify-between text-gray-600 text-[11px] pl-3">
                    <span>&bull; {item.name}</span>
                    <span className="font-mono">{formatCurrency(item.amount)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
      )}
    </div>
  );
};

export default ProfitLossReport;
