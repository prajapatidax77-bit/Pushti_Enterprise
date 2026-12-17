import { formatDate, formatCompanyPhones } from './formatters';

const formatNum = (amount) => {
  const num = Number(amount) || 0;
  return num.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
};

const getCompanyAddressLine = (company) => {
  if (!company) return '';
  const loc = [company.address, company.city, company.state].filter(Boolean).join(', ');
  if (company.pincode) {
    return `${loc}${loc ? ' - ' : ''}${company.pincode}`;
  }
  return loc;
};

/**
 * Sanitize and deduplicate Excel worksheet tab names (max 31 chars, no []:*?/\).
 */
const sanitizeSheetName = (rawName, usedLowerNames) => {
  let cleaned = String(rawName || 'Ledger')
    .replace(/[\\/?*[\]:]/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^'+|'+$/g, '')
    .trim();

  if (!cleaned) cleaned = 'Ledger';
  if (cleaned.toLowerCase() === 'history') cleaned = 'History Ledger';

  let base = cleaned.slice(0, 31).trim() || 'Ledger';
  let candidate = base;
  let counter = 2;

  while (usedLowerNames.has(candidate.toLowerCase())) {
    const suffix = ` (${counter})`;
    candidate = `${base.slice(0, 31 - suffix.length).trim()}${suffix}`;
    counter += 1;
  }

  usedLowerNames.add(candidate.toLowerCase());
  return candidate;
};

/**
 * Export Ledger-wise All Entries to Excel with 1 dedicated worksheet per ledger.
 */
export const exportLedgerWiseExcel = async ({
  sections = [],
  startDate,
  endDate,
  company = null
}) => {
  try {
    const XLSX = await import('xlsx');
    const wb = XLSX.utils.book_new();
    const usedNames = new Set();

    const companyTitle = (company?.companyName || 'Ledger-wise Report').toUpperCase();
    const periodText = `Period: ${formatDate(startDate)} to ${formatDate(endDate)}`;

    for (const sec of sections) {
      const ledgerName = sec.ledger?.name || 'Ledger';
      const groupName = sec.ledger?.groupName || '-';
      const sheetName = sanitizeSheetName(ledgerName, usedNames);

      const opDr = sec.openingBalanceType === 'Debit' ? Number(sec.openingBalance) || 0 : 0;
      const opCr = sec.openingBalanceType === 'Credit' ? Number(sec.openingBalance) || 0 : 0;
      const opBalText = `${formatNum(sec.openingBalance)} ${sec.openingBalanceType}`;
      const clBalText = `${formatNum(sec.closingBalance)} ${sec.closingBalanceType}`;

      const aoa = [
        [companyTitle],
        [`Ledger Statement of Account  |  ${periodText}`],
        [
          `Ledger: ${ledgerName} (${groupName})`,
          '',
          '',
          `Opening: ${opBalText}`,
          '',
          `Total Dr: ${formatNum(sec.totalDebit)}`,
          `Total Cr: ${formatNum(sec.totalCredit)}`,
          `Closing: ${clBalText}`
        ],
        [],
        ['#', 'Date', 'Voucher Type', 'Voucher No', 'Particulars / Narration', 'Debit (Rs.)', 'Credit (Rs.)', 'Running Balance'],
        [
          '-',
          formatDate(startDate),
          'Opening',
          '-',
          'Opening Balance B/F',
          opDr,
          opCr,
          opBalText
        ]
      ];

      const records = sec.records || [];
      if (records.length > 0) {
        records.forEach((r, idx) => {
          const partText =
            r.narration && r.narration !== r.particulars
              ? `${r.particulars} (${r.narration})`
              : r.particulars || '-';
          aoa.push([
            idx + 1,
            formatDate(r.date),
            r.voucherType || '-',
            r.voucherNumber || '-',
            partText,
            Number(r.debit) || 0,
            Number(r.credit) || 0,
            `${formatNum(r.balance)} ${r.balanceType}`
          ]);
        });
      } else {
        aoa.push(['', '', '', '', 'No transactions recorded in this date range.', 0, 0, opBalText]);
      }

      aoa.push([
        '',
        formatDate(endDate),
        'Total',
        '-',
        `${ledgerName} Total & Closing Balance C/F`,
        Number(sec.totalDebit) || 0,
        Number(sec.totalCredit) || 0,
        clBalText
      ]);

      const ws = XLSX.utils.aoa_to_sheet(aoa);

      // Merge top banner rows cleanly
      ws['!merges'] = [
        { s: { r: 0, c: 0 }, e: { r: 0, c: 7 } },
        { s: { r: 1, c: 0 }, e: { r: 1, c: 7 } },
        { s: { r: 2, c: 0 }, e: { r: 2, c: 2 } },
        { s: { r: 2, c: 3 }, e: { r: 2, c: 4 } }
      ];

      // Apply accounting number format to numeric Debit & Credit columns (from Opening row to Closing row)
      const firstDataRow = 5; // 0-indexed row 5 (Opening Balance)
      const lastDataRow = aoa.length - 1;
      for (let r = firstDataRow; r <= lastDataRow; r++) {
        for (const c of [5, 6]) {
          const ref = XLSX.utils.encode_cell({ r, c });
          if (ws[ref] && typeof ws[ref].v === 'number') {
            ws[ref].t = 'n';
            ws[ref].z = '#,##0.00';
          }
        }
      }

      // Compute clean column widths based on table rows (skipping merged title rows 0..2)
      const tableRows = aoa.slice(4);
      const minWidths = [6, 14, 15, 16, 36, 16, 16, 22];
      const maxWidths = [8, 18, 20, 22, 62, 22, 22, 26];
      ws['!cols'] = minWidths.map((minW, colIdx) => {
        let widest = minW;
        for (const row of tableRows) {
          const val = row[colIdx];
          if (val !== null && val !== undefined) {
            const len = String(val).length + 3;
            if (len > widest) widest = len;
          }
        }
        return { wch: Math.min(widest, maxWidths[colIdx]) };
      });

      ws['!rows'] = [{ hpt: 22 }, { hpt: 18 }, { hpt: 18 }];

      XLSX.utils.book_append_sheet(wb, ws, sheetName);
    }

    const fileSuffix = sections.length === 1
      ? sanitizeSheetName(sections[0].ledger?.name || 'Ledger', new Set()).replace(/\s+/g, '_')
      : 'All_Ledgers';
    XLSX.writeFile(wb, `Ledger_Wise_${fileSuffix}_${new Date().toISOString().split('T')[0]}.xlsx`);
  } catch (err) {
    console.error('Error exporting Ledger-wise Excel:', err);
    alert('Failed to export Excel file');
  }
};

/**
 * Export Ledger-wise All Entries to PDF where every ledger starts on a fresh page,
 * followed by a Master Summary page when multiple ledgers are included.
 */
export const exportLedgerWisePDF = async ({
  sections = [],
  startDate,
  endDate,
  company = null,
  summaryStats = null
}) => {
  try {
    const { default: jsPDF } = await import('jspdf');
    await import('jspdf-autotable');

    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const marginX = 10;
    const usableWidth = pageWidth - marginX * 2;

    const companyName = (company?.companyName || 'TALLY ACCOUNTING STATEMENT').toUpperCase();
    const companyAddress = getCompanyAddressLine(company);
    const companyPhone = formatCompanyPhones(company);
    const companyEmail = (company?.email || '').trim();
    const periodText = `${formatDate(startDate)} to ${formatDate(endDate)}`;

    const drawPageHeader = (ledgerSec, subtitleLabel = 'LEDGER ACCOUNT STATEMENT') => {
      // Top navy accent bar
      doc.setFillColor(10, 61, 98);
      doc.rect(marginX, 7, usableWidth, 1.2, 'F');

      // Left: Company details
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(13);
      doc.setTextColor(10, 61, 98);
      doc.text(companyName, marginX, 14);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(71, 85, 105);
      let metaY = 18.5;
      if (companyAddress) {
        doc.text(companyAddress, marginX, metaY, { maxWidth: 165 });
        metaY += 4;
      }
      const contactParts = [];
      if (companyPhone) contactParts.push(`Phone: ${companyPhone}`);
      if (companyEmail) contactParts.push(`Email: ${companyEmail}`);
      if (contactParts.length > 0) {
        doc.text(contactParts.join('  |  '), marginX, metaY);
      }

      // Right: Statement title & period
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(13, 71, 161);
      doc.text(subtitleLabel, pageWidth - marginX, 14, { align: 'right' });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(51, 65, 85);
      doc.text(`Period: ${periodText}`, pageWidth - marginX, 18.5, { align: 'right' });
      doc.text(`Printed: ${formatDate(new Date())}`, pageWidth - marginX, 22.5, { align: 'right' });

      if (!ledgerSec) {
        doc.setDrawColor(203, 213, 225);
        doc.line(marginX, 25.5, pageWidth - marginX, 25.5);
        return 29;
      }

      // Ledger summary card box
      const boxY = 25;
      const boxH = 14;
      doc.setFillColor(241, 245, 249);
      doc.setDrawColor(180, 198, 220);
      doc.roundedRect(marginX, boxY, usableWidth, boxH, 1.5, 1.5, 'FD');

      const ledgerName = ledgerSec.ledger?.name || '-';
      const groupName = ledgerSec.ledger?.groupName || '-';
      const entryCount = (ledgerSec.records || []).length;

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(15, 23, 42);
      doc.text(ledgerName, marginX + 3, boxY + 5.8);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(71, 85, 105);
      doc.text(
        `Group: ${groupName}   |   Entries: ${entryCount}`,
        marginX + 3,
        boxY + 11
      );

      // Right side balances inside banner box
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(10, 61, 98);
      doc.text(
        `Opening: Rs. ${formatNum(ledgerSec.openingBalance)} ${ledgerSec.openingBalanceType}    |    Total Dr: Rs. ${formatNum(ledgerSec.totalDebit)}    |    Total Cr: Rs. ${formatNum(ledgerSec.totalCredit)}`,
        pageWidth - marginX - 3,
        boxY + 5.5,
        { align: 'right' }
      );

      doc.setFontSize(9.5);
      doc.setTextColor(
        ledgerSec.closingBalanceType === 'Credit' ? 6 : 13,
        ledgerSec.closingBalanceType === 'Credit' ? 95 : 71,
        ledgerSec.closingBalanceType === 'Credit' ? 70 : 161
      );
      doc.text(
        `Closing Balance: Rs. ${formatNum(ledgerSec.closingBalance)} ${ledgerSec.closingBalanceType}`,
        pageWidth - marginX - 3,
        boxY + 11.2,
        { align: 'right' }
      );

      return boxY + boxH + 4;
    };

    const columns = ['#', 'Date', 'Type', 'Vch No', 'Particulars / Narration', 'Debit (Rs.)', 'Credit (Rs.)', 'Running Balance'];

    sections.forEach((sec, secIdx) => {
      if (secIdx > 0) {
        doc.addPage();
      }

      const startY = drawPageHeader(sec, `LEDGER STATEMENT (${secIdx + 1} OF ${sections.length})`);

      const body = [
        [
          { content: '-', styles: { halign: 'center', fontStyle: 'italic', fillColor: [248, 250, 252] } },
          { content: formatDate(startDate), styles: { fontStyle: 'bold', fillColor: [248, 250, 252] } },
          { content: 'Opening', styles: { fontStyle: 'bold', fillColor: [248, 250, 252] } },
          { content: '-', styles: { fillColor: [248, 250, 252] } },
          { content: 'Opening Balance B/F', styles: { fontStyle: 'italic', fillColor: [248, 250, 252] } },
          {
            content: sec.openingBalanceType === 'Debit' ? formatNum(sec.openingBalance) : '-',
            styles: { halign: 'right', fontStyle: 'bold', fillColor: [248, 250, 252] }
          },
          {
            content: sec.openingBalanceType === 'Credit' ? formatNum(sec.openingBalance) : '-',
            styles: { halign: 'right', fontStyle: 'bold', fillColor: [248, 250, 252] }
          },
          {
            content: `${formatNum(sec.openingBalance)} ${sec.openingBalanceType === 'Credit' ? 'Cr' : 'Dr'}`,
            styles: { halign: 'right', fontStyle: 'bold', textColor: [13, 71, 161], fillColor: [248, 250, 252] }
          }
        ]
      ];

      const records = sec.records || [];
      if (records.length > 0) {
        records.forEach((r, idx) => {
          const partText =
            r.narration && r.narration !== r.particulars
              ? `${r.particulars}\n(${r.narration})`
              : r.particulars || '-';
          body.push([
            String(idx + 1),
            formatDate(r.date),
            r.voucherType || '-',
            r.voucherNumber || '-',
            partText,
            r.debit > 0 ? formatNum(r.debit) : '-',
            r.credit > 0 ? formatNum(r.credit) : '-',
            `${formatNum(r.balance)} ${r.balanceType === 'Credit' ? 'Cr' : 'Dr'}`
          ]);
        });
      } else {
        body.push([
          {
            content: 'No transactions recorded in this date range.',
            colSpan: 8,
            styles: { halign: 'center', fontStyle: 'italic', textColor: [120, 120, 120] }
          }
        ]);
      }

      const foot = [
        [
          {
            content: `${sec.ledger?.name || 'Ledger'} Total & Closing Balance C/F:`,
            colSpan: 5,
            styles: { halign: 'right', fontStyle: 'bold' }
          },
          { content: formatNum(sec.totalDebit), styles: { halign: 'right', fontStyle: 'bold' } },
          { content: formatNum(sec.totalCredit), styles: { halign: 'right', fontStyle: 'bold' } },
          {
            content: `${formatNum(sec.closingBalance)} ${sec.closingBalanceType === 'Credit' ? 'Cr' : 'Dr'}`,
            styles: { halign: 'right', fontStyle: 'bold' }
          }
        ]
      ];

      doc.autoTable({
        startY,
        head: [columns],
        body,
        foot,
        showFoot: 'lastPage',
        theme: 'grid',
        margin: { top: 14, right: marginX, bottom: 13, left: marginX },
        headStyles: {
          fillColor: [10, 61, 98],
          textColor: 255,
          fontSize: 8.5,
          fontStyle: 'bold',
          valign: 'middle'
        },
        styles: {
          fontSize: 8,
          cellPadding: 2.4,
          overflow: 'linebreak',
          valign: 'middle',
          textColor: [25, 25, 25],
          lineColor: [210, 218, 226],
          lineWidth: 0.2
        },
        alternateRowStyles: {
          fillColor: [250, 251, 253]
        },
        footStyles: {
          fillColor: [232, 238, 245],
          textColor: [10, 61, 98],
          fontStyle: 'bold',
          fontSize: 8.5
        },
        columnStyles: {
          0: { cellWidth: 10, halign: 'center' },
          1: { cellWidth: 25, halign: 'left' },
          2: { cellWidth: 22, halign: 'left' },
          3: { cellWidth: 28, halign: 'left', fontStyle: 'bold' },
          4: { cellWidth: 'auto', halign: 'left' },
          5: { cellWidth: 28, halign: 'right' },
          6: { cellWidth: 28, halign: 'right' },
          7: { cellWidth: 34, halign: 'right', fontStyle: 'bold' }
        }
      });
    });

    // Multi-ledger PDF gets a clean Master Summary & Grand Total final page
    if (sections.length > 1) {
      doc.addPage();
      const summaryStartY = drawPageHeader(null, 'ALL LEDGERS MASTER SUMMARY');

      const summaryColumns = [
        '#',
        'Ledger Name',
        'Account Group',
        'Entries',
        'Opening Balance',
        'Total Debit (Rs.)',
        'Total Credit (Rs.)',
        'Closing Balance'
      ];

      const summaryBody = sections.map((sec, idx) => [
        String(idx + 1),
        sec.ledger?.name || '-',
        sec.ledger?.groupName || '-',
        String((sec.records || []).length),
        `${formatNum(sec.openingBalance)} ${sec.openingBalanceType === 'Credit' ? 'Cr' : 'Dr'}`,
        formatNum(sec.totalDebit),
        formatNum(sec.totalCredit),
        `${formatNum(sec.closingBalance)} ${sec.closingBalanceType === 'Credit' ? 'Cr' : 'Dr'}`
      ]);

      const totalEntries = summaryStats?.totalEntries ?? sections.reduce((a, s) => a + (s.records?.length || 0), 0);
      const totalDebit = summaryStats?.totalDebit ?? sections.reduce((a, s) => a + (Number(s.totalDebit) || 0), 0);
      const totalCredit = summaryStats?.totalCredit ?? sections.reduce((a, s) => a + (Number(s.totalCredit) || 0), 0);

      const summaryFoot = [
        [
          {
            content: `GRAND TOTAL (${sections.length} Ledgers):`,
            colSpan: 3,
            styles: { halign: 'right', fontStyle: 'bold' }
          },
          { content: String(totalEntries), styles: { halign: 'center', fontStyle: 'bold' } },
          { content: '-', styles: { halign: 'right', fontStyle: 'bold' } },
          { content: formatNum(totalDebit), styles: { halign: 'right', fontStyle: 'bold' } },
          { content: formatNum(totalCredit), styles: { halign: 'right', fontStyle: 'bold' } },
          { content: '-', styles: { halign: 'right', fontStyle: 'bold' } }
        ]
      ];

      doc.autoTable({
        startY: summaryStartY,
        head: [summaryColumns],
        body: summaryBody,
        foot: summaryFoot,
        showFoot: 'lastPage',
        theme: 'grid',
        margin: { top: 14, right: marginX, bottom: 13, left: marginX },
        headStyles: {
          fillColor: [10, 61, 98],
          textColor: 255,
          fontSize: 8.5,
          fontStyle: 'bold'
        },
        styles: {
          fontSize: 8,
          cellPadding: 2.5,
          valign: 'middle',
          textColor: [25, 25, 25]
        },
        alternateRowStyles: {
          fillColor: [248, 250, 252]
        },
        footStyles: {
          fillColor: [232, 238, 245],
          textColor: [10, 61, 98],
          fontStyle: 'bold',
          fontSize: 8.5
        },
        columnStyles: {
          0: { cellWidth: 10, halign: 'center' },
          1: { cellWidth: 'auto', halign: 'left', fontStyle: 'bold' },
          2: { cellWidth: 42, halign: 'left' },
          3: { cellWidth: 18, halign: 'center' },
          4: { cellWidth: 36, halign: 'right' },
          5: { cellWidth: 32, halign: 'right' },
          6: { cellWidth: 32, halign: 'right' },
          7: { cellWidth: 38, halign: 'right', fontStyle: 'bold' }
        }
      });
    }

    // Stamp consistent page numbers across all pages
    const totalPages = doc.getNumberOfPages();
    for (let p = 1; p <= totalPages; p++) {
      doc.setPage(p);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.text(`${companyName}  •  Ledger-wise Report (${periodText})`, marginX, pageHeight - 5);
      doc.text(`Page ${p} of ${totalPages}`, pageWidth - marginX, pageHeight - 5, { align: 'right' });
    }

    const fileSuffix = sections.length === 1
      ? sanitizeSheetName(sections[0].ledger?.name || 'Ledger', new Set()).replace(/\s+/g, '_')
      : 'All_Ledgers';
    doc.save(`Ledger_Wise_${fileSuffix}_${new Date().toISOString().split('T')[0]}.pdf`);
  } catch (err) {
    console.error('Error exporting Ledger-wise PDF:', err);
    alert('Failed to export PDF file');
  }
};
