import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import ApiService from '../../models/ApiService';
import { formatCurrency, formatDate, formatInputDate } from '../../utils/formatters';
import { exportToExcel, exportToPDF } from '../../utils/exportUtils';
import ReportFilterBar from '../../components/common/ReportFilterBar';
import VoucherPrintModal from '../../components/common/VoucherPrintModal';
import DeleteConfirmModal from '../../components/common/DeleteConfirmModal';
import { Receipt, Eye, Pencil, Trash2, RefreshCw, Plus } from 'lucide-react';
import toast from 'react-hot-toast';

const SalesRegisterReport = () => {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [startDate, setStartDate] = useState(formatInputDate(new Date('2026-04-01')));
  const [endDate, setEndDate] = useState(formatInputDate(new Date('2027-03-31')));
  const [search, setSearch] = useState('');
  const [selectedParty, setSelectedParty] = useState('');
  const [viewVoucher, setViewVoucher] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

    const fetchCustomers = async () => {
      try {
        const custRes = await ApiService.get('/ledgers', {
          params: { groups: 'Sundry Debtors' }
        });
        if (custRes.data) {
          const list = Array.isArray(custRes.data) ? custRes.data : (custRes.data?.data || []);
          setCustomers(list);
        }
      } catch (err) {
        console.error(err);
      }
    };

    const fetchReport = async () => {
      try {
        setLoading(true);
        const repRes = await ApiService.get('/reports/register/sales', {
          params: { startDate, endDate, partyLedger: selectedParty }
        });
        if (repRes.data) setData(repRes.data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    useEffect(() => {
      fetchCustomers();
    }, []);

    useEffect(() => {
      fetchReport();
    }, [selectedParty]);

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
        r.narration?.toLowerCase().includes(s)
      );
    });

    const handleExportExcel = () => {
      const rows = filteredRecords.map(r => ({
        'Date': formatDate(r.date),
        'Voucher / Bill No': r.voucherNumber,
        'Customer Name': r.partyName,
        'Total Sales Gross (₹)': r.amount,
        'Narration': r.narration || ''
      }));
      exportToExcel(rows, 'Sales_Register_Report');
    };

    const handleExportPDF = () => {
      const columns = ['Date', 'Bill No', 'Customer Name', 'Total Sales Gross (₹)'];
      const rows = filteredRecords.map(r => [
        formatDate(r.date),
        r.voucherNumber,
        r.partyName,
        formatCurrency(r.amount)
      ]);
      exportToPDF({
        title: `Sales Register (${formatDate(startDate)} to ${formatDate(endDate)})`,
        columns,
        rows,
        fileName: 'Sales_Register_Report'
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
        toast.error('Failed to load sales voucher');
      } finally {
        setLoading(false);
      }
    };

    const handleEdit = (vchId) => {
      navigate(`/vouchers/sales?edit=${vchId}`);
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
        toast.success(`Sales Voucher ${vchNo} deleted and balances reversed successfully`);
        setDeleteTarget(null);
        await fetchReport();
      } catch (err) {
        console.error(err);
        toast.error(err.response?.data?.message || 'Failed to delete sales voucher');
      } finally {
        setDeleting(false);
      }
    };

    return (
      <div className="space-y-4">
        {/* Title */}
        <div className="no-print bg-white p-4 rounded-2xl border border-slate-200/90 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center space-x-2">
            <div className="p-2 bg-emerald-50 text-emerald-700 rounded border border-emerald-100 shrink-0">
              <Receipt className="w-5 h-5 text-emerald-600" />
            </div>
            <div>
              <h1 className="text-sm font-bold text-indigo-950 uppercase tracking-wide">
                Sales Register
              </h1>
              <p className="text-[11px] text-gray-500">
                Tax invoice register, customer receivables, and GST revenue sales book
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <div className="text-xs font-mono font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded">
              Total Sales: {formatCurrency(data?.totalAmount)}
            </div>
            <button
              onClick={() => navigate('/vouchers/sales')}
              className="flex items-center space-x-1.5 px-3 py-1.5 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white rounded text-xs font-bold shadow transition-colors uppercase tracking-wider cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Sale</span>
            </button>
          </div>
        </div>

        {/* Clean Print Header */}
        <div className="hidden print:block mb-3 text-center border-b-2 border-black pb-2">
          <h2 className="text-base font-bold uppercase tracking-wide">Sales Register</h2>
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
          partyOptions={customers.map(c => ({ _id: c._id, name: c.name }))}
          selectedParty={selectedParty}
          setSelectedParty={setSelectedParty}
          showPartyFilter={true}
          partyLabel="Customer"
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
                  <th className="w-28">Bill No</th>
                  <th>Customer / Client Name</th>
                  <th className="w-36 text-right">Gross Amount (₹)</th>
                  <th className="w-16 text-center no-print">View</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan="6" className="text-center py-6 text-gray-500">
                      <RefreshCw className="w-4 h-4 animate-spin inline mr-1 text-indigo-600" />
                      Loading Sales Register...
                    </td>
                  </tr>
                ) : filteredRecords.length > 0 ? (
                  filteredRecords.map((r, idx) => (
                    <tr key={r._id}>
                      <td className="text-center text-gray-500 font-mono">{idx + 1}</td>
                      <td className="font-mono text-center text-gray-700">{formatDate(r.date)}</td>
                      <td className="font-mono font-bold text-emerald-900">{r.voucherNumber}</td>
                      <td>
                        <div className="font-bold text-gray-900">{r.partyName}</div>
                      </td>
                      <td className="text-right font-mono font-bold text-emerald-800 text-sm">
                        {formatCurrency(r.amount)}
                      </td>
                      <td className="text-center no-print">
                        <div className="flex items-center justify-center space-x-1">
                          <button
                            onClick={() => handleView(r._id)}
                            className="p-1 text-sky-700 hover:bg-sky-50 rounded"
                            title="Print / View Invoice"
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
                    <td colSpan="6" className="text-center py-6 text-gray-500">
                      No sales vouchers recorded for the selected criteria.
                    </td>
                  </tr>
                )}
              </tbody>
              {filteredRecords.length > 0 && (
                <tfoot>
                  <tr className="bg-[#E8F5E9] font-bold border-t-2 border-slate-200 text-xs">
                    <td colSpan="4" className="p-2.5 text-right uppercase text-gray-700">
                      Grand Total Turnover ({filteredRecords.length} Invoices):
                    </td>
                    <td className="p-2.5 text-right font-mono text-sm text-emerald-900">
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
          title="Delete Sales Voucher?"
          itemName={deleteTarget ? `Sales Voucher ${deleteTarget.voucherNumber}` : ''}
          message="This will permanently delete the invoice, reverse all ledger balances, and remove this bill from customer outstandings."
          loading={deleting}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={confirmDeleteVoucher}
        />
      </div>
    );
  };

  export default SalesRegisterReport;
