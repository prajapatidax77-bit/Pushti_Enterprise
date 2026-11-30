import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Printer, X } from 'lucide-react';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { useApp } from '../../context/AppContext';

const BillingPrintModal = ({ invoice, debtors = [], onClose }) => {
  const { company } = useApp();

  useEffect(() => {
    document.body.classList.add('voucher-print-open');
    return () => {
      document.body.classList.remove('voucher-print-open');
    };
  }, []);

  if (!invoice) return null;

  const handlePrint = () => {
    window.print();
  };

  const isKg = invoice.unit === 'KG';

  const debtor = debtors.find(d => d.name === invoice.customerName);
  const customerAddress = invoice.customerAddress || debtor?.address || '';
  const customerContact = invoice.customerContact || debtor?.mobileNumber || debtor?.mobile || debtor?.phone || '';

  return createPortal(
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 overflow-y-auto print:static print:p-0 print:m-0 print:bg-white print:overflow-visible">
      <div className="bg-white rounded-lg shadow-2xl max-w-3xl w-full border border-gray-300 overflow-hidden print:border-none print:shadow-none print:max-w-none">
        {/* Modal Controls (Hidden in Print) */}
        <div className="no-print bg-[#0D47A1] text-white px-4 py-2.5 flex items-center justify-between">
          <div className="font-semibold text-sm flex items-center space-x-2">
            <Printer className="w-4 h-4 text-sky-300" />
            <span>Print Preview - Bill / Invoice ({invoice.customerName || 'Bill'})</span>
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
              title="Close Preview"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Bill Area */}
        <div className="p-8 print-container text-black bg-white print:p-0 font-bold">
          {/* Company Header */}
          <div className="text-center border-b-2 border-black pb-3 mb-4">
            <h1 className="text-2xl font-black uppercase tracking-wider text-[#0D47A1]">
              {company?.companyName || 'Pushti Enterprise'}
            </h1>
            <p className="text-xs font-bold text-gray-900">
              {company?.address ? `${company.address}, ` : ''}
              {company?.city || ''}, {company?.state || ''}{' '}
              {company?.pincode ? `- ${company.pincode}` : ''}
            </p>
            <p className="text-xs font-bold text-gray-900">
              <span className="font-extrabold text-black">Phone:</span>{' '}
              {company?.mobileNumber || company?.phoneNumber || '-'}{' '}
              <span className="mx-1 text-gray-500">|</span>{' '}
              <span className="font-extrabold text-black">Email:</span> {company?.email || '-'}
            </p>
          </div>

          {/* Document Title */}
          <div className="text-center my-2">
            <span className="inline-block bg-gray-100 border-2 border-black px-4 py-0.5 text-xs font-black uppercase tracking-widest text-[#0D47A1]">
              Tax Invoice / Bill
            </span>
          </div>

          {/* Customer (Left) & Driver/Vehicle (Right) Info Grid */}
          <div className="border-2 border-black p-3 my-3 text-xs bg-gray-50/50 font-bold flex flex-col sm:grid sm:grid-cols-2 print:grid print:grid-cols-2 gap-3 sm:gap-4">
            {/* Left Side: Customer & Date */}
            <div className="text-left space-y-1">
              <p>
                <span className="font-extrabold text-black">Customer :</span>{' '}
                <span className="font-black text-black">{invoice.customerName}</span>
              </p>
              <p>
                <span className="font-extrabold text-black">Address:</span>{' '}
                <span className="font-bold text-gray-900">{customerAddress || '-'}</span>
              </p>
              <p>
                <span className="font-extrabold text-black">Contact No:</span>{' '}
                <span className="font-bold text-gray-900">{customerContact || '-'}</span>
              </p>
              <p>
                <span className="font-extrabold text-black">Date:</span>{' '}
                <span className="font-bold text-black">{formatDate(invoice.date)}</span>
              </p>
            </div>

            {/* Right Side: Driver & Vehicle Details */}
            <div className="text-left sm:text-right print:text-right space-y-1">
              <p>
                <span className="font-extrabold text-black">Driver Name:</span>{' '}
                <span className="font-black text-black">{invoice.driverName || '-'}</span>
              </p>
              <p>
                <span className="font-extrabold text-black">Vehicle No:</span>{' '}
                <span className="font-mono font-bold text-gray-900 uppercase">{invoice.vehicleNo || '-'}</span>
              </p>
              <p>
                <span className="font-extrabold text-black">Driver No:</span>{' '}
                <span className="font-mono font-bold text-gray-900">{invoice.driverNo || '-'}</span>
              </p>
            </div>
          </div>

          {/* Items Table */}
          <table className="w-full border-collapse border-2 border-black text-xs my-4 font-bold">
            <thead>
              <tr className="bg-gray-100 text-[#0D47A1]">
                <th className="border border-black p-2 text-center w-10 font-extrabold">#</th>
                <th className="border border-black p-2 text-left font-extrabold">Item Description</th>
                <th className="border border-black p-2 text-right w-24 font-extrabold">Qty</th>
                <th className="border border-black p-2 text-center w-16 font-extrabold">Unit</th>
                {/* <th className="border border-black p-2 text-right w-28 font-extrabold">
                  {isKg ? 'Effective Qty' : 'Billing Qty'}
                </th> */}
                <th className="border border-black p-2 text-right w-24 font-extrabold">Rate (₹)</th>
                <th className="border border-black p-2 text-right w-32 font-extrabold">Amount (₹)</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-black font-bold">
                <td className="border-r border-black p-2.5 text-center text-black font-bold">1</td>
                <td className="border-r border-black p-2.5 font-bold">
                  <div className="font-bold text-black text-sm">{invoice.itemName}</div>
                  {/* {isKg && (
                    <div className="text-[10px] text-gray-700 italic mt-0.5">
                      Formula applied: Qty ({invoice.qty}) ÷ 1.03 = {Number(invoice.effectiveQty).toFixed(3)} KG
                    </div>
                  )} */}
                </td>
                <td className="border-r border-black p-2.5 text-right font-mono font-bold text-black">
                  {invoice.qty}
                </td>
                <td className="border-r border-black p-2.5 text-center font-bold text-black">
                  {invoice.unit}
                </td>
                {/* <td className="border-r border-black p-2.5 text-right font-mono font-bold text-black">
                  {isKg ? Number(invoice.effectiveQty).toFixed(3) : invoice.qty}
                </td> */}
                <td className="border-r border-black p-2.5 text-right font-mono font-bold text-black">
                  {Number(invoice.rate).toFixed(2)}
                </td>
                <td className="p-2.5 text-right font-mono font-black text-black text-sm">
                  {formatCurrency(invoice.amount)}
                </td>
              </tr>
            </tbody>
            <tfoot>
              <tr className="bg-gray-100 font-bold border-t-2 border-black">
                <td colSpan="5" className="border-r border-black p-2.5 text-right uppercase font-extrabold text-black">
                  Grand Total:
                </td>
                <td className="p-2.5 text-right font-mono font-black text-[#0D47A1] text-base">
                  {formatCurrency(invoice.amount)}
                </td>
              </tr>
            </tfoot>
          </table>

          {/* Formula Note */}
          <div className="border border-black p-2.5 my-3 text-xs bg-gray-50 font-bold">
            <span className="font-extrabold text-black">Calculation Note:</span>
            <p className="font-mono text-gray-900 mt-0.5">
              {isKg
                ? `Formula: ${invoice.qty} KG ÷ 1.03 = ${Number(invoice.effectiveQty).toFixed(3)} KG × ₹${invoice.rate} = ${formatCurrency(invoice.amount)}`
                : `Formula: ${invoice.qty} LTR × ₹${invoice.rate} = ${formatCurrency(invoice.amount)}`}
            </p>
          </div>

          {/* Signatures */}
          <div className="grid grid-cols-2 gap-8 pt-16 text-center text-xs text-black border-t border-black mt-12 font-bold">
            <div>
              <div className="border-t-2 border-black pt-1 font-extrabold text-black">Prepared By</div>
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

export default BillingPrintModal;