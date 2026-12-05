import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import ApiService from '../../models/ApiService';
import { formatCurrency, formatDate, formatInputDate } from '../../utils/formatters';
import { exportToExcel, exportToPDF } from '../../utils/exportUtils';
import ReportFilterBar from '../../components/common/ReportFilterBar';
import VoucherPrintModal from '../../components/common/VoucherPrintModal';
import DeleteConfirmModal from '../../components/common/DeleteConfirmModal';
import { FileText, Eye, Pencil, Trash2, RefreshCw, Plus } from 'lucide-react';
import toast from 'react-hot-toast';

const JournalRegisterReport = () => {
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
      let reportData = null;
      try {
        const res = await ApiService.get('/reports/register/journal', {
          params: { startDate, endDate }
        });
        reportData = (res && res.data && res.data.records)
          ? res.data
          : (res && res.records ? res : (res?.data || res));
      } catch (e) {
        console.warn('Register endpoint failed, trying /journals', e);
      }

      if (!reportData || !reportData.records || reportData.records.length === 0) {
        try {
          const jRes = await ApiService.get('/journals', {
            params: { startDate, endDate }
          });
          const list = Array.isArray(jRes) ? jRes : (Array.isArray(jRes?.data) ? jRes.data : (jRes?.data?.data || []));
          if (list && list.length > 0) {
            reportData = {
              records: list,
              totalAmount: list.reduce((acc, curr) => acc + (curr.totalDebit || 0), 0)
            };
          }
        } catch (e) {
          console.warn('/journals fallback also failed', e);
        }
      }

      if (reportData) {
        setData(reportData);
      }
    } catch (err) {
      console.error(err);
      toast.error('Failed to load journal register');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReport();
  }, [startDate, endDate]);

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
    const debitNames = (r.entries || []).filter(e => e.entryType === 'Debit').map(e => e.ledgerName || '').join(' ').toLowerCase();
    const creditNames = (r.entries || []).filter(e => e.entryType === 'Credit').map(e => e.ledgerName || '').join(' ').toLowerCase();
    return (
      r.voucherNumber?.toLowerCase().includes(s) ||
      r.narration?.toLowerCase().includes(s) ||
      debitNames.includes(s) ||
      creditNames.includes(s)
    );
  });

  const totalDebitSum = filteredRecords.reduce((sum, r) => sum + (Number(r.totalDebit || r.amount) || 0), 0);
  const totalCreditSum = filteredRecords.reduce((sum, r) => sum + (Number(r.totalCredit || r.amount) || 0), 0);

  const handleExportExcel = () => {
    const rows = filteredRecords.map(r => {
      const debits = (r.entries || []).filter(e => e.entryType === 'Debit').map(e => e.ledgerName).join(', ');
      const credits = (r.entries || []).filter(e => e.entryType === 'Credit').map(e => e.ledgerName).join(', ');
      return {
        'Date': formatDate(r.date),
        'VCH No': r.voucherNumber,
        'Debit Name': debits,
        'Credit Name': credits,
        'Debit Amount (₹)': r.totalDebit || r.amount,
        'Credit Amount (₹)': r.totalCredit || r.amount,
        'Narration': r.narration || ''
      };
    });
    exportToExcel(rows, 'Journal_Register_Report');
  };

  const handleExportPDF = () => {
    const columns = ['Date', 'VCH No', 'Debit Name', 'Credit Name', 'Debit (₹)', 'Credit (₹)'];
    const rows = filteredRecords.map(r => {
      const debits = (r.entries || []).filter(e => e.entryType === 'Debit').map(e => e.ledgerName).join(', ');
      const credits = (r.entries || []).filter(e => e.entryType === 'Credit').map(e => e.ledgerName).join(', ');
      return [
        formatDate(r.date),
        r.voucherNumber,
        debits,
        credits,
        formatCurrency(r.totalDebit || r.amount),
        formatCurrency(r.totalCredit || r.amount)
      ];
    });
    exportToPDF({
      title: `Journal Register (${formatDate(startDate)} to ${formatDate(endDate)})`,
      columns,
      rows,
      fileName: 'Journal_Register_Report'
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
      toast.error('Failed to load journal voucher');
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (vchId) => {
    navigate(`/vouchers/journal?edit=${vchId}`);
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
      toast.success(`Journal Voucher ${vchNo} deleted and balances reversed successfully`);
      setDeleteTarget(null);
      await fetchReport();
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.message || 'Failed to delete journal voucher');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Title Header */}
      <div className="no-print bg-white p-4 rounded-2xl border border-slate-200/90 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center space-x-2">
          <div className="p-2 bg-purple-50 text-purple-700 rounded border border-purple-100 shrink-0">
            <FileText className="w-5 h-5 text-purple-600" />
          </div>
          <div>
            <h1 className="text-sm font-bold text-indigo-950 uppercase tracking-wide">
              Journal Register
            </h1>
            <p className="text-[11px] text-gray-500">
              Complete journal book with double-entry debits and credits distribution
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <div className="text-xs font-mono font-bold text-purple-900 bg-purple-50 border border-purple-200 px-3 py-1.5 rounded">
            Total Journal Amount: {formatCurrency(totalDebitSum)}
          </div>
          <button
            onClick={() => navigate('/vouchers/journal')}
            className="flex items-center space-x-1.5 px-3 py-1.5 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white rounded text-xs font-bold shadow transition-colors uppercase tracking-wider cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Journal</span>
          </button>
        </div>
      </div>

      {/* Clean Print Header */}
      <div className="hidden print:block mb-3 text-center border-b-2 border-black pb-2">
        <h2 className="text-base font-bold uppercase tracking-wide">Journal Register</h2>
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

      {/* Journal Table Matching User Photo */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden print:border-none print:shadow-none">
        <div className="overflow-x-auto print:overflow-visible">
          <table className="w-full text-xs border-collapse min-w-[700px]">
            <thead>
              {/* Main Header Row */}
              <tr className="bg-indigo-50/80 text-indigo-950 border-b border-slate-200">
                <th rowSpan="2" className="no-print p-2.5 text-center w-10 border-r border-slate-200 font-bold">#</th>
                <th rowSpan="2" className="p-2.5 text-left w-[150px] text-center border-r border-slate-200 font-bold">Date</th>
                <th rowSpan="2" className="p-2.5 text-left w-28 border-r border-slate-200 font-bold">VCH No</th>
                <th colSpan="2" className="p-2 text-center border-r border-slate-200 font-bold bg-[#DFE8F2] tracking-wider">Name</th>
                <th rowSpan="2" className="p-2.5 text-right w-36 border-r border-slate-200 font-bold">Debit (₹)</th>
                <th rowSpan="2" className="p-2.5 text-right w-36 border-r border-slate-200 font-bold">Credit (₹)</th>
                <th rowSpan="2" className="no-print p-2.5 text-center w-20 font-bold">View</th>
              </tr>
              {/* Sub-Header Row for Name (Debit / Credit) */}
              <tr className="border-b border-slate-200 bg-[#F1F5FA] font-bold text-[11px]">
                <th className="p-2 text-left border-r border-slate-200 text-blue-800">Debit</th>
                <th className="p-2 text-left border-r border-slate-200 text-emerald-800">Credit</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="8" className="text-center py-8 text-gray-500">
                    <RefreshCw className="w-4 h-4 animate-spin inline mr-1 text-indigo-600" />
                    Loading Journal Register...
                  </td>
                </tr>
              ) : filteredRecords.length > 0 ? (
                filteredRecords.map((r, idx) => {
                  const debits = (r.entries || []).filter(e => e.entryType === 'Debit');
                  const credits = (r.entries || []).filter(e => e.entryType === 'Credit');
                  const debitAmount = r.totalDebit || debits.reduce((acc, d) => acc + (d.amount || 0), 0) || r.amount;
                  const creditAmount = r.totalCredit || credits.reduce((acc, c) => acc + (c.amount || 0), 0) || r.amount;

                  return (
                    <tr key={r._id} className="border-b border-gray-100 hover:bg-[#F9FAFC] transition-colors">
                      <td className="no-print text-center text-gray-500 font-mono border-r border-gray-100">{idx + 1}</td>
                      <td className="p-2.5 font-mono text-center text-gray-700 border-r border-gray-100 whitespace-nowrap">
                        {formatDate(r.date)}
                      </td>
                      <td className="p-2.5 font-mono font-bold text-purple-900 border-r border-gray-100 whitespace-nowrap">
                        {r.voucherNumber}
                      </td>
                      {/* Debit Name Column */}
                      <td className="p-2.5 border-r border-gray-100">
                        <div className="space-y-1">
                          {debits.length > 0 ? (
                            debits.map((d, dIdx) => (
                              <div key={dIdx} className="font-semibold text-blue-900 flex items-center justify-between">
                                <span>{d.ledgerName || d.particulars || 'Debit Ledger'}</span>
                                {debits.length > 1 && (
                                  <span className="text-[10px] font-mono text-blue-600">({formatCurrency(d.amount)})</span>
                                )}
                              </div>
                            ))
                          ) : (
                            <span className="text-gray-400 italic">-</span>
                          )}
                        </div>
                      </td>
                      {/* Credit Name Column */}
                      <td className="p-2.5 border-r border-gray-100">
                        <div className="space-y-1">
                          {credits.length > 0 ? (
                            credits.map((c, cIdx) => (
                              <div key={cIdx} className="font-semibold text-emerald-900 flex items-center justify-between">
                                <span>{c.ledgerName || c.particulars || 'Credit Ledger'}</span>
                                {credits.length > 1 && (
                                  <span className="text-[10px] font-mono text-emerald-600">({formatCurrency(c.amount)})</span>
                                )}
                              </div>
                            ))
                          ) : (
                            <span className="text-gray-400 italic">-</span>
                          )}
                        </div>
                      </td>
                      {/* Debit Amount */}
                      <td className="p-2.5 text-right font-mono font-bold text-blue-800 border-r border-gray-100">
                        {formatCurrency(debitAmount)}
                      </td>
                      {/* Credit Amount */}
                      <td className="p-2.5 text-right font-mono font-bold text-emerald-800 border-r border-gray-100">
                        {formatCurrency(creditAmount)}
                      </td>
                      {/* View / Action Buttons */}
                      <td className="no-print p-2.5 text-center">
                        <div className="flex items-center justify-center space-x-1">
                          <button
                            type="button"
                            onClick={() => handleView(r._id)}
                            className="p-1 text-sky-700 hover:bg-sky-50 rounded"
                            title="View / Print Voucher"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleEdit(r._id)}
                            className="p-1 text-amber-600 hover:bg-amber-50 rounded"
                            title="Edit Voucher"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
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
                  <td colSpan="8" className="text-center py-8 text-gray-500 space-y-2">
                    <p>No journal vouchers recorded for the selected criteria.</p>
                    <button
                      type="button"
                      onClick={() => navigate('/vouchers/journal')}
                      className="inline-flex items-center space-x-1 px-3 py-1.5 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white rounded text-xs font-bold shadow"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Create First Journal Voucher</span>
                    </button>
                  </td>
                </tr>
              )}
            </tbody>
            {filteredRecords.length > 0 && (
              <tfoot>
                <tr className="bg-[#F1F5FA] font-bold border-t-2 border-slate-200 text-xs">
                  <td colSpan="5" className="p-2.5 text-right uppercase text-gray-700 print:hidden">
                    Grand Total ({filteredRecords.length} Journal Entries):
                  </td>
                  <td colSpan="4" className="hidden print:table-cell p-2.5 text-right uppercase text-black font-bold">
                    Grand Total ({filteredRecords.length} Entries):
                  </td>
                  <td className="p-2.5 text-right font-mono text-sm text-blue-900">
                    {formatCurrency(totalDebitSum)}
                  </td>
                  <td className="p-2.5 text-right font-mono text-sm text-emerald-900">
                    {formatCurrency(totalCreditSum)}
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
        title="Delete Journal Voucher?"
        itemName={deleteTarget ? `Journal Voucher ${deleteTarget.voucherNumber}` : ''}
        message="This will permanently delete the voucher and reverse all ledger balances."
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDeleteVoucher}
      />
    </div>
  );
};

export default JournalRegisterReport;
