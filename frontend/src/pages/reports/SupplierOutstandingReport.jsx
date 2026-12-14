import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../../services/api';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { exportToExcel, exportToPDF } from '../../utils/exportUtils';
import { PartyBillNoCell, PartyBillDateCell, PartyBillsModal } from '../../components/common/PartyBillsModal';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Sparkles,
  FileSpreadsheet,
  FileText,
  Printer,
  Search,
  RefreshCw,
  ShoppingBag,
  CreditCard,
  Wallet,
  ChevronDown,
  ChevronRight,
  Layers,
  ListFilter
} from 'lucide-react';

const SupplierOutstandingReport = () => {
  const [searchParams] = useSearchParams();
  const partyLedgerId = searchParams.get('partyLedgerId') || '';

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [viewMode, setViewMode] = useState('party'); // 'party' (1 entry per supplier) | 'bill'
  const [expandedParties, setExpandedParties] = useState({});
  const [selectedPartyBills, setSelectedPartyBills] = useState(null);

  const toggleExpand = (id) => {
    setExpandedParties(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const fetchOutstanding = async () => {
    try {
      setLoading(true);
      const res = await api.get('/reports/outstanding/supplier', {
        params: { partyLedgerId, status: statusFilter }
      });
      if (res.data) setData(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOutstanding();
  }, [partyLedgerId, statusFilter]);

  const sourceRecords = viewMode === 'bill'
    ? (data?.billRecords || data?.detailedBills || data?.records || [])
    : (data?.partyRecords || data?.records || []);

  const filteredRecords = sourceRecords.filter(r => {
    if (!search) return true;
    const s = search.toLowerCase();
    return (
      r.partyName?.toLowerCase().includes(s) ||
      r.billNo?.toLowerCase().includes(s) ||
      r.status?.toLowerCase().includes(s)
    );
  });

  const handleExportExcel = () => {
    const rows = filteredRecords.map(r => {
      const hasPartyBills = viewMode === 'party' && Array.isArray(r.bills) && r.bills.length > 0;
      return {
        'Supplier Name': r.partyName,
        'Bill / Inv No': hasPartyBills ? r.bills.map(sub => sub.billNo).join(', ') : r.billNo,
        'Bill Date': hasPartyBills ? r.bills.map(sub => formatDate(sub.billDate)).join(', ') : formatDate(r.billDate),
        'Total Amount (₹)': r.totalAmount,
        'Paid Amount (₹)': r.settledAmount,
        'Balance Due (₹)': r.balanceAmount,
        'Advance Amount (₹)': r.advanceAmount || 0,
        'Status': r.status
      };
    });
    exportToExcel(rows, 'Supplier_Outstanding_Payables');
  };

  const handleExportPDF = () => {
    const columns = ['Supplier Name', 'Bill / Inv No', 'Date', 'Billed Amt (₹)', 'Paid (₹)', 'Balance Due (₹)', 'Status'];
    const rows = filteredRecords.map(r => {
      const hasPartyBills = viewMode === 'party' && Array.isArray(r.bills) && r.bills.length > 0;
      return [
        r.partyName,
        hasPartyBills ? r.bills.map(sub => sub.billNo).join('\n') : r.billNo,
        hasPartyBills ? r.bills.map(sub => formatDate(sub.billDate)).join('\n') : formatDate(r.billDate),
        formatCurrency(r.totalAmount),
        formatCurrency(r.settledAmount),
        r.status === 'Advance' ? `Adv: ${formatCurrency(r.advanceAmount)}` : formatCurrency(r.balanceAmount),
        r.status
      ];
    });
    exportToPDF({
      title: 'Supplier Outstanding Report (Accounts Payable Status)',
      columns,
      rows,
      fileName: 'Supplier_Outstanding_Payables'
    });
  };

  return (
    <div className="space-y-4">
      {/* Title & Action Buttons */}
      <div className="no-print print:hidden bg-white p-4 rounded-2xl border border-slate-200/90 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center space-x-2">
          <div className="p-2 bg-orange-50 text-orange-700 rounded border border-orange-100 shrink-0">
            <AlertCircle className="w-5 h-5 text-orange-600" />
          </div>
          <div>
            <h1 className="text-sm font-bold text-indigo-950 uppercase tracking-wide">
              Supplier Outstanding &bull; Accounts Payable
            </h1>
            <p className="text-[11px] text-gray-500">
              Procurement liabilities: Pending Bills, Fully Paid Invoices, and Advance Payments to Suppliers
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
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

      {/* Clean Print Header */}
      <div className="hidden print:block mb-3 text-center border-b-2 border-black pb-2">
        <h2 className="text-base font-bold uppercase tracking-wide">Supplier Outstanding Report</h2>
        <div className="text-xs text-gray-700 font-mono">Accounts Payable Status</div>
      </div>

      {/* KPI Cards: Total Invoiced, Paid, Pending, Advance */}
      <div className="no-print print:hidden grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-white p-3 rounded border border-gray-200 shadow-sm border-l-4 border-l-blue-600">
          <div className="flex items-center justify-between text-gray-500 text-[11px] uppercase font-semibold">
            <span>Total Procurement</span>
            <ShoppingBag className="w-3.5 h-3.5 text-blue-600" />
          </div>
          <div className="text-base font-bold font-mono text-gray-900 mt-1">
            {formatCurrency(data?.totalInvoicedAmount || 0)}
          </div>
        </div>

        <div className="bg-white p-3 rounded border border-gray-200 shadow-sm border-l-4 border-l-emerald-600">
          <div className="flex items-center justify-between text-gray-500 text-[11px] uppercase font-semibold">
            <span>Total Paid Out</span>
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
          </div>
          <div className="text-base font-bold font-mono text-emerald-700 mt-1">
            {formatCurrency(data?.totalSettledAmount || 0)}
          </div>
        </div>

        <div className="bg-white p-3 rounded border border-gray-200 shadow-sm border-l-4 border-l-orange-600">
          <div className="flex items-center justify-between text-gray-500 text-[11px] uppercase font-semibold">
            <span>Pending Payables</span>
            <Clock className="w-3.5 h-3.5 text-orange-600" />
          </div>
          <div className="text-base font-bold font-mono text-orange-800 mt-1">
            {formatCurrency(data?.totalPendingAmount || 0)}
          </div>
        </div>

        <div className="bg-white p-3 rounded border border-gray-200 shadow-sm border-l-4 border-l-purple-600">
          <div className="flex items-center justify-between text-gray-500 text-[11px] uppercase font-semibold">
            <span>Supplier Advance</span>
            <Sparkles className="w-3.5 h-3.5 text-purple-600" />
          </div>
          <div className="text-base font-bold font-mono text-purple-700 mt-1">
            {formatCurrency(data?.totalAdvanceAmount || 0)}
          </div>
        </div>
      </div>

      {/* Filter Tabs & Search Bar */}
      <div className="no-print print:hidden bg-white p-4 rounded-2xl border border-slate-200/90 shadow-sm flex flex-wrap items-center justify-between gap-3">
        {/* Status Filter Tabs */}
        <div className="flex items-center space-x-1.5 text-xs">
          <button
            onClick={() => setStatusFilter('All')}
            className={`px-3 py-1 rounded font-semibold transition-colors ${statusFilter === 'All'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
          >
            All ({data?.counts?.all || 0})
          </button>
          <button
            onClick={() => setStatusFilter('Pending')}
            className={`px-3 py-1 rounded font-semibold transition-colors ${statusFilter === 'Pending'
              ? 'bg-orange-700 text-white shadow-sm'
              : 'bg-orange-50 text-orange-800 hover:bg-orange-100'
              }`}
          >
            Pending ({data?.counts?.pending || 0})
          </button>
          <button
            onClick={() => setStatusFilter('Paid')}
            className={`px-3 py-1 rounded font-semibold transition-colors ${statusFilter === 'Paid'
              ? 'bg-emerald-700 text-white shadow-sm'
              : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
              }`}
          >
            Paid ({data?.counts?.paid || 0})
          </button>
          <button
            onClick={() => setStatusFilter('Advance')}
            className={`px-3 py-1 rounded font-semibold transition-colors ${statusFilter === 'Advance'
              ? 'bg-purple-700 text-white shadow-sm'
              : 'bg-purple-50 text-purple-800 hover:bg-purple-100'
              }`}
          >
            Advance ({data?.counts?.advance || 0})
          </button>
        </div>

        {/* View Mode Toggle */}
        <div className="flex items-center bg-gray-100 p-0.5 rounded border border-gray-300 text-xs">
          <button
            onClick={() => setViewMode('party')}
            className={`px-2.5 py-1 rounded flex items-center space-x-1 font-medium transition-colors ${viewMode === 'party' ? 'bg-indigo-900 text-white shadow-xs' : 'text-gray-600 hover:text-gray-900'
              }`}
            title="Consolidate by Supplier (1 Entry per Party)"
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Party-wise</span>
          </button>
          <button
            onClick={() => setViewMode('bill')}
            className={`px-2.5 py-1 rounded flex items-center space-x-1 font-medium transition-colors ${viewMode === 'bill' ? 'bg-indigo-900 text-white shadow-xs' : 'text-gray-600 hover:text-gray-900'
              }`}
            title="Show each individual bill separately"
          >
            <ListFilter className="w-3.5 h-3.5" />
            <span>Bill-wise</span>
          </button>
        </div>

        {/* Search Input */}
        <div className="flex-1 relative max-w-xs">
          <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-2.5" />
          <input
            type="text"
            placeholder="Search by supplier or invoice no..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 border border-slate-200 rounded text-xs focus:outline-none focus:border-indigo-500"
          />
        </div>
      </div>

      {/* Data Table */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="tally-table w-full min-w-[700px]">
            <thead>
              <tr>
                <th className="w-10">#</th>
                <th className="w-[250px]">Supplier / Vendor Name</th>
                <th className="min-w-[195px] w-52">Supplier Inv / Bill No</th>
                <th className="w-[150px] ">Date</th>
                <th className="w-[150px] text-right">Bill Total (₹)</th>
                <th className="w-[150px] text-right">Paid (₹)</th>
                <th className="w-[150px] text-right">Balance Due (₹)</th>
                <th className="w-[150px] text-center">Status</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="8" className="text-center py-8 text-gray-500">
                    <RefreshCw className="w-4 h-4 animate-spin inline mr-1.5 text-indigo-600" />
                    Loading supplier accounts and payables data...
                  </td>
                </tr>
              ) : filteredRecords.length > 0 ? (
                filteredRecords.map((b, idx) => {
                  const isAdvance = b.status === 'Advance' || (b.advanceAmount > 0) || (b.settledAmount > b.totalAmount);
                  const isPaid = (b.status === 'Paid' || b.status === 'Settled') && !isAdvance;
                  const isPartial = (b.status === 'Partially Paid' || b.status === 'Partially Settled') && !isAdvance;
                  const isPending = !isPaid && !isAdvance && !isPartial;
                  const isExpanded = !!expandedParties[b._id];
                  const hasBills = b.bills && b.bills.length > 1;

                  return (
                    <React.Fragment key={b._id || idx}>
                      <tr
                        className={
                          isAdvance
                            ? 'bg-purple-50/50 hover:bg-purple-50'
                            : isPaid
                              ? 'bg-emerald-50/30 hover:bg-emerald-50/50'
                              : 'hover:bg-gray-50'
                        }
                      >
                        <td className="text-center text-gray-500 font-mono">
                          <div className="flex items-center justify-center space-x-1">
                            {hasBills && viewMode === 'party' && (
                              <button
                                onClick={() => toggleExpand(b._id)}
                                className="p-0.5 rounded hover:bg-gray-200 text-gray-600 transition-colors"
                                title={isExpanded ? 'Collapse bill details' : 'Expand bill details'}
                              >
                                {isExpanded ? (
                                  <ChevronDown className="w-3.5 h-3.5 text-blue-700" />
                                ) : (
                                  <ChevronRight className="w-3.5 h-3.5 text-gray-500" />
                                )}
                              </button>
                            )}
                            <span>{idx + 1}</span>
                          </div>
                        </td>
                        <td className="font-bold text-gray-900">
                          <div className="flex items-center flex-wrap gap-1.5">
                            <span>{b.partyName}</span>
                            {hasBills && viewMode === 'party' && (
                              <button
                                onClick={() => toggleExpand(b._id)}
                                className="text-[10px] bg-blue-100 text-blue-800 px-1.5 py-0.2 rounded font-semibold hover:bg-blue-200 transition-colors cursor-pointer"
                              >
                                {b.bills.length} Bills
                              </button>
                            )}
                            {/* {isAdvance && (
                              <span className="text-[10px] text-purple-700 bg-purple-100 px-1.5 py-0.5 rounded font-semibold uppercase">
                                Advance Paid
                              </span>
                            )} */}
                          </div>
                        </td>
                        <td>
                          <PartyBillNoCell
                            record={b}
                            viewMode={viewMode}
                            textClass="text-rose-900"
                            buttonClass="bg-orange-50 text-orange-700 border-orange-200 hover:bg-orange-100"
                            onViewAll={() => setSelectedPartyBills(b)}
                          />
                        </td>
                        <td className="text-center">
                          <PartyBillDateCell record={b} viewMode={viewMode} />
                        </td>

                        {/* Total Amount */}
                        <td className="text-right font-mono font-semibold text-gray-900">
                          {formatCurrency(b.totalAmount)}
                        </td>

                        {/* Paid Amount */}
                        <td className="text-right font-mono font-semibold text-emerald-700">
                          {formatCurrency(b.settledAmount)}
                        </td>

                        {/* Balance Due */}
                        <td className="text-right font-mono font-bold">
                          {isAdvance ? (
                            <span className="text-purple-800 bg-purple-100 px-2 py-0.5 rounded text-xs font-mono font-bold border border-purple-200">
                              {formatCurrency(b.advanceAmount || (b.settledAmount > b.totalAmount ? b.settledAmount - b.totalAmount : 0))}
                            </span>
                          ) : isPaid ? (
                            <span className="text-emerald-700 flex items-center justify-end space-x-1">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 inline mr-1" />
                              <span>{formatCurrency(0)}</span>
                            </span>
                          ) : (
                            <span className="text-orange-900 text-sm">
                              {formatCurrency(b.balanceAmount)}
                            </span>
                          )}
                        </td>

                        {/* Status Badge */}
                        <td className="text-center">
                          {isPaid && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                              <CheckCircle2 className="w-3 h-3 mr-1 text-emerald-600" />
                              PAID
                            </span>
                          )}
                          {isPending && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold bg-orange-100 text-orange-800 border border-orange-300">
                              <Clock className="w-3 h-3 mr-1 text-orange-600" />
                              PENDING
                            </span>
                          )}
                          {isPartial && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold bg-sky-100 text-sky-800 border border-sky-300">
                              <AlertCircle className="w-3 h-3 mr-1 text-sky-600" />
                              PARTIAL
                            </span>
                          )}
                          {isAdvance && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold bg-purple-100 text-purple-800 border border-purple-300">
                              <Sparkles className="w-3 h-3 mr-1 text-purple-600" />
                              ADVANCE
                            </span>
                          )}
                        </td>
                      </tr>

                      {/* Expandable Sub-table for Party's Individual Bills */}
                      {isExpanded && hasBills && viewMode === 'party' && (
                        <tr className="bg-blue-50/40">
                          <td colSpan="8" className="p-3 pl-10">
                            <div className="bg-white rounded border border-blue-200 overflow-hidden shadow-xs">
                              <div className="bg-blue-100/60 px-3 py-1.5 text-xs font-semibold text-blue-900 flex justify-between items-center">
                                <span>Bill-wise Breakdown for {b.partyName} ({b.bills.length} bills / transactions)</span>
                                <span className="text-[11px] text-blue-700">Consolidated into 1 Party Record above</span>
                              </div>
                              <table className="w-full text-xs">
                                <thead>
                                  <tr className="bg-gray-50 border-b border-gray-200 text-gray-600">
                                    <th className="p-1.5 text-left">Bill / Ref No</th>
                                    <th className="p-1.5 text-left">Date</th>
                                    <th className="p-1.5 text-right">Bill Total (₹)</th>
                                    <th className="p-1.5 text-right">Paid (₹)</th>
                                    <th className="p-1.5 text-right">Balance Due (₹)</th>
                                    <th className="p-1.5 text-center">Status</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {b.bills.map((sub, sIdx) => {
                                    const subAdv = sub.status === 'Advance' || (sub.settledAmount > sub.totalAmount);
                                    const subPaid = sub.status === 'Paid' || sub.status === 'Settled';
                                    return (
                                      <tr key={sub._id || sIdx} className="border-b border-gray-100 hover:bg-gray-50">
                                        <td className="p-1.5 font-mono font-bold text-rose-800">{sub.billNo}</td>
                                        <td className="p-1.5 font-mono text-gray-600">{formatDate(sub.billDate)}</td>
                                        <td className="p-1.5 text-right font-mono font-semibold">{formatCurrency(sub.totalAmount)}</td>
                                        <td className="p-1.5 text-right font-mono text-emerald-700">{formatCurrency(sub.settledAmount)}</td>
                                        <td className="p-1.5 text-right font-mono font-bold">
                                          {subAdv ? (
                                            <span className="text-purple-700 font-bold"> {formatCurrency(sub.advanceAmount || (sub.settledAmount - sub.totalAmount))}</span>
                                          ) : subPaid ? (
                                            <span className="text-emerald-700 font-bold">{formatCurrency(0)}</span>
                                          ) : (
                                            <span className="text-orange-900 font-bold">{formatCurrency(sub.balanceAmount)}</span>
                                          )}
                                        </td>
                                        <td className="p-1.5 text-center">
                                          <span className="font-semibold text-[10px] px-1.5 py-0.5 rounded bg-gray-100 text-gray-700">
                                            {sub.status}
                                          </span>
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              ) : (
                <tr>
                  <td colSpan="8" className="text-center py-8 text-gray-500">
                    No supplier records found matching this status filter.
                  </td>
                </tr>
              )
              }
            </tbody>

            {/* Table Footer Totals */}
            {filteredRecords.length > 0 && (
              <tfoot>
                <tr className="bg-slate-50 font-bold border-t-2 border-slate-200 text-xs">
                  <td colSpan="4" className="p-2.5 text-right uppercase text-gray-700">
                    Filtered Totals:
                  </td>
                  <td className="p-2.5 text-right font-mono text-gray-900">
                    {formatCurrency(filteredRecords.reduce((sum, r) => sum + r.totalAmount, 0))}
                  </td>
                  <td className="p-2.5 text-right font-mono text-emerald-800">
                    {formatCurrency(filteredRecords.reduce((sum, r) => sum + (r.settledAmount || 0), 0))}
                  </td>
                  <td className="p-2.5 text-right font-mono text-sm">
                    {(() => {
                      const totalPend = filteredRecords.reduce((sum, r) => sum + (r.balanceAmount || 0), 0);
                      const totalAdv = filteredRecords.reduce((sum, r) => sum + (r.advanceAmount || (r.isAdvance ? Math.max(0, (r.settledAmount || 0) - (r.totalAmount || 0)) : 0)), 0);
                      const net = totalPend - totalAdv;
                      if (net < 0) {
                        return (
                          <span className="text-purple-800 bg-purple-100 px-2 py-0.5 rounded font-bold border border-purple-200">
                            {formatCurrency(Math.abs(net))}
                          </span>
                        );
                      } else if (net > 0) {
                        return <span className="text-orange-950 font-bold">{formatCurrency(net)}</span>;
                      } else {
                        return <span className="text-emerald-700 font-bold">{formatCurrency(0)}</span>;
                      }
                    })()}
                  </td>
                  <td></td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>

      <PartyBillsModal
        partyRecord={selectedPartyBills}
        billNoLabel="Supplier Inv / Bill No"
        settledLabel="Paid"
        accentColor="orange"
        onClose={() => setSelectedPartyBills(null)}
      />
    </div >
  );
};

export default SupplierOutstandingReport;
