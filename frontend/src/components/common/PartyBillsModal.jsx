import React, { useEffect } from 'react';
import { Eye, X, FileText } from 'lucide-react';
import { formatCurrency, formatDate } from '../../utils/formatters';

/**
 * Resolves the visible (max 3 in party-wise mode) bill rows and their dates.
 */
export const getPartyBillDisplayData = (record, viewMode) => {
  if (viewMode === 'party' && Array.isArray(record?.bills) && record.bills.length > 0) {
    return {
      rows: record.bills.slice(0, 3).map((sub) => ({
        billNo: sub.billNo,
        billDate: sub.billDate,
        isOpening: Boolean(
          sub.isOpening || sub.billNo === 'OPENING-BAL' || sub.billNo === 'OPENING-ADV'
        )
      })),
      totalCount: record.bills.length,
      hasMore: record.bills.length > 3
    };
  }

  const parts =
    viewMode === 'party'
      ? String(record?.billNo || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : [record?.billNo].filter(Boolean);

  return {
    rows: parts.slice(0, 3).map((num) => ({
      billNo: num,
      billDate: record?.billDate,
      isOpening: num === 'OPENING-BAL' || num === 'OPENING-ADV'
    })),
    totalCount: parts.length,
    hasMore: parts.length > 3
  };
};

/**
 * Renders up to 3 bill numbers in party-wise mode (one per line) and a View button when more exist.
 */
export const PartyBillNoCell = ({
  record,
  billNo,
  viewMode,
  textClass = 'text-blue-900',
  buttonClass = 'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100',
  onViewAll
}) => {
  const source = record || { billNo };
  const { rows, totalCount, hasMore } = getPartyBillDisplayData(source, viewMode);

  if (rows.length === 0) {
    return <span className={`font-mono font-bold text-xs ${textClass}`}>-</span>;
  }

  return (
    <div className="space-y-1">
      {rows.map((row, idx) => (
        <div key={`${row.billNo}-${idx}`} className="h-5 flex items-center gap-1.5 whitespace-nowrap">
          <span
            className={`font-mono font-bold text-xs ${
              row.isOpening ? 'text-amber-800' : textClass
            }`}
          >
            {row.billNo}
          </span>
          {viewMode === 'party' && hasMore && idx === rows.length - 1 && (
            <button
              type="button"
              onClick={onViewAll}
              title={`View all ${totalCount} bill numbers`}
              className={`no-print print:hidden inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-sans font-bold transition-colors cursor-pointer ${buttonClass}`}
            >
              <Eye className="w-3 h-3" />
              <span>View ({totalCount})</span>
            </button>
          )}
        </div>
      ))}
    </div>
  );
};

/**
 * Renders the matching date(s) aligned row-by-row with PartyBillNoCell.
 */
export const PartyBillDateCell = ({ record, viewMode }) => {
  const { rows } = getPartyBillDisplayData(record, viewMode);

  if (rows.length === 0) {
    return <span className="font-mono text-xs text-gray-700">-</span>;
  }

  return (
    <div className="space-y-1">
      {rows.map((row, idx) => (
        <div
          key={`${row.billNo}-date-${idx}`}
          className="h-5 flex items-center justify-center whitespace-nowrap font-mono text-xs text-gray-700"
        >
          {formatDate(row.billDate)}
        </div>
      ))}
    </div>
  );
};

/**
 * Modal displaying all bill numbers and bill-wise breakdown for a selected party.
 */
export const PartyBillsModal = ({
  partyRecord,
  billNoLabel = 'Bill / Ref No',
  settledLabel = 'Received',
  accentColor = 'indigo',
  onClose
}) => {
  useEffect(() => {
    if (!partyRecord) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [partyRecord, onClose]);

  if (!partyRecord) return null;

  const billNumbers = String(partyRecord.billNo || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const bills = Array.isArray(partyRecord.bills) ? partyRecord.bills : [];

  const isOrange = accentColor === 'orange';
  const headerAccent = isOrange ? 'bg-orange-50 border-orange-200 text-orange-950' : 'bg-indigo-50 border-indigo-200 text-indigo-950';
  const badgeClass = isOrange ? 'bg-rose-50 text-rose-900 border-rose-200' : 'bg-blue-50 text-blue-900 border-blue-200';
  const billNoText = isOrange ? 'text-rose-800' : 'text-blue-800';

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[1px] p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-xl border border-slate-200 shadow-2xl w-full max-w-3xl max-h-[85vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className={`px-4 py-3 border-b flex items-center justify-between ${headerAccent}`}>
          <div className="flex items-center space-x-2">
            <FileText className="w-4 h-4 shrink-0" />
            <div>
              <h3 className="text-sm font-bold leading-tight">
                {partyRecord.partyName} — All {billNoLabel}s ({billNumbers.length})
              </h3>
              <p className="text-[11px] text-slate-600">
                Complete list of consolidated bills and current settlement status
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-black/10 text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 overflow-y-auto space-y-4">
          {/* All Bill Numbers Chips */}
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
              {billNoLabel} List ({billNumbers.length})
            </div>
            <div className="flex flex-wrap gap-1.5">
              {billNumbers.map((num, i) => (
                <span
                  key={`${num}-${i}`}
                  className={`font-mono text-xs font-bold px-2.5 py-1 rounded border ${badgeClass}`}
                >
                  {num}
                </span>
              ))}
            </div>
          </div>

          {/* Bill Breakdown Table */}
          {bills.length > 0 && (
            <div className="border border-slate-200 rounded-lg overflow-hidden">
              <div className="bg-slate-50 px-3 py-2 border-b border-slate-200 text-xs font-bold text-slate-700">
                Bill-wise Details ({bills.length} {bills.length === 1 ? 'record' : 'records'})
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-slate-50/70 border-b border-slate-200 text-slate-600">
                      <th className="p-2 text-center w-10">#</th>
                      <th className="p-2 text-left">{billNoLabel}</th>
                      <th className="p-2 text-left">Date</th>
                      <th className="p-2 text-right">Bill Total (₹)</th>
                      <th className="p-2 text-right">{settledLabel} (₹)</th>
                      <th className="p-2 text-right">Balance Due (₹)</th>
                      <th className="p-2 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bills.map((sub, sIdx) => {
                      const subAdv = sub.status === 'Advance' || sub.settledAmount > sub.totalAmount;
                      const subPaid = sub.status === 'Paid' || sub.status === 'Settled';
                      return (
                        <tr key={sub._id || sIdx} className="border-b border-slate-100 hover:bg-slate-50">
                          <td className="p-2 text-center font-mono text-slate-500">{sIdx + 1}</td>
                          <td className={`p-2 font-mono font-bold ${billNoText}`}>{sub.billNo}</td>
                          <td className="p-2 font-mono text-slate-600">{formatDate(sub.billDate)}</td>
                          <td className="p-2 text-right font-mono font-semibold">
                            {formatCurrency(sub.totalAmount)}
                          </td>
                          <td className="p-2 text-right font-mono text-emerald-700">
                            {formatCurrency(sub.settledAmount)}
                          </td>
                          <td className="p-2 text-right font-mono font-bold">
                            {subAdv ? (
                              <span className="text-purple-700">
                                {formatCurrency(sub.advanceAmount || sub.settledAmount - sub.totalAmount)}
                              </span>
                            ) : subPaid ? (
                              <span className="text-emerald-700">{formatCurrency(0)}</span>
                            ) : (
                              <span className={isOrange ? 'text-orange-900' : 'text-red-700'}>
                                {formatCurrency(sub.balanceAmount)}
                              </span>
                            )}
                          </td>
                          <td className="p-2 text-center">
                            <span className="font-semibold text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                              {sub.status}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs">
          <div className="flex flex-wrap items-center gap-4 text-slate-600">
            <span>
              Total Billed: <strong className="font-mono text-slate-900">{formatCurrency(partyRecord.totalAmount)}</strong>
            </span>
            <span>
              {settledLabel}: <strong className="font-mono text-emerald-700">{formatCurrency(partyRecord.settledAmount)}</strong>
            </span>
            <span>
              Balance: <strong className="font-mono text-rose-700">{formatCurrency(partyRecord.balanceAmount)}</strong>
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold rounded text-xs cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
