import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Printer, X } from 'lucide-react';
import { formatCurrency, formatDate, formatCompanyPhones } from '../../utils/formatters';
import { useApp } from '../../context/AppContext';

const VoucherPrintModal = ({ voucher, onClose }) => {
  const { company } = useApp();

  useEffect(() => {
    document.body.classList.add('voucher-print-open');
    return () => {
      document.body.classList.remove('voucher-print-open');
    };
  }, []);

  if (!voucher) return null;

  const handlePrint = () => {
    window.print();
  };

  return createPortal(
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 overflow-y-auto print:static print:p-0 print:m-0 print:bg-white print:overflow-visible">
      <div className="bg-white rounded-lg shadow-2xl max-w-3xl w-full border border-gray-300 overflow-hidden print:border-none print:shadow-none print:max-w-none">
        {/* Modal Controls */}
        <div className="no-print bg-[#0D47A1] text-white px-4 py-2.5 flex items-center justify-between">
          <div className="font-semibold text-sm flex items-center space-x-2">
            <Printer className="w-4 h-4 text-sky-300" />
            <span>Print Preview - {voucher.voucherType} Voucher ({voucher.voucherNumber})</span>
          </div>
          <div className="flex items-center space-x-2">
            <button
              onClick={handlePrint}
              className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1 rounded text-xs font-semibold shadow flex items-center space-x-1"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Now</span>
            </button>
            <button
              onClick={onClose}
              className="text-gray-300 hover:text-white p-1 rounded"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Document Area */}
        <div className="p-8 print-container text-black bg-white print:p-0 font-bold">
          {/* Company Header */}
          <div className="text-center border-b-2 border-black pb-3 mb-4">
            <h1 className="text-2xl font-black uppercase tracking-wider text-[#0D47A1]">{company?.companyName || 'Tally Prime Solutions'}</h1>
            <p className="text-xs font-bold text-gray-900">
              {company?.address ? `${company.address}, ` : ''}{company?.city || ''}, {company?.state || ''} {company?.pincode ? `- ${company.pincode}` : ''}
            </p>
            <p className="text-xs font-bold text-gray-900">
              <span className="font-extrabold text-black">Phone No:</span> {formatCompanyPhones(company) || '-'} <span className="mx-1 text-gray-500">|</span> <span className="font-extrabold text-black">Email:</span> {company?.email || '-'}
            </p>
          </div>

          {/* Document Title */}
          <div className="text-center my-2">
            <span className="inline-block bg-gray-100 border-2 border-black px-4 py-0.5 text-xs font-black uppercase tracking-widest text-[#0D47A1]">
              {voucher.voucherType} Voucher
            </span>
          </div>

          {/* Voucher Info Grid */}
          <div className="grid grid-cols-2 gap-4 border-2 border-black p-3 my-3 text-xs bg-gray-50/50 font-bold">
            <div>
              <p><span className="font-extrabold text-black">Voucher No:</span> <span className="font-mono font-black text-blue-900">{voucher.voucherNumber}</span></p>
              <p><span className="font-extrabold text-black">Date:</span> <span className="font-bold text-black">{formatDate(voucher.date)}</span></p>
              {voucher.partyName && (
                <p className="mt-1"><span className="font-extrabold text-black">Party Name:</span> <span className="font-black text-black">{voucher.partyName}</span></p>
              )}
              {voucher.bankCashLedgerName && (
                <p><span className="font-extrabold text-black">A/c (Cash/Bank):</span> <span className="font-bold text-black">{voucher.bankCashLedgerName}</span></p>
              )}
            </div>

            <div className="text-right font-bold">
              {voucher.supplierInvoiceNo && (
                <p><span className="font-extrabold text-black">Supplier Inv No:</span> <span className="font-mono font-bold text-black">{voucher.supplierInvoiceNo}</span></p>
              )}
              {voucher.referenceType && voucher.referenceType !== 'None' && (
                <p><span className="font-extrabold text-black">Ref:</span> <span className="font-bold text-black">{voucher.referenceType} ({voucher.referenceNo || '-'})</span></p>
              )}
              <p><span className="font-extrabold text-black">Status:</span> <span className="text-emerald-800 font-black">{voucher.status}</span></p>
            </div>
          </div>

          {/* Entries Table */}
          <table className="w-full border-collapse border-2 border-black text-xs my-4 font-bold">
            <thead>
              <tr className="bg-gray-100 text-[#0D47A1]">
                <th className="border border-black p-2 text-left w-12 font-extrabold">#</th>
                <th className="border border-black p-2 text-left font-extrabold">Particulars / Account</th>
                <th className="border border-black p-2 text-right w-28 font-extrabold">Debit (₹)</th>
                <th className="border border-black p-2 text-right w-28 font-extrabold">Credit (₹)</th>
              </tr>
            </thead>
            <tbody>
              {voucher.entries?.map((e, idx) => (
                <tr key={idx} className="border-b border-black font-bold">
                  <td className="border-r border-black p-2 text-center text-black font-bold">{idx + 1}</td>
                  <td className="border-r border-black p-2 font-bold">
                    <div className="font-bold text-black">{e.ledgerName}</div>
                    {e.particulars && <div className="text-[11px] text-gray-800 font-bold italic">{e.particulars}</div>}
                  </td>
                  <td className="border-r border-black p-2 text-right font-mono font-bold text-black">
                    {e.entryType === 'Debit' ? formatCurrency(e.amount) : '-'}
                  </td>
                  <td className="p-2 text-right font-mono font-bold text-black">
                    {e.entryType === 'Credit' ? formatCurrency(e.amount) : '-'}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-gray-100 font-bold border-t-2 border-black">
                <td colSpan="2" className="border-r border-black p-2 text-right uppercase font-extrabold text-black">Total:</td>
                <td className="border-r border-black p-2 text-right font-mono font-black text-[#0D47A1]">{formatCurrency(voucher.totalDebit)}</td>
                <td className="p-2 text-right font-mono font-black text-[#0D47A1]">{formatCurrency(voucher.totalCredit)}</td>
              </tr>
            </tfoot>
          </table>

          {/* Narration */}
          {voucher.narration && (
            <div className="border border-black p-2.5 my-3 text-xs bg-gray-50 font-bold">
              <span className="font-extrabold text-black">Narration:</span>
              <p className="font-bold text-black mt-0.5">{voucher.narration}</p>
            </div>
          )}

          {/* Signatures */}
          <div className="grid grid-cols-3 gap-6 pt-16 text-center text-xs text-black border-t border-black mt-12 font-bold">
            <div>
              <div className="border-t-2 border-black pt-1 font-extrabold text-black">Prepared By</div>
            </div>
            <div>
              <div className="border-t-2 border-black pt-1 font-extrabold text-black">Verified By</div>
            </div>
            <div>
              <div className="border-t-2 border-black pt-1 font-extrabold text-black">Authorized Signatory</div>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default VoucherPrintModal;
