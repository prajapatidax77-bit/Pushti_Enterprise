import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { formatCurrency, formatDate, formatInputDate } from '../../utils/formatters';
import { exportToExcel, exportToPDF } from '../../utils/exportUtils';
import ReportFilterBar from '../../components/common/ReportFilterBar';
import VoucherPrintModal from '../../components/common/VoucherPrintModal';
import { Landmark, Eye, RefreshCw } from 'lucide-react';

const BankBookReport = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [startDate, setStartDate] = useState(formatInputDate(new Date('2026-04-01')));
  const [endDate, setEndDate] = useState(formatInputDate(new Date('2027-03-31')));
  const [search, setSearch] = useState('');
  const [viewVoucher, setViewVoucher] = useState(null);

  const fetchReport = async () => {
    try {
      setLoading(true);
      const res = await api.get('/reports/bank-book', {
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

  const filteredRecords = data?.records?.filter(r => {
    if (!search) return true;
    const s = search.toLowerCase();
    return (
      r.voucherNumber?.toLowerCase().includes(s) ||
      r.accountName?.toLowerCase().includes(s) ||
      r.oppositeParty?.toLowerCase().includes(s) ||
      r.narration?.toLowerCase().includes(s)
    );
  }) || [];

  const handleExportExcel = () => {
    const rows = [
      {
        'Date': formatDate(startDate),
        'Voucher Type': '-',
        'Voucher No': '-',
        'Bank Account': '-',
        'Particulars': 'Opening Balance B/F (All Bank Accounts)',
        'Deposits (Dr) (₹)': '-',
        'Withdrawals (Cr) (₹)': '-',
        'Running Balance (₹)': `${formatCurrency(data?.openingBalance || 0)} ${data?.openingBalanceType || ''}`
      },
      ...filteredRecords.map(r => ({
        'Date': formatDate(r.date),
        'Voucher Type': r.voucherType,
        'Voucher No': r.voucherNumber,
        'Bank Account': r.accountName,
        'Particulars': r.oppositeParty,
        'Deposits (Dr) (₹)': r.receipts > 0 ? r.receipts : 0,
        'Withdrawals (Cr) (₹)': r.payments > 0 ? r.payments : 0,
        'Running Balance (₹)': `${r.runningBalance} ${r.balanceType}`
      })),
      {
        'Date': '',
        'Voucher Type': '',
        'Voucher No': '',
        'Bank Account': '',
        'Particulars': 'TOTAL DEPOSITS / WITHDRAWALS & CLOSING BANK BALANCE:',
        'Deposits (Dr) (₹)': data?.totalReceipts || 0,
        'Withdrawals (Cr) (₹)': data?.totalPayments || 0,
        'Running Balance (₹)': `${formatCurrency(data?.closingBalance || 0)} ${data?.closingBalanceType || ''}`
      }
    ];
    exportToExcel(rows, 'Bank_Book_Report');
  };

  const handleExportPDF = () => {
    const columns = ['Date', 'Type', 'Vch No', 'Bank A/c', 'Particulars', 'Deposits (₹)', 'Withdrawals (₹)', 'Balance (₹)'];
    const rows = [
      [
        formatDate(startDate),
        '-',
        '-',
        '-',
        'Opening Balance B/F (All Bank Accounts)',
        '-',
        '-',
        `${formatCurrency(data?.openingBalance || 0)} ${data?.openingBalanceType || ''}`
      ],
      ...filteredRecords.map(r => [
        formatDate(r.date),
        r.voucherType,
        r.voucherNumber,
        r.accountName,
        r.oppositeParty,
        r.receipts > 0 ? formatCurrency(r.receipts) : '-',
        r.payments > 0 ? formatCurrency(r.payments) : '-',
        `${formatCurrency(r.runningBalance)} ${r.balanceType}`
      ])
    ];
    const foot = [
      [
        {
          content: 'TOTAL DEPOSITS / WITHDRAWALS & CLOSING BANK BALANCE:',
          colSpan: 5,
          styles: { halign: 'right', fontStyle: 'bold' }
        },
        {
          content: formatCurrency(data?.totalReceipts || 0),
          styles: { halign: 'right', fontStyle: 'bold' }
        },
        {
          content: formatCurrency(data?.totalPayments || 0),
          styles: { halign: 'right', fontStyle: 'bold' }
        },
        {
          content: `${formatCurrency(data?.closingBalance || 0)} ${data?.closingBalanceType || ''}`,
          styles: { halign: 'right', fontStyle: 'bold' }
        }
      ]
    ];
    const columnStyles = {
      0: { cellWidth: 24, halign: 'center' },
      1: { cellWidth: 20, halign: 'center' },
      2: { cellWidth: 24, halign: 'center' },
      3: { cellWidth: 35, halign: 'left' },
      4: { cellWidth: 58, halign: 'left' },
      5: { cellWidth: 38, halign: 'right' },
      6: { cellWidth: 38, halign: 'right' },
      7: { cellWidth: 40, halign: 'right' }
    };
    exportToPDF({
      title: `Bank Book Statement (${formatDate(startDate)} to ${formatDate(endDate)})`,
      columns,
      rows,
      foot,
      columnStyles,
      fileName: 'Bank_Book_Report'
    });
  };

  const handleView = async (vchId) => {
    try {
      const res = await api.get(`/vouchers/${vchId}`);
      const v = res?.data || res;
      if (v) setViewVoucher(v);
    } catch (err) {
      console.error(err);
      toast.error('Failed to load voucher details');
    }
  };

  return (
    <div className="space-y-4">
      {/* Title */}
      <div className="no-print bg-white p-4 rounded-2xl border border-slate-200/90 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center space-x-2">
          <div className="p-2 bg-sky-50 text-sky-700 rounded border border-sky-100 shrink-0">
            <Landmark className="w-5 h-5 text-sky-600" />
          </div>
          <div>
            <h1 className="text-sm font-bold text-indigo-950 uppercase tracking-wide">
              Bank Book (All Bank Accounts Statement)
            </h1>
            <p className="text-[11px] text-gray-500">
              Audit journal of all bank deposits, withdrawals, RTGS, NEFT, and clearing accounts
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-xs font-mono">
          <div className="bg-gray-100 px-3 py-1 rounded border border-gray-200">
            <span className="text-gray-500">Opening: </span>
            <span className="font-bold text-gray-900">{formatCurrency(data?.openingBalance)}</span>
          </div>
          <div className="bg-sky-50 px-3 py-1 rounded border border-sky-200">
            <span className="text-sky-700">Total Bank Balance: </span>
            <span className="font-bold text-sky-900 text-sm">{formatCurrency(data?.closingBalance)}</span>
          </div>
        </div>
      </div>

      {/* Clean Print Header */}
      <div className="hidden print:block mb-3 text-center border-b-2 border-black pb-2">
        <h2 className="text-base font-bold uppercase tracking-wide">Bank Book Report</h2>
        <div className="text-xs text-gray-700 font-mono">Period: {formatDate(startDate)} to {formatDate(endDate)}</div>
      </div>

      {/* Filter Bar */}
      <ReportFilterBar
        startDate={startDate}
        setStartDate={setStartDate}
        endDate={endDate}
        setEndDate={setEndDate}
        search={search}
        setSearch={setSearch}
        onApplyFilter={fetchReport}
        onPrint={() => window.print()}
        onExportExcel={handleExportExcel}
        onExportPDF={handleExportPDF}
      />

      {/* Data Table */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="tally-table w-full min-w-[700px]">
            <thead>
              <tr>
                <th className="w-10">#</th>
                <th className="w-[100px]">Date</th>
                <th className="w-24">Type</th>
                <th className="w-28">Vch No</th>
                <th className="w-[80px]">Bank Account</th>
                <th>Particulars / Opposite Account</th>
                <th className="w-32 text-right">Deposits (Dr) (₹)</th>
                <th className="w-32 text-right">Withdrawals (Cr) (₹)</th>
                <th className="w-36 text-right">Running Balance</th>
                <th className="w-16 text-center no-print">View</th>
              </tr>
            </thead>
            <tbody>
              {/* Opening Row */}
              <tr className="bg-gray-50 font-semibold border-b border-gray-200">
                <td className="text-center font-mono text-gray-400">&bull;</td>
                <td className="font-mono text-center text-gray-600">{formatDate(startDate)}</td>
                <td colSpan="4" className="italic text-gray-700">Opening Balance B/F (All Bank Accounts)</td>
                <td className="text-right font-mono text-gray-400">-</td>
                <td className="text-right font-mono text-gray-400">-</td>
                <td className="text-right font-mono font-bold text-blue-900">
                  {formatCurrency(data?.openingBalance)} {data?.openingBalanceType}
                </td>
                <td className="no-print"></td>
              </tr>

              {loading ? (
                <tr>
                  <td colSpan="10" className="text-center py-6 text-gray-500">
                    <RefreshCw className="w-4 h-4 animate-spin inline mr-1 text-indigo-600" />
                    Loading Bank Book...
                  </td>
                </tr>
              ) : filteredRecords.length > 0 ? (
                filteredRecords.map((r, idx) => (
                  <tr key={idx}>
                    <td className="text-center text-gray-500 font-mono">{idx + 1}</td>
                    <td className="font-mono text-center text-gray-700">{formatDate(r.date)}</td>
                    <td className='text-center'>
                      <span className="px-1 py-0.5  rounded text-[10px] font-semibold uppercase bg-gray-100 text-gray-800 border border-gray-200">
                        {r.voucherType}
                      </span>
                    </td>
                    <td className="font-mono font-bold text-blue-900">{r.voucherNumber}</td>
                    <td className="font-semibold text-center text-gray-800">{r.accountName}</td>
                    <td>
                      <div className="font-bold text-gray-900">{r.oppositeParty}</div>
                    </td>
                    <td className="text-right font-mono font-bold text-emerald-800">
                      {r.receipts > 0 ? formatCurrency(r.receipts) : '-'}
                    </td>
                    <td className="text-right font-mono font-bold text-rose-800">
                      {r.payments > 0 ? formatCurrency(r.payments) : '-'}
                    </td>
                    <td className="text-right font-mono font-bold text-indigo-950">
                      {formatCurrency(r.runningBalance)} {r.balanceType}
                    </td>
                    <td className="text-center no-print">
                      <button
                        onClick={() => handleView(r.voucherId)}
                        className="p-1 text-sky-700 hover:bg-sky-50 rounded"
                        title="Print / View Voucher"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="10" className="text-center py-6 text-gray-500">
                    No bank transactions recorded for the selected period.
                  </td>
                </tr>
              )}
            </tbody>
            {data && (
              <tfoot>
                <tr className="bg-indigo-50/80 font-bold border-t-2 border-slate-200 text-xs">
                  <td colSpan="6" className="p-2.5 text-right uppercase text-gray-700 whitespace-nowrap">
                    Total Deposits / Withdrawals & Closing Bank Balance:
                  </td>
                  <td className="p-2.5 text-right font-mono text-sm text-emerald-900 whitespace-nowrap">
                    {formatCurrency(data.totalReceipts)}
                  </td>
                  <td className="p-2.5 text-right font-mono text-sm text-rose-900 whitespace-nowrap">
                    {formatCurrency(data.totalPayments)}
                  </td>
                  <td className="p-2.5 text-right font-mono text-sm text-blue-900 whitespace-nowrap">
                    {formatCurrency(data.closingBalance)} {data.closingBalanceType}
                  </td>
                  <td className="no-print"></td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>

      {viewVoucher && (
        <VoucherPrintModal
          voucher={viewVoucher}
          onClose={() => setViewVoucher(null)}
        />
      )}
    </div>
  );
};

export default BankBookReport;
