import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { formatWholeCurrency, formatDate, formatCompanyPhones } from '../../utils/formatters';
import { useApp } from '../../context/AppContext';

const BillingPrintModal = ({ invoice, debtors = [], onClose }) => {
  const { company } = useApp();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!invoice) return;

    document.body.classList.add('voucher-print-open');

    const handleAfterPrint = () => {
      onCloseRef.current?.();
    };

    window.addEventListener('afterprint', handleAfterPrint);

    let raf2;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        window.print();
      });
    });

    return () => {
      cancelAnimationFrame(raf1);
      if (raf2) cancelAnimationFrame(raf2);
      window.removeEventListener('afterprint', handleAfterPrint);
      document.body.classList.remove('voucher-print-open');
    };
  }, [invoice]);

  if (!invoice) return null;

  const isKg = invoice.unit === 'KG';
  const rawQty = Number(invoice.qty) || 0;
  const effQty = Number(invoice.effectiveQty);
  const ltrQty = isKg ? (effQty > 0 ? effQty : rawQty / 1.03) : rawQty;
  const oc = Math.round(Number(invoice.otherCharges) || 0);
  const remarks = (invoice.remarks || '').trim();
  const totalAmt = Math.round(Number(invoice.amount) || 0);
  const baseAmt = oc > 0 ? Math.max(0, totalAmt - oc) : totalAmt;

  const debtor = debtors.find(d => d.name === invoice.customerName);
  const customerAddress = (invoice.customerAddress || debtor?.address || '').trim();
  const customerContact = (invoice.customerContact || debtor?.mobileNumber || debtor?.mobile || debtor?.phone || '').trim();
  const driverName = (invoice.driverName || '').trim();
  const vehicleNo = (invoice.vehicleNo || '').trim();
  const driverNo = (invoice.driverNo || '').trim();
  const hasRightDetails = Boolean(driverName || vehicleNo || driverNo);

  const companyPhone = formatCompanyPhones(company);
  const companyEmail = (company?.email || '').trim();
  const companyLocation = [company?.address, company?.city, company?.state].filter(Boolean).join(', ');
  const companyAddressLine = company?.pincode
    ? `${companyLocation}${companyLocation ? ' - ' : ''}${company.pincode}`
    : companyLocation;

  return createPortal(
    <div className="fixed -left-[9999px] top-0 w-[800px] opacity-0 pointer-events-none print:static print:left-0 print:w-full print:opacity-100 print:pointer-events-auto print:p-0 print:m-0 print:bg-white print:overflow-visible">
      <div className="bg-white w-full print:border-none print:shadow-none print:max-w-none">
        {/* Printable Bill Area */}
        <div className="p-8 print-container text-black bg-white print:p-0 font-bold">
          {/* Company Header */}
          <div className="text-center border-b-2 border-black pb-3 mb-4">
            <h1 className="text-2xl font-black uppercase tracking-wider text-[#0D47A1]">
              {company?.companyName || 'Pushti Enterprise'}
            </h1>
            {companyAddressLine && (
              <p className="text-xs font-bold text-gray-900">{companyAddressLine}</p>
            )}
            {(companyPhone || companyEmail) && (
              <p className="text-xs font-bold text-gray-900">
                {companyPhone && (
                  <>
                    <span className="font-extrabold text-black">Phone:</span> {companyPhone}
                  </>
                )}
                {companyPhone && companyEmail && <span className="mx-1 text-gray-500">|</span>}
                {companyEmail && (
                  <>
                    <span className="font-extrabold text-black">Email:</span> {companyEmail}
                  </>
                )}
              </p>
            )}
          </div>

          {/* Document Title */}
          <div className="text-center my-2">
            <span className="inline-block bg-gray-100 border-2 border-black px-4 py-0.5 text-xs font-black uppercase tracking-widest text-[#0D47A1]">
              SALES VOUCHER
            </span>
          </div>

          {/* Customer (Left) & Driver/Vehicle (Right) Info Grid — only show filled fields */}
          <div className="border-2 border-black p-3 my-3 text-xs bg-gray-50/50 font-bold flex flex-col sm:grid sm:grid-cols-2 print:grid print:grid-cols-2 gap-3 sm:gap-4">
            {/* Left Side: Customer & Date */}
            <div className="text-left space-y-1">
              {invoice.customerName && (
                <p>
                  <span className="font-extrabold text-black">Party Name:</span>{' '}
                  <span className="font-black text-black">{invoice.customerName}</span>
                </p>
              )}
              {customerAddress && (
                <p>
                  <span className="font-extrabold text-black">Address:</span>{' '}
                  <span className="font-bold text-gray-900">{customerAddress}</span>
                </p>
              )}
              {customerContact && (
                <p>
                  <span className="font-extrabold text-black">Contact No:</span>{' '}
                  <span className="font-bold text-gray-900">{customerContact}</span>
                </p>
              )}
              {invoice.date && (
                <p>
                  <span className="font-extrabold text-black">Date:</span>{' '}
                  <span className="font-bold text-black">{formatDate(invoice.date)}</span>
                </p>
              )}
            </div>

            {/* Right Side: Driver & Vehicle Details */}
            {hasRightDetails && (
              <div className="text-left sm:text-right print:text-right space-y-1">
                {driverName && (
                  <p>
                    <span className="font-extrabold text-black">Driver Name:</span>{' '}
                    <span className="font-black text-black">{driverName}</span>
                  </p>
                )}
                {vehicleNo && (
                  <p>
                    <span className="font-extrabold text-black">Vehicle No:</span>{' '}
                    <span className="font-mono font-bold text-gray-900 uppercase">{vehicleNo}</span>
                  </p>
                )}
                {driverNo && (
                  <p>
                    <span className="font-extrabold text-black">Driver No:</span>{' '}
                    <span className="font-mono font-bold text-gray-900">{driverNo}</span>
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Items Table */}
          <table className="w-full border-collapse border-2 border-black text-xs my-4 font-bold">
            <thead>
              <tr className="bg-gray-100 text-[#0D47A1]">
                <th className="border border-black p-2 text-center w-10 font-extrabold">#</th>
                <th className="border border-black p-2 text-left font-extrabold">Item Description</th>
                <th className="border border-black p-2 text-right w-24 font-extrabold">Qty</th>
                <th className="border border-black p-2 text-center w-16 font-extrabold">Unit</th>
                <th className="border border-black p-2 text-right w-24 font-extrabold">Rate (₹)</th>
                <th className="border border-black p-2 text-right w-32 font-extrabold">Amount (₹)</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-black font-bold">
                <td className="border-r border-black p-2.5 text-center text-black font-bold">1</td>
                <td className="border-r border-black p-2.5 font-bold">
                  <div className="font-bold text-black text-sm">{invoice.itemName}</div>
                </td>
                <td className="border-r border-black p-2.5 text-right font-mono font-bold text-black">
                  {ltrQty.toFixed(2)}
                </td>
                <td className="border-r border-black p-2.5 text-center font-bold text-black">
                  LTR
                </td>
                <td className="border-r border-black p-2.5 text-right font-mono font-bold text-black">
                  {Number(invoice.rate).toFixed(2)}
                </td>
                <td className="p-2.5 text-right font-mono font-black text-black text-sm">
                  {formatWholeCurrency(baseAmt)}
                </td>
              </tr>
            </tbody>
            <tfoot>
              {oc > 0 && (
                <tr className="bg-gray-50 font-bold border-t-2 border-black">
                  <td colSpan="5" className="border-r border-black p-2.5 text-right uppercase font-extrabold text-black">
                    Other Charges:
                  </td>
                  <td className="p-2.5 text-right font-mono font-bold text-black text-sm">
                    {formatWholeCurrency(oc)}
                  </td>
                </tr>
              )}
              <tr className="bg-gray-100 font-bold border-t-2 border-black">
                <td colSpan="5" className="border-r border-black p-2.5 text-right uppercase font-extrabold text-black">
                  Grand Total:
                </td>
                <td className="p-2.5 text-right font-mono font-black text-[#0D47A1] text-base">
                  {formatWholeCurrency(totalAmt)}
                </td>
              </tr>
            </tfoot>
          </table>

          {/* Formula Note */}
          <div className="border border-black p-2.5 my-3 text-xs bg-gray-50 font-bold">
            <span className="font-extrabold text-black">Calculation Note:</span>
            <p className="font-mono text-gray-900 mt-0.5">
              {isKg
                ? `Formula: ${invoice.qty} KG ÷ 1.03 = ${ltrQty.toFixed(2)} LTR × ₹${invoice.rate} = ${formatWholeCurrency(baseAmt)}${oc > 0 ? ` + Other Charges ${formatWholeCurrency(oc)}` : ''} = ${formatWholeCurrency(totalAmt)}`
                : `Formula: ${ltrQty.toFixed(2)} LTR × ₹${invoice.rate} = ${formatWholeCurrency(baseAmt)}${oc > 0 ? ` + Other Charges ${formatWholeCurrency(oc)}` : ''} = ${formatWholeCurrency(totalAmt)}`}
            </p>
          </div>

          {/* Remarks (only if filled) */}
          {remarks && (
            <div className="border border-black p-2.5 my-3 text-xs bg-gray-50 font-bold">
              <span className="font-extrabold text-black">Remarks:</span>
              <p className="text-gray-900 mt-0.5 whitespace-pre-wrap">{remarks}</p>
            </div>
          )}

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