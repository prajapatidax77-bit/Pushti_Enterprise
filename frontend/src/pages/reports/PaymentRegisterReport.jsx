import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import ApiService from '../../models/ApiService';
import { formatCurrency, formatDate, formatInputDate } from '../../utils/formatters';
import { exportToExcel, exportToPDF } from '../../utils/exportUtils';
import ReportFilterBar from '../../components/common/ReportFilterBar';
import VoucherPrintModal from '../../components/common/VoucherPrintModal';
import DeleteConfirmModal from '../../components/common/DeleteConfirmModal';
import { CreditCard, Eye, Pencil, Trash2, RefreshCw, Plus } from 'lucide-react';
import toast from 'react-hot-toast';

const PaymentRegisterReport = () => {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [startDate, setStartDate] = useState(formatInputDate(new Date('2026-04-01')));
  const [endDate, setEndDate] = useState(formatInputDate(new Date('2027-03-31')));
  const [search, setSearch] = useState('');
  const [viewVoucher, setViewVoucher] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchReport = async () => {
    try {
      setLoading(true);
      const res = await ApiService.get('/reports/register/payment', {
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

  const sortedRecords = [...(data?.records || [])].sort((a, b) => {
    const timeB = new Date(b.date).getTime();
    const timeA = new Date(a.date).getTime();
    if (timeB !== timeA) return timeB - timeA;
    if (b.createdAt && a.createdAt) {
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    }
    return (b.voucherNumber || '').localeCompare(a.voucherNumber || '', undefined, { numeric: true });
  });

  const filteredRecords = sortedRecords.filter(r => {
    if (!search) return true;
    const s = search.toLowerCase();
    return (
      r.voucherNumber?.toLowerCase().includes(s) ||
      r.partyName?.toLowerCase().includes(s) ||
      r.bankCashLedgerName?.toLowerCase().includes(s) ||
      r.narration?.toLowerCase().includes(s)
    );
  });

  const handleExportExcel = () => {
    const rows = filteredRecords.map(r => ({
      'Date': formatDate(r.date),
      'Voucher No': r.voucherNumber,
      'Paid Via': r.bankCashLedgerName,
      'Paid To (Party)': r.partyName,
      'Amount (₹)': r.amount,
      'Narration': r.narration || ''
    }));
    exportToExcel(rows, 'Payment_Register_Report');
  };

  const handleExportPDF = () => {
    const columns = ['Date', 'Voucher No', 'Paid Via (Cash/Bank)', 'Paid To (Party)', 'Amount (₹)'];
    const rows = filteredRecords.map(r => [
      formatDate(r.date),
      r.voucherNumber,
      r.bankCashLedgerName,
      r.partyName,
      formatCurrency(r.amount)
    ]);
    exportToPDF({
      title: `Payment Register (${formatDate(startDate)} to ${formatDate(endDate)})`,
      columns,
      rows,
      fileName: 'Payment_Register_Report'
    });
  };

  const handleView = async (vchId) => {
    try {
      setLoading(true);
      const res = await ApiService.get(`/vouchers/${vchId}`);
      const v = res?.data || res;
      if (v) setViewVoucher(v);
    } catch (err) {
      console.error(err);
      toast.error('Failed to load payment voucher');
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (vchId) => {
    navigate(`/vouchers/payment?edit=${vchId}`);
  };

  const handleDeleteVoucher = (vchId, vchNo) => {
    setDeleteTarget({ id: vchId, voucherNumber: vchNo });
  };

  const confirmDeleteVoucher = async () => {
    if (!deleteTarget) return;
    const { id: vchId, voucherNumber: vchNo } = deleteTarget;
    try {
      setDeleting(true);
      await ApiService.delete(`/vouchers/${vchId}`);
      toast.success(`Payment Voucher ${vchNo} deleted and balances reversed successfully`);
      setDeleteTarget(null);
      await fetchReport();
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.message || 'Failed to delete payment voucher');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Title */}
      <div className="no-print bg-white p-4 rounded-2xl border border-slate-200/90 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center space-x-2">
          <div className="p-2 bg-amber-50 text-amber-700 rounded border border-amber-100 shrink-0">
            <CreditCard className="w-5 h-5 text-amber-600" />
          </div>
          <div>
            <h1 className="text-sm font-bold text-indigo-950 uppercase tracking-wide">
              Payment Register
            </h1>
            <p className="text-[11px] text-gray-500">
              Audit log of cash and bank disbursements to suppliers and expenses
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <div className="text-xs font-mono font-bold text-amber-900 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded">
            Total Disbursed: {formatCurrency(data?.totalAmount)}
          </div>
          <button
            onClick={() => navigate('/vouchers/payment')}
            className="flex items-center space-x-1.5 px-3 py-1.5 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white rounded text-xs font-bold shadow transition-colors uppercase tracking-wider cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Payment</span>
          </button>
        </div>
      </div>

      {/* Clean Print Header */}
      <div className="hidden print:block mb-3 text-center border-b-2 border-black pb-2">
        <h2 className="text-base font-bold uppercase tracking-wide">Payment Register</h2>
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
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden print:border-none print:shadow-none">
        <div className="overflow-x-auto print:overflow-visible">
          <table className="tally-table w-full min-w-[700px]">
            <thead>
              <tr>
                <th className="w-10">#</th>
                <th className="w-[150px]">Date</th>
                <th className="w-28">Vch No</th>
                <th className="w-44">Paid Via (A/c)</th>
                <th>Paid To (Party / Expense)</th>
                <th className="w-36 text-right">Amount (₹)</th>
                <th className="w-16 text-center no-print">View</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="7" className="text-center py-6 text-gray-500">
                    <RefreshCw className="w-4 h-4 animate-spin inline mr-1 text-indigo-600" />
                    Loading Payment Register...
                  </td>
                </tr>
              ) : filteredRecords.length > 0 ? (
                filteredRecords.map((r, idx) => (
                  <tr key={r._id}>
                    <td className="text-center text-gray-500 font-mono">{idx + 1}</td>
                    <td className="font-mono text-center text-gray-700">{formatDate(r.date)}</td>
                    <td className="font-mono font-bold text-amber-900">{r.voucherNumber}</td>
                    <td className="font-medium text-gray-800">{r.bankCashLedgerName}</td>
                    <td>
                      <div className="font-bold text-gray-900">{r.partyName}</div>
                    </td>
                    <td className="text-right font-mono font-bold text-amber-900 text-sm">
                      {formatCurrency(r.amount)}
                    </td>
                    <td className="text-center no-print">
                      <div className="flex items-center justify-center space-x-1">
                        <button
                          onClick={() => handleView(r._id)}
                          className="p-1 text-sky-700 hover:bg-sky-50 rounded"
                          title="Print / View Voucher"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleEdit(r._id)}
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
                ))
              ) : (
                <tr>
                  <td colSpan="7" className="text-center py-6 text-gray-500">
                    No payment vouchers recorded for the selected criteria.
                  </td>
                </tr>
              )}
            </tbody>
            {filteredRecords.length > 0 && (
              <tfoot>
                <tr className="bg-[#FFFBEA] font-bold border-t-2 border-slate-200 text-xs">
                  <td colSpan="5" className="p-2.5 text-right uppercase text-gray-700">
                    Grand Total Payments ({filteredRecords.length}):
                  </td>
                  <td className="p-2.5 text-right font-mono text-sm text-amber-900">
                    {formatCurrency(data?.totalAmount)}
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
        title="Delete Payment Voucher?"
        itemName={deleteTarget ? `Payment Voucher ${deleteTarget.voucherNumber}` : ''}
        message="This will permanently delete the voucher, reverse all cash/bank and ledger balances, and restore any bills settled by this payment."
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDeleteVoucher}
      />
    </div>
  );
};

export default PaymentRegisterReport;
