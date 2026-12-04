import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { formatCurrency, formatDate, formatInputDate } from '../../utils/formatters';
import { exportToExcel, exportToPDF } from '../../utils/exportUtils';
import { Scale, FileSpreadsheet, FileText, Printer, Calendar, RefreshCw, CheckCircle2 } from 'lucide-react';

const TrialBalanceReport = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [asOfDate, setAsOfDate] = useState(formatInputDate(new Date('2027-03-31')));
  const [search, setSearch] = useState('');

  const fetchTrialBalance = async () => {
    try {
      setLoading(true);
      const res = await api.get('/reports/trial-balance', {
        params: { asOfDate }
      });
      if (res.data) setData(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTrialBalance();
  }, [asOfDate]);

  const filteredRecords = data?.records?.filter(r => {
    if (!search) return true;
    const s = search.toLowerCase();
    return (
      r.ledgerName?.toLowerCase().includes(s) ||
      r.groupName?.toLowerCase().includes(s)
    );
  }) || [];

  const handleExportExcel = () => {
    const rows = filteredRecords.map(r => ({
      'Ledger Name': r.ledgerName,
      'Account Group': r.groupName,
      'Nature': r.nature,
      'Opening Balance': `${r.openingBalance} ${r.openingType}`,
      'Debit Transactions (₹)': r.transactionsDebit,
      'Credit Transactions (₹)': r.transactionsCredit,
      'Closing Debit (₹)': r.closingDebit,
      'Closing Credit (₹)': r.closingCredit
    }));
    exportToExcel(rows, 'Trial_Balance_Report');
  };

  const handleExportPDF = () => {
    const columns = ['Ledger / Account', 'Group', 'Transactions Dr', 'Transactions Cr', 'Closing Dr (₹)', 'Closing Cr (₹)'];
    const rows = filteredRecords.map(r => [
      r.ledgerName,
      r.groupName,
      formatCurrency(r.transactionsDebit),
      formatCurrency(r.transactionsCredit),
      r.closingDebit > 0 ? formatCurrency(r.closingDebit) : '-',
      r.closingCredit > 0 ? formatCurrency(r.closingCredit) : '-'
    ]);
    exportToPDF({
      title: `Trial Balance (As on ${formatDate(asOfDate)})`,
      columns,
      rows,
      fileName: 'Trial_Balance_Report'
    });
  };

  return (
    <div className="space-y-4">
      {/* Title */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center space-x-2">
          <div className="p-2 bg-indigo-50 text-indigo-700 rounded border border-indigo-100 shrink-0">
            <Scale className="w-5 h-5 text-indigo-600" />
          </div>
          <div>
            <h1 className="text-sm font-bold text-indigo-950 uppercase tracking-wide">
              Trial Balance Statement
            </h1>
            <p className="text-[11px] text-gray-500">
              Double-entry mathematical verification of all ledger debit and credit balances
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center space-x-1.5 text-xs bg-gray-50 border border-gray-300 px-2.5 py-1 rounded">
            <Calendar className="w-3.5 h-3.5 text-indigo-600" />
            <span className="font-semibold text-gray-700">As of Date:</span>
            <input
              type="date"
              value={asOfDate}
              onChange={(e) => setAsOfDate(e.target.value)}
              className="bg-transparent font-medium text-gray-800 outline-none cursor-pointer"
            />
          </div>

          <button
            onClick={() => window.print()}
            className="border border-gray-300 bg-white hover:bg-gray-50 text-gray-700 px-2.5 py-1 rounded text-xs font-semibold flex items-center space-x-1 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print</span>
          </button>
          <button
            onClick={handleExportPDF}
            className="border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-700 px-2.5 py-1 rounded text-xs font-semibold flex items-center space-x-1 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>PDF</span>
          </button>
          <button
            onClick={handleExportExcel}
            className="border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 px-2.5 py-1 rounded text-xs font-semibold flex items-center space-x-1 cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Excel</span>
          </button>
        </div>
      </div>

      {/* Summary KPI Strip */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs font-mono">
        <div className="flex items-center space-x-4">
          <div>
            <span className="text-gray-500 text-[10px] uppercase font-sans block">Total Debit Balances</span>
            <span className="font-bold text-blue-900 text-sm">{formatCurrency(data?.grandTotalDebit)}</span>
          </div>
          <div>
            <span className="text-gray-500 text-[10px] uppercase font-sans block">Total Credit Balances</span>
            <span className="font-bold text-blue-900 text-sm">{formatCurrency(data?.grandTotalCredit)}</span>
          </div>
        </div>

        <div>
          {data?.difference === 0 ? (
            <div className="flex items-center space-x-1.5 text-emerald-700 font-bold bg-emerald-50 px-3 py-1 rounded border border-emerald-200">
              <CheckCircle2 className="w-4 h-4" />
              <span>Trial Balance Reconciled (Difference: ₹ 0.00)</span>
            </div>
          ) : (
            <div className="text-xs font-bold text-red-700 bg-red-50 px-3 py-1 rounded border border-red-200">
              Difference in Opening/Ledgers: {formatCurrency(data?.difference)}
            </div>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="tally-table w-full min-w-[700px]">
            <thead>
              <tr>
                <th className="w-10">#</th>
                <th>Particulars / Ledger Account</th>
                <th className="w-44">Under Account Group</th>
                <th className="w-24">Nature</th>
                <th className="w-28 text-right">Transactions Dr</th>
                <th className="w-28 text-right">Transactions Cr</th>
                <th className="w-32 text-right">Closing Debit (₹)</th>
                <th className="w-32 text-right">Closing Credit (₹)</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="8" className="text-center py-6 text-gray-500">
                    <RefreshCw className="w-4 h-4 animate-spin inline mr-1 text-indigo-600" />
                    Generating Trial Balance...
                  </td>
                </tr>
              ) : filteredRecords.length > 0 ? (
                filteredRecords.map((r, idx) => (
                  <tr key={idx}>
                    <td className="text-center text-gray-500 font-mono">{idx + 1}</td>
                    <td className="font-bold text-indigo-950">{r.ledgerName}</td>
                    <td className="text-gray-700 font-medium">{r.groupName}</td>
                    <td>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-gray-100 text-gray-700 font-semibold border border-gray-200">
                        {r.nature}
                      </span>
                    </td>
                    <td className="text-right font-mono text-gray-700">
                      {r.transactionsDebit > 0 ? formatCurrency(r.transactionsDebit) : '-'}
                    </td>
                    <td className="text-right font-mono text-gray-700">
                      {r.transactionsCredit > 0 ? formatCurrency(r.transactionsCredit) : '-'}
                    </td>
                    <td className="text-right font-mono font-bold text-blue-900">
                      {r.closingDebit > 0 ? formatCurrency(r.closingDebit) : '-'}
                    </td>
                    <td className="text-right font-mono font-bold text-emerald-900">
                      {r.closingCredit > 0 ? formatCurrency(r.closingCredit) : '-'}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="8" className="text-center py-6 text-gray-500">
                    No ledger balances found.
                  </td>
                </tr>
              )}
            </tbody>
            {filteredRecords.length > 0 && (
              <tfoot>
                <tr className="bg-indigo-50/80 font-bold border-t-2 border-slate-200 text-xs">
                  <td colSpan="6" className="p-2.5 text-right uppercase text-gray-800">
                    Grand Total Debit / Credit:
                  </td>
                  <td className="p-2.5 text-right font-mono text-sm text-indigo-950">
                    {formatCurrency(data?.grandTotalDebit)}
                  </td>
                  <td className="p-2.5 text-right font-mono text-sm text-indigo-950">
                    {formatCurrency(data?.grandTotalCredit)}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </div>
  );
};

export default TrialBalanceReport;
