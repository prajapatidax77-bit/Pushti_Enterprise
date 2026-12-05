import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import ApiService from '../../models/ApiService';
import { formatCurrency, formatDate, formatInputDate } from '../../utils/formatters';
import { exportToExcel, exportToPDF } from '../../utils/exportUtils';
import ReportFilterBar from '../../components/common/ReportFilterBar';
import VoucherPrintModal from '../../components/common/VoucherPrintModal';
import SearchableSelect from '../../components/common/SearchableSelect';
import DeleteConfirmModal from '../../components/common/DeleteConfirmModal';
import { ClipboardList, Eye, Pencil, Trash2, RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';

const DayBookReport = () => {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [startDate, setStartDate] = useState(() => formatInputDate(new Date()));
  const [endDate, setEndDate] = useState(() => formatInputDate(new Date()));
  const [search, setSearch] = useState('');
  const [voucherType, setVoucherType] = useState('All');
  const [viewVoucher, setViewVoucher] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchReport = async () => {
    try {
      setLoading(true);
      const res = await ApiService.get('/reports/daybook', {
        params: { startDate, endDate, voucherType }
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
  }, [startDate, endDate, voucherType]);

  const filteredRecords = data?.records?.filter(r => {
    if (!search) return true;
    const s = search.toLowerCase();
    return (
      r.voucherNumber?.toLowerCase().includes(s) ||
      r.partyName?.toLowerCase().includes(s) ||
      r.narration?.toLowerCase().includes(s)
    );
  }) || [];

  const handleExportExcel = () => {
    const rows = filteredRecords.map(r => ({
      'Date': formatDate(r.date),
      'Voucher Type': r.voucherType,
      'Voucher Number': r.voucherNumber,
      'Party / Particulars': r.partyName || r.narration || '-',
      'Debit (₹)': r.totalDebit,
      'Credit (₹)': r.totalCredit,
      'Narration': r.narration || ''
    }));
    exportToExcel(rows, 'Day_Book_Report');
  };

  const handleExportPDF = () => {
    const columns = ['Date', 'Type', 'Voucher No', 'Party / Particulars', 'Debit (₹)', 'Credit (₹)'];
    const rows = filteredRecords.map(r => [
      formatDate(r.date),
      r.voucherType,
      r.voucherNumber,
      r.partyName || r.narration || '-',
      formatCurrency(r.totalDebit),
      formatCurrency(r.totalCredit)
    ]);
    exportToPDF({
      title: `Day Book Report (${formatDate(startDate)} to ${formatDate(endDate)})`,
      columns,
      rows,
      fileName: 'Day_Book_Report'
    });
  };

  const handleViewVoucher = async (voucherId) => {
    try {
      setLoading(true);
      const res = await ApiService.get(`/vouchers/${voucherId}`);
      const v = res?.data || res;
      if (v) setViewVoucher(v);
    } catch (err) {
      console.error(err);
      toast.error('Failed to load voucher details');
    } finally {
      setLoading(false);
    }
  };

  const handleEditVoucher = (r) => {
    const routeMap = {
      Purchase: '/vouchers/purchase',
      Sales: '/vouchers/sales',
      Payment: '/vouchers/payment',
      Receipt: '/vouchers/receipt',
      Journal: '/vouchers/journal'
    };
    const target = routeMap[r.voucherType] || '/vouchers/journal';
    navigate(`${target}?edit=${r._id}`);
  };

  const handleDeleteVoucher = (voucherId, voucherNumber) => {
    setDeleteTarget({ id: voucherId, voucherNumber });
  };

  const confirmDeleteVoucher = async () => {
    if (!deleteTarget) return;
    const { id: voucherId, voucherNumber } = deleteTarget;
    try {
      setDeleting(true);
      await ApiService.delete(`/vouchers/${voucherId}`);
      toast.success(`Voucher ${voucherNumber} deleted and balances reversed successfully`);
      setDeleteTarget(null);
      await fetchReport();
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.message || 'Failed to delete voucher');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Page Title */}
      <div className="no-print bg-white p-4 rounded-2xl border border-slate-200/90 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center space-x-2">
          <div className="p-2 bg-blue-50 text-blue-700 rounded border border-blue-100 shrink-0">
            <ClipboardList className="w-5 h-5 text-blue-600" />
          </div>
          <div>
            <h1 className="text-sm font-bold text-indigo-950 uppercase tracking-wide">
              Day Book Report
            </h1>
            <p className="text-[11px] text-gray-500">
              Chronological log of all accounting voucher postings and dual entries
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-semibold text-gray-700 whitespace-nowrap">Filter by Type:</span>
          <div className="min-w-[180px]">
            <SearchableSelect
              size="sm"
              searchable={false}
              value={voucherType}
              onChange={(val) => setVoucherType(val)}
              menuMinWidth={190}
              options={[
                { value: 'All', label: 'All Vouchers' },
                { value: 'Purchase', label: 'Purchase', badge: 'F9' },
                { value: 'Sales', label: 'Sales', badge: 'F8' },
                { value: 'Payment', label: 'Payment', badge: 'F5' },
                { value: 'Receipt', label: 'Receipt', badge: 'F6' },
                { value: 'Journal', label: 'Journal', badge: 'F7' }
              ]}
            />
          </div>
        </div>
      </div>

      {/* Clean Print Header */}
      <div className="hidden print:block mb-3 text-center border-b-2 border-black pb-2">
        <h2 className="text-base font-bold uppercase tracking-wide">Day Book Report</h2>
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

      {/* Report Table */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden print:border-none print:shadow-none">
        <div className="overflow-x-auto print:overflow-visible">
          <table className="tally-table w-full min-w-[700px]">
            <thead>
              <tr>
                <th className="w-10">#</th>
                <th className="w-[150px] ">Date</th>
                <th className="w-24">Vch Type</th>
                <th className="w-28">Vch No</th>
                <th>Party / Particulars</th>
                <th className="w-32 text-right">Debit (₹)</th>
                <th className="w-32 text-right">Credit (₹)</th>
                <th className="w-24 text-center no-print">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="8" className="text-center py-6 text-gray-500">
                    <RefreshCw className="w-4 h-4 animate-spin inline mr-1 text-indigo-600" />
                    Loading Day Book...
                  </td>
                </tr>
              ) : filteredRecords.length > 0 ? (
                filteredRecords.map((r, idx) => {
                  const typeColors = {
                    Purchase: 'bg-rose-100 text-rose-800 border-rose-300',
                    Sales: 'bg-emerald-100 text-emerald-800 border-emerald-300',
                    Payment: 'bg-amber-100 text-amber-800 border-amber-300',
                    Receipt: 'bg-teal-100 text-teal-800 border-teal-300',
                    Journal: 'bg-purple-100 text-purple-800 border-purple-300'
                  }[r.voucherType] || 'bg-gray-100 text-gray-800 border-gray-300';

                  return (
                    <tr key={r._id}>
                      <td className="text-center text-gray-500 font-mono">{idx + 1}</td>
                      <td className="font-mono text-center text-gray-700">{formatDate(r.date)}</td>
                      <td>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase border ${typeColors}`}>
                          {r.voucherType}
                        </span>
                      </td>
                      <td className="font-mono font-bold text-blue-900">{r.voucherNumber}</td>
                      <td>
                        <div className="font-bold text-gray-900">{r.partyName || '-'}</div>
                      </td>
                      <td className="text-right font-mono font-bold text-gray-900">
                        {formatCurrency(r.totalDebit)}
                      </td>
                      <td className="text-right font-mono font-bold text-gray-900">
                        {formatCurrency(r.totalCredit)}
                      </td>
                      <td className="text-center no-print">
                        <div className="flex items-center justify-center space-x-1">
                          <button
                            onClick={() => handleViewVoucher(r._id)}
                            className="p-1 text-sky-700 hover:bg-sky-50 rounded"
                            title="Print / View Voucher"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleEditVoucher(r)}
                            className="p-1 text-amber-600 hover:bg-amber-50 rounded"
                            title="Edit Voucher"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteVoucher(r._id, r.voucherNumber)}
                            className="p-1 text-red-600 hover:bg-red-50 rounded"
                            title="Delete Voucher (Reverses all ledger balances)"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan="8" className="text-center py-6 text-gray-500">
                    No transactions found for the selected period.
                  </td>
                </tr>
              )}
            </tbody>
            {filteredRecords.length > 0 && (
              <tfoot>
                <tr className="bg-indigo-50/80 font-bold border-t-2 border-slate-200 text-xs">
                  <td colSpan="5" className="p-2.5 text-right uppercase text-gray-700">
                    Total Transactions ({filteredRecords.length}):
                  </td>
                  <td className="p-2.5 text-right font-mono text-sm text-indigo-950">
                    {formatCurrency(data?.totalDebit)}
                  </td>
                  <td className="p-2.5 text-right font-mono text-sm text-indigo-950">
                    {formatCurrency(data?.totalCredit)}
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

      <DeleteConfirmModal
        isOpen={Boolean(deleteTarget)}
        title="Delete Voucher?"
        itemName={deleteTarget ? `Voucher ${deleteTarget.voucherNumber}` : ''}
        message="This will permanently delete the voucher, reverse all ledger balances, and recalculate all bill settlements."
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDeleteVoucher}
      />
    </div>
  );
};

export default DayBookReport;
