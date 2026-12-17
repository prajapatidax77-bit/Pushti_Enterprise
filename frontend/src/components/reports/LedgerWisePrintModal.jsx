import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { formatCurrency, formatDate, formatCompanyPhones } from '../../utils/formatters';

const LedgerWisePrintModal = ({
  sections = [],
  startDate,
  endDate,
  company,
  summaryStats,
  onClose
}) => {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!sections || sections.length === 0) return;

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
  }, [sections]);

  if (!sections || sections.length === 0) return null;

  const companyName = (company?.companyName || 'Tally Accounting Statement').trim();
  const companyPhone = formatCompanyPhones(company);
  const companyEmail = (company?.email || '').trim();
  const companyLocation = [company?.address, company?.city, company?.state].filter(Boolean).join(', ');
  const companyAddressLine = company?.pincode
    ? `${companyLocation}${companyLocation ? ' - ' : ''}${company.pincode}`
    : companyLocation;
  const periodLabel = `${formatDate(startDate)} to ${formatDate(endDate)}`;

  return createPortal(
    <div className="fixed -left-[9999px] top-0 w-[820px] opacity-0 pointer-events-none print:static print:left-0 print:w-full print:opacity-100 print:pointer-events-auto print:p-0 print:m-0 print:bg-white print:overflow-visible">
      <div className="ledger-print-root bg-white text-slate-900">
        {sections.map((sec, secIdx) => {
          const lid = sec.ledger?._id || secIdx;
          const entries = sec.records || [];

          return (
            <div key={lid} className="ledger-print-page">
              {/* Top Company Header */}
              <div className="ledger-print-company-header">
                <div className="ledger-print-company-name">{companyName}</div>
                {companyAddressLine && (
                  <div className="ledger-print-company-meta">{companyAddressLine}</div>
                )}
                {(companyPhone || companyEmail) && (
                  <div className="ledger-print-company-meta">
                    {companyPhone && <span>Phone: {companyPhone}</span>}
                    {companyPhone && companyEmail && <span style={{ margin: '0 6px' }}>|</span>}
                    {companyEmail && <span>Email: {companyEmail}</span>}
                  </div>
                )}
                <div className="ledger-print-title-strip">
                  <span>
                    LEDGER ACCOUNT STATEMENT ({secIdx + 1} OF {sections.length})
                  </span>
                  <span>Period: {periodLabel}</span>
                </div>
              </div>

              {/* Ledger Account Info & Balances Card */}
              <div className="ledger-print-info-box">
                <div className="ledger-print-info-left">
                  <div className="ledger-print-ledger-name">{sec.ledger?.name || '-'}</div>
                  <div className="ledger-print-info-sub">
                    <span>
                      Group: <strong>{sec.ledger?.groupName || '-'}</strong>
                    </span>
                    <span style={{ margin: '0 8px', color: '#94a3b8' }}>|</span>
                    <span>
                      Entries: <strong>{entries.length}</strong>
                    </span>
                  </div>
                </div>
                <div className="ledger-print-info-right">
                  <div>
                    Opening:{' '}
                    <strong>
                      {formatCurrency(sec.openingBalance)}{' '}
                      {sec.openingBalanceType === 'Credit' ? 'Cr' : 'Dr'}
                    </strong>
                    <span style={{ margin: '0 6px', color: '#94a3b8' }}>|</span>
                    Dr: <strong>{formatCurrency(sec.totalDebit)}</strong>
                    <span style={{ margin: '0 6px', color: '#94a3b8' }}>|</span>
                    Cr: <strong>{formatCurrency(sec.totalCredit)}</strong>
                  </div>
                  <div className="ledger-print-closing-highlight">
                    Closing Balance:{' '}
                    <span>
                      {formatCurrency(sec.closingBalance)}{' '}
                      {sec.closingBalanceType === 'Credit' ? 'Cr' : 'Dr'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Ledger Entries Table with fixed proportional column widths */}
              <table className="ledger-print-doc-table">
                <colgroup>
                  <col style={{ width: '5%' }} />
                  <col style={{ width: '11%' }} />
                  <col style={{ width: '9%' }} />
                  <col style={{ width: '11.5%' }} />
                  <col style={{ width: '27%' }} />
                  <col style={{ width: '11.5%' }} />
                  <col style={{ width: '11.5%' }} />
                  <col style={{ width: '13.5%' }} />
                </colgroup>
                <thead>
                  <tr>
                    <th style={{ textAlign: 'center' }}>#</th>
                    <th style={{ textAlign: 'left' }}>Date</th>
                    <th style={{ textAlign: 'left' }}>Type</th>
                    <th style={{ textAlign: 'left' }}>Vch No</th>
                    <th style={{ textAlign: 'left' }}>Particulars / Narration</th>
                    <th style={{ textAlign: 'right' }}>Debit (₹)</th>
                    <th style={{ textAlign: 'right' }}>Credit (₹)</th>
                    <th style={{ textAlign: 'right' }}>Balance</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="ledger-print-opening-row">
                    <td style={{ textAlign: 'center' }}>&bull;</td>
                    <td>{formatDate(startDate)}</td>
                    <td colSpan="3" style={{ fontStyle: 'italic' }}>
                      Opening Balance B/F
                    </td>
                    <td className="num">
                      {sec.openingBalanceType === 'Debit' ? formatCurrency(sec.openingBalance) : '-'}
                    </td>
                    <td className="num">
                      {sec.openingBalanceType === 'Credit' ? formatCurrency(sec.openingBalance) : '-'}
                    </td>
                    <td className="num strong">
                      {formatCurrency(sec.openingBalance)}{' '}
                      {sec.openingBalanceType === 'Credit' ? 'Cr' : 'Dr'}
                    </td>
                  </tr>

                  {entries.length > 0 ? (
                    entries.map((r, rIdx) => (
                      <tr key={`${lid}-${r.voucherId}-${rIdx}`}>
                        <td style={{ textAlign: 'center' }}>{rIdx + 1}</td>
                        <td>{formatDate(r.date)}</td>
                        <td style={{ textTransform: 'uppercase', fontSize: '7.5pt' }}>
                          {r.voucherType || '-'}
                        </td>
                        <td className="strong">{r.voucherNumber || '-'}</td>
                        <td className="particulars-cell">
                          <div>{r.particulars || '-'}</div>
                          {r.narration && r.narration !== r.particulars && (
                            <div className="narration-sub">{r.narration}</div>
                          )}
                        </td>
                        <td className="num">{r.debit > 0 ? formatCurrency(r.debit) : '-'}</td>
                        <td className="num">{r.credit > 0 ? formatCurrency(r.credit) : '-'}</td>
                        <td className="num strong">
                          {formatCurrency(r.balance)} {r.balanceType === 'Credit' ? 'Cr' : 'Dr'}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="8" style={{ textAlign: 'center', fontStyle: 'italic', color: '#64748b', padding: '10px' }}>
                        No transactions recorded in this date range.
                      </td>
                    </tr>
                  )}
                </tbody>
                <tfoot>
                  <tr className="ledger-print-total-row">
                    <td colSpan="5" style={{ textAlign: 'right', textTransform: 'uppercase' }}>
                      {sec.ledger?.name} Total &amp; Closing Balance C/F:
                    </td>
                    <td className="num">{formatCurrency(sec.totalDebit)}</td>
                    <td className="num">{formatCurrency(sec.totalCredit)}</td>
                    <td className="num">
                      {formatCurrency(sec.closingBalance)}{' '}
                      {sec.closingBalanceType === 'Credit' ? 'Cr' : 'Dr'}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          );
        })}

        {/* Final Summary Page for Multi-Ledger Print */}
        {sections.length > 1 && (
          <div className="ledger-print-page">
            <div className="ledger-print-company-header">
              <div className="ledger-print-company-name">{companyName}</div>
              {companyAddressLine && (
                <div className="ledger-print-company-meta">{companyAddressLine}</div>
              )}
              <div className="ledger-print-title-strip">
                <span>ALL LEDGERS MASTER SUMMARY ({sections.length} LEDGERS)</span>
                <span>Period: {periodLabel}</span>
              </div>
            </div>

            <table className="ledger-print-doc-table">
              <colgroup>
                <col style={{ width: '5%' }} />
                <col style={{ width: '25%' }} />
                <col style={{ width: '18%' }} />
                <col style={{ width: '7%' }} />
                <col style={{ width: '12%' }} />
                <col style={{ width: '10.5%' }} />
                <col style={{ width: '10.5%' }} />
                <col style={{ width: '12%' }} />
              </colgroup>
              <thead>
                <tr>
                  <th style={{ textAlign: 'center' }}>#</th>
                  <th style={{ textAlign: 'left' }}>Ledger Name</th>
                  <th style={{ textAlign: 'left' }}>Account Group</th>
                  <th style={{ textAlign: 'center' }}>Entries</th>
                  <th style={{ textAlign: 'right' }}>Opening Bal</th>
                  <th style={{ textAlign: 'right' }}>Debit (₹)</th>
                  <th style={{ textAlign: 'right' }}>Credit (₹)</th>
                  <th style={{ textAlign: 'right' }}>Closing Bal</th>
                </tr>
              </thead>
              <tbody>
                {sections.map((sec, idx) => (
                  <tr key={`summary-${sec.ledger?._id || idx}`}>
                    <td style={{ textAlign: 'center' }}>{idx + 1}</td>
                    <td className="strong">{sec.ledger?.name || '-'}</td>
                    <td>{sec.ledger?.groupName || '-'}</td>
                    <td style={{ textAlign: 'center' }}>{(sec.records || []).length}</td>
                    <td className="num">
                      {formatCurrency(sec.openingBalance)}{' '}
                      {sec.openingBalanceType === 'Credit' ? 'Cr' : 'Dr'}
                    </td>
                    <td className="num">{formatCurrency(sec.totalDebit)}</td>
                    <td className="num">{formatCurrency(sec.totalCredit)}</td>
                    <td className="num strong">
                      {formatCurrency(sec.closingBalance)}{' '}
                      {sec.closingBalanceType === 'Credit' ? 'Cr' : 'Dr'}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="ledger-print-total-row">
                  <td colSpan="3" style={{ textAlign: 'right', textTransform: 'uppercase' }}>
                    Grand Total ({summaryStats?.ledgerCount ?? sections.length} Ledgers):
                  </td>
                  <td style={{ textAlign: 'center' }}>{summaryStats?.totalEntries ?? 0}</td>
                  <td className="num">-</td>
                  <td className="num">{formatCurrency(summaryStats?.totalDebit ?? 0)}</td>
                  <td className="num">{formatCurrency(summaryStats?.totalCredit ?? 0)}</td>
                  <td className="num">-</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};

export default LedgerWisePrintModal;
