  export const exportToExcel = async (data, fileName = 'Report') => {
    try {
      const XLSX = await import('xlsx');
      const ws = XLSX.utils.json_to_sheet(data);

      // Auto-fit column widths with padding so data never overflows cell boundaries / lines
      if (data && data.length > 0) {
        const colKeys = Object.keys(data[0]);
        const colWidths = colKeys.map(key => {
          let maxLen = key.length;
          data.forEach(row => {
            const val = row[key];
            if (val !== null && val !== undefined) {
              const strLen = String(val).length;
              if (strLen > maxLen) maxLen = strLen;
            }
          });
          return { wch: Math.min(Math.max(maxLen + 4, 12), 60) };
        });
        ws['!cols'] = colWidths;
      }

      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
      XLSX.writeFile(wb, `${fileName}_${new Date().toISOString().split('T')[0]}.xlsx`);
    } catch (err) {
      console.error('Error exporting to Excel:', err);
      alert('Failed to export Excel file');
    }
  };

    export const exportToPDF = async ({ title, columns, rows, foot = null, columnStyles = null, fileName = 'Report', companyName = '' }) => {
      try {
        const { default: jsPDF } = await import('jspdf');
        await import('jspdf-autotable');
        const doc = new jsPDF('landscape');

        // Clean rupee symbols which cause Helvetica to print stray "'" characters
        const sanitize = (val) => {
          if (typeof val === 'string') {
            return val.replace(/₹\s?/g, '').trim();
          }
          if (val && typeof val === 'object' && val.content) {
            return {
              ...val,
              content: typeof val.content === 'string' ? val.content.replace(/₹\s?/g, '').trim() : val.content
            };
          }
          return val;
        };

        const cleanColumns = columns.map(c => typeof c === 'string' ? c.replace(/₹/g, 'Rs.') : c);
        const cleanRows = rows.map(row => row.map(cell => sanitize(cell)));
        const cleanFoot = foot ? foot.map(row => row.map(cell => sanitize(cell))) : null;

        // Header - Clean title only (entries focus)
        doc.setFontSize(13);
        doc.setTextColor(13, 71, 161); // Blue
        if (companyName) {
          doc.text(companyName, 14, 12);
          doc.setFontSize(10);
          doc.setTextColor(60, 60, 60);
          doc.text(title, 14, 18);
        } else {
          doc.text(title, 14, 14);
        }

        const autoTableConfig = {
          startY: companyName ? 22 : 18,
          head: [cleanColumns],
          body: cleanRows,
          theme: 'grid',
          margin: { top: 20, right: 10, bottom: 12, left: 10 },
          headStyles: {
            fillColor: [25, 118, 210],
            textColor: 255,
            fontSize: 8.5,
            fontStyle: 'bold',
            halign: 'left'
          },
          styles: {
            fontSize: 7.5,
            cellPadding: 2.5,
            overflow: 'linebreak',
            valign: 'middle'
          },
          alternateRowStyles: {
            fillColor: [248, 249, 250]
          }
        };

        if (columnStyles) {
          autoTableConfig.columnStyles = columnStyles;
        }

        if (cleanFoot && cleanFoot.length > 0) {
          autoTableConfig.foot = cleanFoot;
          autoTableConfig.footStyles = {
            fillColor: [232, 238, 245],
            textColor: [13, 71, 161],
            fontStyle: 'bold',
            fontSize: 8
          };
        }

        doc.autoTable(autoTableConfig);

        doc.save(`${fileName}_${new Date().toISOString().split('T')[0]}.pdf`);
      } catch (err) {
        console.error('Error exporting to PDF:', err);
        alert('Failed to export PDF file');
      }
    };
