import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../../services/api';
import { formatCurrency, formatDate, formatInputDate } from '../../utils/formatters';
import { exportToExcel, exportToPDF } from '../../utils/exportUtils';
import ReportFilterBar from '../../components/common/ReportFilterBar';
import VoucherPrintModal from '../../components/common/VoucherPrintModal';
import SearchableSelect from '../../components/common/SearchableSelect';
import { BookOpen, Eye, RefreshCw, UserCheck } from 'lucide-react';

const CustomerLedgerReport = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialLedgerId = searchParams.get('ledgerId') || '';

  const [customers, setCustomers] = useState([]);
  const [selectedLedgerId, setSelectedLedgerId] = useState(initialLedgerId);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [startDate, setStartDate] = useState(formatInputDate(new Date('2026-04-01')));
  const [endDate, setEndDate] = useState(formatInputDate(new Date('2027-03-31')));
  const [search, setSearch] = useState('');
  const [viewVoucher, setViewVoucher] = useState(null);

  useEffect(() => {
    const fetchCustomers = async () => {
      try {
        const res = await api.get('/ledgers', {
          params: { groups: 'Sundry Debtors' }
        });
        const list = Array.isArray(res.data) ? res.data : (res.data?.data || []);
        const debtors = list.filter(l => l.groupName === 'Sundry Debtors' || l.ledgerType === 'Customer');
        setCustomers(debtors);
        if (!selectedLedgerId && debtors.length > 0) {
          setSelectedLedgerId(debtors[0]._id);
        }
      } catch (err) {
        console.error(err);
      }
    };
    fetchCustomers();
  }, []);

  const fetchStatement = async () => {
    if (!selectedLedgerId) return;
    try {
      setLoading(true);
      const res = await api.get(`/reports/ledger/${selectedLedgerId}`, {
        params: { startDate, endDate }
      });
      if (res.data) setReport(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStatement();
  }, [selectedLedgerId]);

  const filteredRecords = report?.records?.filter(r => {
    if (!search) return true;
    const s = search.toLowerCase();
    return (
      r.voucherNumber?.toLowerCase().includes(s) ||
      r.particulars?.toLowerCase().includes(s) ||
      r.voucherType?.toLowerCase().includes(s)
    );
  }) || [];

  const handleExportExcel = () => {
    const rows = filteredRecords.map(r => ({
      'Date': formatDate(r.date),
      'Voucher Type': r.voucherType,
      'Voucher No': r.voucherNumber,
      'Particulars': r.particulars,
      'Debit (₹)': r.debit,
      'Credit (₹)': r.credit,
      'Balance (₹)': `${r.balance} ${r.balanceType}`
    }));
    exportToExcel(rows, `Customer_Ledger_${report?.ledger?.name || 'Account'}`);
  };

  const handleExportPDF = () => {
    const columns = ['Date', 'Type', 'Vch No', 'Particulars', 'Debit (₹)', 'Credit (₹)', 'Balance (₹)'];
    const rows = filteredRecords.map(r => [
      formatDate(r.date),
      r.voucherType,
      r.voucherNumber,
      r.particulars,
      r.debit ? formatCurrency(r.debit) : '-',
      r.credit ? formatCurrency(r.credit) : '-',
      `${formatCurrency(r.balance)} ${r.balanceType}`
    ]);
    exportToPDF({
      title: `Customer Statement of Account: ${report?.ledger?.name || ''} (${formatDate(startDate)} to ${formatDate(endDate)})`,
      columns,
      rows,
      fileName: `Customer_Ledger_${report?.ledger?.name || 'Account'}`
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
      {/* Title & Customer Selector */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center space-x-2">
          <BookOpen className="w-5 h-5 text-purple-600" />
          <div>
            <h1 className="text-sm font-bold text-indigo-950 uppercase tracking-wide">
              Customer Ledger &bull; Statement of Account
            </h1>
            <p className="text-[11px] text-gray-500">
              Complete transaction statement with running balance and opening balance
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2 text-xs">
          <span className="font-semibold text-gray-700 whitespace-nowrap">Select Customer:</span>
          <div className="min-w-[240px]">
            <SearchableSelect
              size="sm"
              icon={UserCheck}
              value={selectedLedgerId}
              onChange={(val) => {
                setSelectedLedgerId(val);
                setSearchParams({ ledgerId: val });
              }}
              placeholder={customers.length === 0 ? 'No Customer Ledgers Found' : '-- Select Customer --'}
              searchPlaceholder="Search customer..."
              options={customers.map((c) => ({
                value: c._id,
                label: c.name,
                badge: c.currentBalance !== undefined ? `${formatCurrency(c.currentBalance)} ${c.balanceType || 'Dr'}` : undefined
              }))}
            />
          </div>
        </div>
      </div>

      {/* Customer Information Card */}
      {report?.ledger && (
        <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-sm grid grid-cols-2 md:grid-cols-4 gap-4 text-xs font-mono">
          <div>
            <span className="text-gray-500 block text-[10px] uppercase font-sans">Account Head</span>
            <span className="font-bold text-gray-900">{report.ledger.name}</span>
          </div>
          <div>
            <span className="text-gray-500 block text-[10px] uppercase font-sans">GSTIN</span>
            <span className="font-bold text-gray-800">{report.ledger.gstin || '-'}</span>
          </div>
          <div>
            <span className="text-gray-500 block text-[10px] uppercase font-sans">Opening Balance</span>
            <span className="font-bold text-blue-900">
              {formatCurrency(report.openingBalance)} {report.openingBalanceType}
            </span>
          </div>
          <div>
            <span className="text-gray-500 block text-[10px] uppercase font-sans">Closing Balance</span>
            <span className="font-bold text-emerald-800 text-sm">
              {formatCurrency(report.closingBalance)} {report.closingBalanceType}
            </span>
          </div>
        </div>
      )}

      {/* Filter Bar */}
      <ReportFilterBar
        startDate={startDate}
        setStartDate={setStartDate}
        endDate={endDate}
        setEndDate={setEndDate}
        search={search}
        setSearch={setSearch}
        onApplyFilter={fetchStatement}
        onPrint={() => window.print()}
        onExportExcel={handleExportExcel}
        onExportPDF={handleExportPDF}
      />

      {/* Ledger Table */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="tally-table">
            <thead>
              <tr>
                <th className="w-10">#</th>
                <th className="w-24">Date</th>
                <th className="w-24">Type</th>
                <th className="w-28">Vch No</th>
                <th>Particulars / Narration</th>
                <th className="w-32 text-right">Debit (₹)</th>
                <th className="w-32 text-right">Credit (₹)</th>
                <th className="w-36 text-right">Running Balance</th>
                <th className="w-16 text-center">View</th>
              </tr>
            </thead>
            <tbody>
              {/* Opening Balance Row */}
              <tr className="bg-gray-50 font-semibold border-b border-gray-200">
                <td className="text-center font-mono text-gray-400">&bull;</td>
                <td className="font-mono text-gray-600">{formatDate(startDate)}</td>
                <td colSpan="3" className="italic text-gray-700">Opening Balance B/F</td>
                <td className="text-right font-mono">
                  {report?.openingBalanceType === 'Debit' ? formatCurrency(report.openingBalance) : '-'}
                </td>
                <td className="text-right font-mono">
                  {report?.openingBalanceType === 'Credit' ? formatCurrency(report.openingBalance) : '-'}
                </td>
                <td className="text-right font-mono font-bold text-blue-900">
                  {formatCurrency(report?.openingBalance)} {report?.openingBalanceType}
                </td>
                <td></td>
              </tr>

              {loading ? (
                <tr>
                  <td colSpan="9" className="text-center py-6 text-gray-500">
                    <RefreshCw className="w-4 h-4 animate-spin inline mr-1 text-indigo-600" />
                    Loading statement of account...
                  </td>
                </tr>
              ) : filteredRecords.length > 0 ? (
                filteredRecords.map((r, idx) => (
                  <tr key={idx}>
                    <td className="text-center text-gray-500 font-mono">{idx + 1}</td>
                    <td className="font-mono text-gray-700">{formatDate(r.date)}</td>
                    <td>
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase bg-gray-100 text-gray-800 border border-gray-200">
                        {r.voucherType}
                      </span>
                    </td>
                    <td className="font-mono font-bold text-blue-900">{r.voucherNumber}</td>
                    <td className="text-gray-900">{r.particulars}</td>
                    <td className="text-right font-mono font-bold text-gray-900">
                      {r.debit > 0 ? formatCurrency(r.debit) : '-'}
                    </td>
                    <td className="text-right font-mono font-bold text-gray-900">
                      {r.credit > 0 ? formatCurrency(r.credit) : '-'}
                    </td>
                    <td className="text-right font-mono font-bold text-indigo-950">
                      {formatCurrency(r.balance)} {r.balanceType}
                    </td>
                    <td className="text-center">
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
                  <td colSpan="9" className="text-center py-6 text-gray-500">
                    No transactions recorded for this customer in the selected date range.
                  </td>
                </tr>
              )}
            </tbody>
            {report && (
              <tfoot>
                <tr className="bg-indigo-50/80 font-bold border-t-2 border-slate-200 text-xs">
                  <td colSpan="5" className="p-2.5 text-right uppercase text-gray-700">
                    Total Transactions & Closing Balance:
                  </td>
                  <td className="p-2.5 text-right font-mono text-sm text-indigo-950">
                    {formatCurrency(report.totalDebit)}
                  </td>
                  <td className="p-2.5 text-right font-mono text-sm text-indigo-950">
                    {formatCurrency(report.totalCredit)}
                  </td>
                  <td className="p-2.5 text-right font-mono text-sm text-emerald-900">
                    {formatCurrency(report.closingBalance)} {report.closingBalanceType}
                  </td>
                  <td></td>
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

export default CustomerLedgerReport;
