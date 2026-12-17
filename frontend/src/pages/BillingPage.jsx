import React, { useState, useEffect, useMemo } from 'react';
import {
  Receipt,
  PlusCircle,
  Pencil,
  Trash2,
  Printer,
  Download,
  RotateCcw,
  Search,
  Check,
  FileSpreadsheet,
  FileText,
  Calculator,
  UserCheck,
  RefreshCw
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../services/api';
import { useApp } from '../context/AppContext';
import {
  formatCurrency,
  formatWholeCurrency,
  formatDate,
  formatInputDate,
  formatCompanyPhones
} from '../utils/formatters';
import { exportToExcel, exportToPDF } from '../utils/exportUtils';
import BillingPrintModal from '../components/billing/BillingPrintModal';
import SearchableSelect from '../components/common/SearchableSelect';
import DeleteConfirmModal from '../components/common/DeleteConfirmModal';

const LEGACY_LOCAL_STORAGE_KEY = 'tally_billing_records_v1';

const BillingPage = () => {
  const { company } = useApp();

  // Invoices list from Backend Database
  const [invoices, setInvoices] = useState([]);
  const [loadingInvoices, setLoadingInvoices] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Sundry Debtors customers list
  const [debtors, setDebtors] = useState([]);
  const [loadingDebtors, setLoadingDebtors] = useState(false);
  const [isCustomCustomer, setIsCustomCustomer] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  // Form State
  const [formData, setFormData] = useState({
    id: null,
    customerName: '',
    customCustomerName: '',
    customerAddress: '',
    customerContact: '',
    date: formatInputDate(new Date()),
    driverName: '',
    vehicleNo: '',
    driverNo: '',
    itemName: '',
    qty: '',
    unit: 'KG', // 'KG' or 'LTR'
    rate: '',
    otherCharges: '',
    remarks: ''
  });

  const [editingId, setEditingId] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [printInvoice, setPrintInvoice] = useState(null);

  // Fetch Billing records from backend (and migrate legacy localStorage records once) + Sundry Debtors
  useEffect(() => {
    const fetchInitialData = async () => {
      try {
        setLoadingInvoices(true);
        setLoadingDebtors(true);

        // One-time migration if legacy localStorage billing records exist
        try {
          const legacyRaw = localStorage.getItem(LEGACY_LOCAL_STORAGE_KEY);
          if (legacyRaw) {
            const legacyItems = JSON.parse(legacyRaw);
            if (Array.isArray(legacyItems) && legacyItems.length > 0) {
              await api.post('/billing/bulk', { items: legacyItems });
            }
            localStorage.removeItem(LEGACY_LOCAL_STORAGE_KEY);
          }
        } catch (migrationErr) {
          console.error('Legacy billing migration warning:', migrationErr);
        }

        const [billingRes, debtorsRes] = await Promise.all([
          api.get('/billing'),
          api.get('/ledgers', { params: { groups: 'Sundry Debtors,Sundry Creditors' } })
        ]);

        const billingList = Array.isArray(billingRes?.data)
          ? billingRes.data
          : Array.isArray(billingRes)
            ? billingRes
            : [];
        setInvoices(billingList);

        const ledgerList = Array.isArray(debtorsRes?.data)
          ? debtorsRes.data
          : debtorsRes?.data?.data || [];
        const filtered = ledgerList.filter(
          (l) =>
            l.groupName === 'Sundry Debtors' ||
            l.groupName === 'Sundry Creditors' ||
            l.ledgerType === 'Customer' ||
            l.ledgerType === 'Supplier'
        );
        setDebtors(filtered);
      } catch (err) {
        console.error('Failed to load billing page data:', err);
      } finally {
        setLoadingInvoices(false);
        setLoadingDebtors(false);
      }
    };

    fetchInitialData();
  }, []);

  // Calculation logic:
  // If unit === 'KG': effectiveQty = QTY / 1.03, Amount = (QTY / 1.03) * rate + otherCharges
  // If unit === 'LTR': effectiveQty = QTY, Amount = QTY * rate + otherCharges
  const calculation = useMemo(() => {
    const q = parseFloat(formData.qty) || 0;
    const r = parseFloat(formData.rate) || 0;
    const oc = parseFloat(formData.otherCharges) || 0;
    if (q <= 0 || r <= 0) {
      return { effectiveQty: 0, baseAmount: 0, otherCharges: oc, amount: 0, formulaStr: '' };
    }

    if (formData.unit === 'KG') {
      const effQty = q / 1.03;
      const rawBaseAmt = effQty * r;
      const amt = Math.round(rawBaseAmt + oc);
      const ocRounded = Math.round(oc);
      const baseAmt = ocRounded > 0 ? Math.max(0, amt - ocRounded) : amt;
      const chargeStr = ocRounded > 0 ? ` + ₹${ocRounded} (Other Charges)` : '';
      return {
        effectiveQty: effQty,
        baseAmount: baseAmt,
        otherCharges: ocRounded,
        amount: amt,
        formulaStr: `${q} KG ÷ 1.03 = ${effQty.toFixed(2)} LTR × ₹${r} = ₹${baseAmt}${chargeStr} = ₹${amt}`
      };
    }

    const rawBaseAmt = q * r;
    const amt = Math.round(rawBaseAmt + oc);
    const ocRounded = Math.round(oc);
    const baseAmt = ocRounded > 0 ? Math.max(0, amt - ocRounded) : amt;
    const chargeStr = ocRounded > 0 ? ` + ₹${ocRounded} (Other Charges)` : '';
    return {
      effectiveQty: q,
      baseAmount: baseAmt,
      otherCharges: ocRounded,
      amount: amt,
      formulaStr: `${q} LTR × ₹${r} = ₹${baseAmt}${chargeStr} = ₹${amt}`
    };
  }, [formData.qty, formData.unit, formData.rate, formData.otherCharges]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleCustomerSelect = (e) => {
    const val = e.target.value;
    if (val === '__custom__') {
      setIsCustomCustomer(true);
      setFormData((prev) => ({
        ...prev,
        customerName: '',
        customCustomerName: '',
        customerAddress: '',
        customerContact: ''
      }));
    } else {
      setIsCustomCustomer(false);
      const selected = debtors.find((d) => d.name === val);
      setFormData((prev) => ({
        ...prev,
        customerName: val,
        customCustomerName: '',
        customerAddress: selected?.address || '',
        customerContact: selected?.mobileNumber || selected?.mobile || selected?.phone || ''
      }));
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setIsCustomCustomer(false);
    setFormData({
      id: null,
      customerName: '',
      customCustomerName: '',
      customerAddress: '',
      customerContact: '',
      date: formatInputDate(new Date()),
      driverName: '',
      vehicleNo: '',
      driverNo: '',
      itemName: '',
      qty: '',
      unit: 'KG',
      rate: '',
      otherCharges: '',
      remarks: ''
    });
  };

  const handleSaveInvoice = async (e) => {
    e.preventDefault();
    if (saving) return;

    const finalCustomer = isCustomCustomer
      ? formData.customCustomerName.trim()
      : formData.customerName.trim();

    if (!finalCustomer) {
      toast.error('Please select or enter Party Name');
      return;
    }

    if (!formData.itemName.trim()) {
      toast.error('Please enter Item Name');
      return;
    }

    const q = parseFloat(formData.qty);
    const r = parseFloat(formData.rate);
    const oc = parseFloat(formData.otherCharges) || 0;

    if (isNaN(q) || q <= 0) {
      toast.error('Please enter valid Quantity (> 0)');
      return;
    }

    if (isNaN(r) || r <= 0) {
      toast.error('Please enter valid Rate (> 0)');
      return;
    }

    if (oc < 0) {
      toast.error('Other Charges cannot be negative');
      return;
    }

    const { effectiveQty, amount } = calculation;

    const selected = debtors.find((d) => d.name === finalCustomer);
    const finalAddress = formData.customerAddress || selected?.address || '';
    const finalContact =
      formData.customerContact ||
      selected?.mobileNumber ||
      selected?.mobile ||
      selected?.phone ||
      '';

    const payload = {
      customerName: finalCustomer,
      customerAddress: finalAddress,
      customerContact: finalContact,
      date: formData.date,
      driverName: formData.driverName?.trim() || '',
      vehicleNo: formData.vehicleNo?.trim() || '',
      driverNo: formData.driverNo?.trim() || '',
      itemName: formData.itemName.trim(),
      qty: q,
      unit: formData.unit,
      rate: r,
      otherCharges: oc,
      remarks: formData.remarks?.trim() || '',
      effectiveQty,
      amount
    };

    try {
      setSaving(true);
      if (editingId) {
        const res = await api.put(`/billing/${editingId}`, payload);
        const updatedRecord = res?.data || { ...payload, _id: editingId };
        setInvoices((prev) =>
          prev.map((item) => ((item._id || item.id) === editingId ? updatedRecord : item))
        );
        toast.success(`Bill for ${finalCustomer} updated successfully!`);
        resetForm();
      } else {
        const res = await api.post('/billing', payload);
        const createdRecord = res?.data;
        if (createdRecord) {
          setInvoices((prev) => [createdRecord, ...prev]);
        }
        toast.success(`Bill for ${finalCustomer} saved to database!`);
        resetForm();
      }
    } catch (err) {
      // handled by ApiService interceptor
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (item) => {
    const itemId = item._id || item.id;
    setEditingId(itemId);

    const found = debtors.some((d) => d.name === item.customerName);
    const debtor = debtors.find((d) => d.name === item.customerName);
    const addr = item.customerAddress || debtor?.address || '';
    const cont =
      item.customerContact || debtor?.mobileNumber || debtor?.mobile || debtor?.phone || '';

    setIsCustomCustomer(!found);
    setFormData({
      id: itemId,
      customerName: found ? item.customerName : '__custom__',
      customCustomerName: found ? '' : item.customerName,
      customerAddress: addr,
      customerContact: cont,
      date: formatInputDate(item.date),
      driverName: item.driverName || '',
      vehicleNo: item.vehicleNo || '',
      driverNo: item.driverNo || '',
      itemName: item.itemName,
      qty: item.qty,
      unit: item.unit,
      rate: item.rate,
      otherCharges: item.otherCharges || '',
      remarks: item.remarks || ''
    });

    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = (id, name) => {
    setDeleteTarget({ type: 'single', id, name });
  };

  const handleClearAll = () => {
    if (invoices.length === 0) return;
    setDeleteTarget({ type: 'all' });
  };

  const confirmDeleteBilling = async () => {
    if (!deleteTarget || deleting) return;
    try {
      setDeleting(true);
      if (deleteTarget.type === 'all') {
        await api.delete('/billing');
        setInvoices([]);
        localStorage.removeItem(LEGACY_LOCAL_STORAGE_KEY);
        resetForm();
        toast.success('All billing records cleared');
      } else {
        const { id } = deleteTarget;
        await api.delete(`/billing/${id}`);
        setInvoices((prev) => prev.filter((item) => (item._id || item.id) !== id));
        toast.success('Bill deleted');
        if (editingId === id) {
          resetForm();
        }
      }
      setDeleteTarget(null);
    } catch (err) {
      // handled by ApiService interceptor
    } finally {
      setDeleting(false);
    }
  };

  // Filtered invoices for search
  const filteredInvoices = useMemo(() => {
    if (!searchTerm.trim()) return invoices;
    const term = searchTerm.toLowerCase();
    return invoices.filter(
      (inv) =>
        (inv.customerName || '').toLowerCase().includes(term) ||
        (inv.driverName || '').toLowerCase().includes(term) ||
        (inv.vehicleNo || '').toLowerCase().includes(term) ||
        (inv.driverNo || '').toLowerCase().includes(term) ||
        (inv.itemName || '').toLowerCase().includes(term) ||
        (inv.remarks || '').toLowerCase().includes(term) ||
        formatDate(inv.date).toLowerCase().includes(term) ||
        formatInputDate(inv.date).includes(term)
    );
  }, [invoices, searchTerm]);

  // Helper: always compute quantity in LTR (for KG, qty / 1.03)
  const getLtrQty = (item) => {
    const q = Number(item?.qty) || 0;
    if (item?.unit === 'KG') {
      const eff = Number(item?.effectiveQty);
      return eff > 0 ? eff : q / 1.03;
    }
    return q;
  };

  // Totals
  const totalAmount = useMemo(() => {
    return filteredInvoices.reduce((sum, item) => sum + Math.round(Number(item.amount) || 0), 0);
  }, [filteredInvoices]);

  const totalQty = useMemo(() => {
    return filteredInvoices.reduce((sum, item) => sum + getLtrQty(item), 0);
  }, [filteredInvoices]);

  // Export full table to Excel
  const handleExportTableExcel = () => {
    if (filteredInvoices.length === 0) {
      toast.error('No billing records to export');
      return;
    }
    const hasOtherCharges = filteredInvoices.some((inv) => (Number(inv.otherCharges) || 0) > 0);
    const hasRemarks = filteredInvoices.some((inv) => Boolean((inv.remarks || '').trim()));

    const rows = filteredInvoices.map((inv, idx) => {
      const row = {
        '#': idx + 1,
        'Date': formatDate(inv.date),
        'Party Name': inv.customerName,
        'Vehicle No': inv.vehicleNo || '-',
        'Driver Name': inv.driverName || '-',
        'Driver Contact': inv.driverNo || '-',
        'Item Name': inv.itemName,
        'Qty Entered': inv.qty,
        'Unit': inv.unit,
        'Effective Qty (LTR)': Number(getLtrQty(inv).toFixed(2)),
        'Rate (₹)': inv.rate
      };
      if (hasOtherCharges) {
        row['Other Charges (₹)'] = Number(inv.otherCharges) || 0;
      }
      if (hasRemarks) {
        row['Remarks'] = inv.remarks || '-';
      }
      row['Calculation Formula'] =
        inv.unit === 'KG' ? `(${inv.qty} / 1.03) * ${inv.rate}` : `${inv.qty} * ${inv.rate}`;
      row['Amount (₹)'] = Math.round(Number(inv.amount) || 0);
      return row;
    });

    const totalRow = {
      '#': '',
      'Date': '',
      'Party Name': '',
      'Vehicle No': '',
      'Driver Name': '',
      'Driver Contact': '',
      'Item Name': '',
      'Qty Entered': '',
      'Unit': 'LTR',
      'Effective Qty (LTR)': Number(totalQty.toFixed(2)),
      'Rate (₹)': 'TOTAL BILLING AMOUNT:'
    };
    if (hasOtherCharges) {
      totalRow['Other Charges (₹)'] = '';
    }
    if (hasRemarks) {
      totalRow['Remarks'] = '';
    }
    totalRow['Calculation Formula'] = '';
    totalRow['Amount (₹)'] = totalAmount;
    rows.push(totalRow);

    exportToExcel(rows, 'Billing_Records_Report');
  };

  // Export full table to PDF
  const handleExportTablePDF = () => {
    if (filteredInvoices.length === 0) {
      toast.error('No billing records to export');
      return;
    }
    const hasOtherCharges = filteredInvoices.some((inv) => (Number(inv.otherCharges) || 0) > 0);
    const hasRemarks = filteredInvoices.some((inv) => Boolean((inv.remarks || '').trim()));

    const columns = [
      '#',
      'Date',
      'Party Name',
      'Vehicle No',
      'Driver Name',
      'Driver No',
      'Item Name',
      'Qty',
      'Unit',
      'Rate (₹)'
    ];
    if (hasOtherCharges) columns.push('Other Chg (₹)');
    if (hasRemarks) columns.push('Remarks');
    columns.push('Amount (₹)');

    const rows = filteredInvoices.map((inv, idx) => {
      const r = [
        String(idx + 1),
        formatDate(inv.date),
        inv.customerName,
        inv.vehicleNo || '-',
        inv.driverName || '-',
        inv.driverNo || '-',
        inv.itemName,
        getLtrQty(inv).toFixed(2),
        'LTR',
        formatCurrency(inv.rate)
      ];
      if (hasOtherCharges) {
        r.push(Number(inv.otherCharges) > 0 ? formatCurrency(Number(inv.otherCharges)) : '-');
      }
      if (hasRemarks) {
        r.push(inv.remarks || '-');
      }
      r.push(formatWholeCurrency(inv.amount));
      return r;
    });

    const foot = [
      [
        {
          content: 'TOTAL BILLING AMOUNT:',
          colSpan: columns.length - 1,
          styles: { halign: 'right', fontStyle: 'bold' }
        },
        {
          content: formatWholeCurrency(totalAmount),
          styles: { halign: 'right', fontStyle: 'bold' }
        }
      ]
    ];

    exportToPDF({
      title: 'Billing Summary Report',
      columns,
      rows,
      foot,
      fileName: 'Billing_Summary_Report',
      companyName: company?.companyName || ''
    });
  };

  // Single Invoice PDF Generation (Sale Voucher / Purchase Voucher)
  const handleDownloadSingleInvoicePDF = async (item, voucherType = 'SALE') => {
    try {
      const isPurchase = voucherType === 'PURCHASE';
      const voucherBadgeText = isPurchase ? 'PURCHASE VOUCHER' : 'SALE VOUCHER';
      const voucherSubtitle = isPurchase ? 'Purchase Voucher' : 'Sale Voucher';
      const { default: jsPDF } = await import('jspdf');
      await import('jspdf-autotable');
      const doc = new jsPDF('portrait');
      const pageWidth = doc.internal.pageSize.getWidth(); // 210mm
      const marginX = 14;
      const contentWidth = pageWidth - marginX * 2; // 182mm

      // Measure Company Header lines first for dynamic banner height
      const compName = (company?.companyName || 'PUSHTI ENTERPRISE').toUpperCase();
      const compAddr = [company?.address, company?.city, company?.state, company?.pincode]
        .filter(Boolean)
        .join(', ');
      const compPhone = formatCompanyPhones(company);
      const compEmail = (company?.email || '').trim();
      const contactParts = [];
      if (compPhone) contactParts.push(`Phone: ${compPhone}`);
      if (compEmail) contactParts.push(`Email: ${compEmail}`);

      doc.setFontSize(8.2);
      const addrLines = compAddr ? doc.splitTextToSize(compAddr, 118) : [];
      const contactLine = contactParts.join('  |  ');
      const contactLines = contactLine ? doc.splitTextToSize(contactLine, 118) : [];

      const headerH =
        16 +
        (addrLines.length > 0 ? addrLines.length * 4 + 1 : 0) +
        (contactLines.length > 0 ? contactLines.length * 4 + 1 : 0);
      const bannerH = Math.max(25, headerH + 2);

      // Top Full-Width Navy Header Banner inside card (x=10..200)
      doc.setFillColor(10, 61, 98); // #0A3D62
      doc.rect(10, 10, pageWidth - 20, bannerH, 'F');

      // Subtle sky accent bottom edge on banner
      doc.setFillColor(56, 189, 248); // sky-400
      doc.rect(10, 10 + bannerH, pageWidth - 20, 1.1, 'F');

      // Left: Company Name, Address & Contact
      let hy = 18.5;
      doc.setFontSize(15);
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.text(compName, marginX + 1, hy);
      hy += 5.2;

      doc.setFontSize(8.2);
      doc.setTextColor(226, 232, 240);
      doc.setFont('helvetica', 'normal');
      if (addrLines.length > 0) {
        doc.text(addrLines, marginX + 1, hy);
        hy += addrLines.length * 4 + 0.8;
      }
      if (contactLines.length > 0) {
        doc.text(contactLines, marginX + 1, hy);
      }

      // Right: Voucher Pill + Date
      const badgeW = isPurchase ? 48 : 42;
      const badgeH = 7;
      const badgeX = pageWidth - marginX - badgeW - 1;
      const badgeY = 14.5;
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(badgeX, badgeY, badgeW, badgeH, 1.4, 1.4, 'F');
      doc.setFontSize(9.5);
      doc.setTextColor(10, 61, 98);
      doc.setFont('helvetica', 'bold');
      doc.text(voucherBadgeText, badgeX + badgeW / 2, badgeY + 4.8, { align: 'center' });

      if (item.date) {
        doc.setFontSize(8.2);
        doc.setTextColor(224, 242, 254);
        doc.setFont('helvetica', 'bold');
        doc.text(`Date: ${formatDate(item.date)}`, pageWidth - marginX - 3, badgeY + badgeH + 5, {
          align: 'right'
        });
      }

      // Party & Vehicle Details — only filled fields
      const debtor = debtors.find((d) => d.name === item.customerName);
      const customerAddress = (item.customerAddress || debtor?.address || '').trim();
      const customerContact = (
        item.customerContact ||
        debtor?.mobileNumber ||
        debtor?.mobile ||
        debtor?.phone ||
        ''
      ).trim();
      const driverName = (item.driverName || '').trim();
      const vehicleNo = (item.vehicleNo || '').trim();
      const driverNo = (item.driverNo || '').trim();
      const remarks = (item.remarks || '').trim();

      const leftItems = [];
      if (item.customerName) leftItems.push({ label: 'Party Name:', value: item.customerName, bold: true });
      if (customerAddress) leftItems.push({ label: 'Address:', value: customerAddress });
      if (customerContact) leftItems.push({ label: 'Contact No:', value: customerContact });

      const rightItems = [];
      if (driverName) rightItems.push({ label: 'Driver Name:', value: driverName });
      if (vehicleNo) rightItems.push({ label: 'Vehicle No:', value: vehicleNo.toUpperCase(), bold: true });
      if (driverNo) rightItems.push({ label: 'Driver No:', value: driverNo });

      // Measure height needed for details card
      doc.setFontSize(8.8);
      let leftHeight = 0;
      leftItems.forEach((entry) => {
        const maxValW = rightItems.length > 0 ? 64 : 145;
        const wrapped = doc.splitTextToSize(entry.value, maxValW);
        leftHeight += Math.max(1, wrapped.length) * 4.5 + 1.4;
      });
      const rightHeight = rightItems.length * 5.8;
      const boxContentH = Math.max(leftHeight, rightHeight, 8);
      const boxY = 10 + bannerH + 6;
      const boxH = boxContentH + 6;

      // Draw Details Card
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(203, 213, 225);
      doc.setLineWidth(0.35);
      doc.roundedRect(marginX, boxY, contentWidth, boxH, 1.5, 1.5, 'FD');

      if (rightItems.length > 0) {
        doc.setDrawColor(226, 232, 240);
        doc.line(110, boxY + 3, 110, boxY + boxH - 3);
      }

      // Render Left Column
      let leftY = boxY + 6;
      leftItems.forEach((entry) => {
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(71, 85, 105);
        doc.text(entry.label, marginX + 4, leftY);

        doc.setFont('helvetica', entry.bold ? 'bold' : 'normal');
        doc.setTextColor(15, 23, 42);
        const maxValW = rightItems.length > 0 ? 64 : 145;
        const wrapped = doc.splitTextToSize(entry.value, maxValW);
        doc.text(wrapped, marginX + 26, leftY);
        leftY += Math.max(1, wrapped.length) * 4.5 + 1.4;
      });

      // Render Right Column
      let rightY = boxY + 6;
      rightItems.forEach((entry) => {
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(71, 85, 105);
        doc.text(entry.label, 115, rightY);

        doc.setFont('helvetica', entry.bold ? 'bold' : 'normal');
        doc.setTextColor(15, 23, 42);
        doc.text(entry.value, 140, rightY);
        rightY += 5.8;
      });

      const isKg = item.unit === 'KG';
      const ltrQty = getLtrQty(item);
      const oc = Math.round(Number(item.otherCharges) || 0);
      const totalAmt = Math.round(Number(item.amount) || 0);
      const baseAmt = oc > 0 ? Math.max(0, totalAmt - oc) : totalAmt;
      const calcNote = isKg
        ? `Formula: Qty (${item.qty} KG) / 1.03 = ${ltrQty.toFixed(2)} LTR x Rs. ${item.rate} = Rs. ${baseAmt.toLocaleString('en-IN')}` +
        (oc > 0 ? ` + Other Charges Rs. ${oc.toLocaleString('en-IN')} = Rs. ${totalAmt.toLocaleString('en-IN')}` : '')
        : `Formula: Qty (${ltrQty.toFixed(2)} LTR) x Rs. ${item.rate} = Rs. ${baseAmt.toLocaleString('en-IN')}` +
        (oc > 0 ? ` + Other Charges Rs. ${oc.toLocaleString('en-IN')} = Rs. ${totalAmt.toLocaleString('en-IN')}` : '');

      const tableStartY = boxY + boxH + 5;

      const itemRows = [
        [
          '1',
          item.itemName,
          ltrQty.toFixed(2),
          'LTR',
          Number(item.rate).toFixed(2),
          baseAmt.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })
        ]
      ];

      const footRows = [];
      if (oc > 0) {
        footRows.push([
          {
            content: 'OTHER CHARGES:',
            colSpan: 5,
            styles: { halign: 'right', textColor: [30, 41, 59], fontStyle: 'bold', fillColor: [248, 250, 252] }
          },
          {
            content: ` ${oc.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`,
            styles: { halign: 'right', fontStyle: 'bold', textColor: [30, 41, 59], fillColor: [248, 250, 252] }
          }
        ]);
      }
      footRows.push([
        {
          content: 'GRAND TOTAL:',
          colSpan: 5,
          styles: { halign: 'right', textColor: [10, 61, 98], fontStyle: 'bold', fillColor: [232, 238, 245] }
        },
        {
          content: ` ${totalAmt.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`,
          styles: { halign: 'right', fontStyle: 'bold', fontSize: 10.5, textColor: [10, 61, 98], fillColor: [232, 238, 245] }
        }
      ]);

      // Items Table
      doc.autoTable({
        startY: tableStartY,
        margin: { left: marginX, right: marginX },
        head: [['#', 'Item', 'Qty', 'Unit', 'Rate (Rs.)', 'Amount (Rs.)']],
        body: itemRows,
        foot: footRows,
        theme: 'grid',
        columnStyles: {
          0: { halign: 'center', cellWidth: 12 },
          1: { halign: 'left', cellWidth: 'auto' },
          2: { halign: 'right', cellWidth: 24 },
          3: { halign: 'center', cellWidth: 18 },
          4: { halign: 'right', cellWidth: 26 },
          5: { halign: 'right', cellWidth: 34, fontStyle: 'bold' }
        },
        headStyles: {
          halign: 'center',
          fillColor: [10, 61, 98],
          textColor: 255,
          fontSize: 8.5,
          fontStyle: 'bold',
          cellPadding: 3.3
        },
        bodyStyles: {
          fontSize: 9.2,
          textColor: [15, 23, 42],
          cellPadding: 3.6
        },
        styles: {
          lineColor: [203, 213, 225],
          lineWidth: 0.3,
          valign: 'middle'
        },
        footStyles: {
          fontSize: 9,
          cellPadding: 3.3,
          lineColor: [148, 163, 184],
          lineWidth: 0.35
        }
      });

      let nextY = (doc.lastAutoTable?.finalY || 110) + 6;

      // Calculation Breakdown Box
      doc.setFontSize(8.2);
      const calcLines = doc.splitTextToSize(calcNote, contentWidth - 10);
      const calcBoxH = 11 + calcLines.length * 4.2;
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(203, 213, 225);
      doc.setLineWidth(0.35);
      doc.roundedRect(marginX, nextY, contentWidth, calcBoxH, 1.5, 1.5, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setTextColor(10, 61, 98);
      doc.text('Calculation Note:', marginX + 4, nextY + 5.5);

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(51, 65, 85);
      doc.text(calcLines, marginX + 4, nextY + 10.5);

      nextY += calcBoxH + 5;

      // Remarks Box (only if filled)
      if (remarks) {
        doc.setFontSize(8.5);
        const remLines = doc.splitTextToSize(remarks, contentWidth - 10);
        const remBoxH = 11 + remLines.length * 4.4;
        doc.setFillColor(255, 251, 235);
        doc.setDrawColor(253, 230, 138);
        doc.roundedRect(marginX, nextY, contentWidth, remBoxH, 1.5, 1.5, 'FD');

        doc.setFont('helvetica', 'bold');
        doc.setTextColor(15, 23, 42);
        doc.text('Remarks:', marginX + 4, nextY + 5.5);

        doc.setFont('helvetica', 'normal');
        doc.setTextColor(51, 65, 85);
        doc.text(remLines, marginX + 4, nextY + 10.5);

        nextY += remBoxH + 6;
      }

      // Clean Footer Divider & Closing Text (No signature labels)
      const footerLineY = nextY + 2;
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.35);
      doc.line(marginX, footerLineY, pageWidth - marginX, footerLineY);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.8);
      doc.setTextColor(100, 116, 139);
      doc.text(
        `${company?.companyName || 'Tally Prime ERP'}  •  Computer Generated ${voucherSubtitle}`,
        pageWidth / 2,
        footerLineY + 5.5,
        { align: 'center' }
      );

      // Wrap the entire voucher cleanly in a crisp outer border fitted to content height
      const cardBottomY = footerLineY + 10;
      doc.setDrawColor(148, 163, 184);
      doc.setLineWidth(0.4);
      doc.rect(10, 10, pageWidth - 20, cardBottomY - 10, 'S');

      const filePrefix = isPurchase ? 'Purchase_Voucher' : 'Sale_Voucher';
      const fileName = `${filePrefix}_${(item.customerName || 'Customer').replace(/[^a-zA-Z0-9]/g, '_')}_${(item.vehicleNo || 'Vehicle').replace(/[^a-zA-Z0-9]/g, '_')}.pdf`;
      doc.save(fileName);
      toast.success(`${voucherSubtitle} PDF downloaded for ${item.customerName}`);
    } catch (err) {
      console.error('Error generating PDF:', err);
      toast.error('Failed to generate PDF');
    }
  };

  return (
    <div className="space-y-4">
      {/* Title Header */}
      <div className="no-print bg-white p-3.5 rounded border border-[#D6D6D6] shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center space-x-2.5">
          <div className="p-2 bg-emerald-50 text-emerald-700 rounded border border-emerald-200">
            <Receipt className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-sm font-bold text-[#0D47A1] uppercase tracking-wide flex items-center gap-2">
              Billing & Invoicing
              <span className="text-[10px] font-semibold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded border border-emerald-200 uppercase">
                Database Synced
              </span>
            </h1>
            <p className="text-[11px] text-gray-500">
              Formula: Unit <span className="font-semibold text-gray-700">KG</span> = (QTY ÷ 1.03) × Rate | Unit{' '}
              <span className="font-semibold text-gray-700">LTR</span> = QTY × Rate + Other Charges
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          <button
            type="button"
            onClick={handleExportTableExcel}
            className="flex items-center space-x-1 px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-xs font-semibold shadow-xs cursor-pointer"
            title="Export Billing Table to Excel"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Excel</span>
          </button>
          <button
            type="button"
            onClick={handleExportTablePDF}
            className="flex items-center space-x-1 px-2.5 py-1.5 bg-[#1976D2] hover:bg-[#1565C0] text-white rounded text-xs font-semibold shadow-xs cursor-pointer"
            title="Export Billing Table to PDF"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>PDF</span>
          </button>
          {invoices.length > 0 && (
            <button
              type="button"
              onClick={handleClearAll}
              className="flex items-center space-x-1 px-2.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded text-xs font-semibold cursor-pointer"
              title="Clear all billing records"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear All</span>
            </button>
          )}
        </div>
      </div>

      {/* Billing Input Form Card */}
      <div className="no-print bg-white p-4 rounded border border-[#D6D6D6] shadow-sm">
        <div className="flex items-center justify-between pb-3 mb-3 border-b border-gray-100">
          <div className="flex items-center space-x-2">
            <Calculator className="w-4 h-4 text-sky-600" />
            <h2 className="text-xs font-bold uppercase tracking-wider text-gray-800">
              {editingId ? 'Edit Billing Invoice' : 'New Quick Billing Entry'}
            </h2>
          </div>
          {editingId && (
            <span className="text-xs font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
              Editing: {(isCustomCustomer ? formData.customCustomerName : formData.customerName) || 'Bill'}
            </span>
          )}
        </div>

        <form onSubmit={handleSaveInvoice} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
            {/* Party Name Dropdown (Sundry Debtors & Creditors) */}
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-bold text-gray-700 uppercase tracking-wide mb-1 flex items-center justify-between">
                <span>Party Name (Debtors & Creditors) *</span>
                {loadingDebtors && <span className="text-[10px] text-sky-600 font-normal">Loading parties...</span>}
              </label>

              {!isCustomCustomer ? (
                <div className="space-y-1">
                  <SearchableSelect
                    required
                    value={formData.customerName}
                    onChange={(val) => handleCustomerSelect({ target: { value: val } })}
                    placeholder="-- Select Party Name --"
                    searchPlaceholder="Search party name or city..."
                    icon={UserCheck}
                    options={[
                      ...debtors.map((d) => ({
                        value: d.name,
                        label: d.name,
                        sublabel: [d.mobileNumber || d.mobile || d.phone, d.address]
                          .filter(Boolean)
                          .join(' • ')
                      })),
                      {
                        value: '__custom__',
                        label: '+ Enter Custom Party Name',
                        isActionOption: true,
                        highlightClass: 'bg-sky-50/70 hover:bg-sky-100/80 border-t border-slate-100'
                      }
                    ]}
                  />
                  {formData.customerName && (
                    <div className="text-[10px] text-gray-500 flex flex-wrap items-center gap-2 mt-0.5 font-medium">
                      <span>Address: {formData.customerAddress || '-'}</span>
                      <span>|</span>
                      <span>Contact: {formData.customerContact || '-'}</span>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-1">
                  <div className="flex items-center space-x-1">
                    <input
                      type="text"
                      name="customCustomerName"
                      placeholder="Type Party Name..."
                      value={formData.customCustomerName}
                      onChange={handleInputChange}
                      className="w-full text-xs p-2 border border-gray-300 rounded font-semibold text-gray-800 focus:border-[#1976D2] focus:outline-none"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setIsCustomCustomer(false);
                        setFormData((prev) => ({
                          ...prev,
                          customerName: prev.customerName === '__custom__' ? '' : prev.customerName
                        }));
                      }}
                      className="text-xs px-2 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded border border-gray-300 whitespace-nowrap cursor-pointer"
                      title="Switch back to party list"
                    >
                      Select List
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-1">
                    <input
                      type="text"
                      name="customerAddress"
                      placeholder="Party Address (optional)"
                      value={formData.customerAddress}
                      onChange={handleInputChange}
                      className="w-full text-xs p-1.5 border border-gray-300 rounded font-semibold text-gray-800 focus:border-[#1976D2] focus:outline-none"
                    />
                    <input
                      type="text"
                      name="customerContact"
                      placeholder="Contact / Mobile No (optional)"
                      value={formData.customerContact}
                      onChange={handleInputChange}
                      className="w-full text-xs p-1.5 border border-gray-300 rounded font-semibold text-gray-800 focus:border-[#1976D2] focus:outline-none"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Date */}
            <div>
              <label className="block text-[11px] font-bold text-gray-700 uppercase tracking-wide mb-1">
                Date *
              </label>
              <input
                type="date"
                name="date"
                value={formData.date}
                onChange={handleInputChange}
                className="w-full text-xs p-2 border border-gray-300 rounded font-mono font-semibold text-gray-800 focus:border-[#1976D2] focus:outline-none cursor-pointer"
                required
              />
            </div>

            {/* Driver Name */}
            <div>
              <label className="block text-[11px] font-bold text-gray-700 uppercase tracking-wide mb-1">
                Driver Name
              </label>
              <input
                type="text"
                name="driverName"
                placeholder="Enter Driver Name"
                value={formData.driverName}
                onChange={handleInputChange}
                className="w-full text-xs p-2 border border-gray-300 rounded font-semibold text-gray-800 focus:border-[#1976D2] focus:outline-none"
              />
            </div>

            {/* Vehicle No */}
            <div>
              <label className="block text-[11px] font-bold text-gray-700 uppercase tracking-wide mb-1">
                Vehicle No
              </label>
              <input
                type="text"
                name="vehicleNo"
                placeholder="e.g. GJ-01-AB-1234"
                value={formData.vehicleNo}
                onChange={handleInputChange}
                className="w-full text-xs p-2 border border-gray-300 rounded font-mono uppercase font-bold text-[#0D47A1] focus:border-[#1976D2] focus:outline-none"
              />
            </div>

            {/* Driver No */}
            <div>
              <label className="block text-[11px] font-bold text-gray-700 uppercase tracking-wide mb-1">
                Contact
              </label>
              <input
                type="text"
                name="driverNo"
                placeholder="Enter Contact Number"
                maxLength={15}
                value={formData.driverNo}
                onChange={handleInputChange}
                className="w-full text-xs p-2 border border-gray-300 rounded font-mono font-semibold text-gray-800 focus:border-[#1976D2] focus:outline-none"
              />
            </div>

            {/* Item Name */}
            <div>
              <label className="block text-[11px] font-bold text-gray-700 uppercase tracking-wide mb-1">
                Item Name *
              </label>
              <input
                type="text"
                name="itemName"
                placeholder="e.g. Milk, Ghee, Butter..."
                value={formData.itemName}
                onChange={handleInputChange}
                className="w-full text-xs p-2 border border-gray-300 rounded font-semibold text-gray-800 focus:border-[#1976D2] focus:outline-none"
                required
              />
            </div>

            {/* QTY */}
            <div>
              <label className="block text-[11px] font-bold text-gray-700 uppercase tracking-wide mb-1">
                Quantity (QTY) *
              </label>
              <input
                type="number"
                step="any"
                min="0.001"
                name="qty"
                placeholder="e.g. 100"
                value={formData.qty}
                onChange={handleInputChange}
                className="w-full text-xs p-2 border border-gray-300 rounded font-mono font-bold text-gray-900 focus:border-[#1976D2] focus:outline-none"
                required
              />
            </div>

            {/* Unit (KG, LTR) */}
            <div>
              <label className="block text-[11px] font-bold text-gray-700 uppercase tracking-wide mb-1">
                Unit *
              </label>
              <SearchableSelect
                searchable={false}
                value={formData.unit}
                onChange={(val) => handleInputChange({ target: { name: 'unit', value: val } })}
                menuMinWidth={140}
                options={[
                  { value: 'KG', label: 'KG', sublabel: 'Kilograms' },
                  { value: 'LTR', label: 'LTR', sublabel: 'Liters' }
                ]}
              />
            </div>

            {/* Rate (₹) */}
            <div>
              <label className="block text-[11px] font-bold text-gray-700 uppercase tracking-wide mb-1">
                Rate (₹) *
              </label>
              <input
                type="number"
                step="any"
                min="0.01"
                name="rate"
                placeholder="e.g. 55"
                value={formData.rate}
                onChange={handleInputChange}
                className="w-full text-xs p-2 border border-gray-300 rounded font-mono font-bold text-gray-900 focus:border-[#1976D2] focus:outline-none"
                required
              />
            </div>

            {/* Other Charges */}
            <div>
              <label className="block text-[11px] font-bold text-gray-700 uppercase tracking-wide mb-1">
                Other Charges (₹)
              </label>
              <input
                type="number"
                step="any"
                min="0"
                name="otherCharges"
                placeholder="e.g. 50 (optional)"
                value={formData.otherCharges}
                onChange={handleInputChange}
                className="w-full text-xs p-2 border border-gray-300 rounded font-mono font-bold text-gray-900 focus:border-[#1976D2] focus:outline-none"
              />
            </div>

            {/* Remarks */}
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-bold text-gray-700 uppercase tracking-wide mb-1">
                Remarks
              </label>
              <input
                type="text"
                name="remarks"
                placeholder="Optional remarks / notes..."
                value={formData.remarks}
                onChange={handleInputChange}
                className="w-full text-xs p-2 border border-gray-300 rounded font-semibold text-gray-800 focus:border-[#1976D2] focus:outline-none"
              />
            </div>
          </div>

          {/* Live Calculation Preview Banner */}
          <div className="p-3 bg-[#F0F5FA] rounded border border-[#C5D8EA] flex flex-col md:flex-row md:items-center md:justify-between gap-3 text-xs">
            <div className="space-y-1">
              <div className="font-bold text-[#0D47A1] flex items-center space-x-2">
                <span>Calculation Preview:</span>
                {formData.unit === 'KG' ? (
                  <span className="text-[10px] font-semibold bg-blue-100 text-blue-800 px-2 py-0.5 rounded border border-blue-200">
                    KG Rule: QTY ÷ 1.03 then × Rate
                  </span>
                ) : (
                  <span className="text-[10px] font-semibold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded border border-emerald-200">
                    LTR Rule: QTY × Rate
                  </span>
                )}
              </div>
              <div className="font-mono text-gray-700">
                {calculation.formulaStr ? (
                  calculation.formulaStr
                ) : (
                  <span className="text-gray-400 italic">Enter Qty and Rate to view calculation breakdown</span>
                )}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-3 border-t border-gray-100">
              <div className="text-left sm:text-right">
                <span className="text-[10px] font-bold uppercase text-gray-500 block">Calculated Amount</span>
                <span className="font-mono text-lg font-black text-[#0D47A1]">
                  {formatWholeCurrency(calculation.amount)}
                </span>
              </div>

              <div className="flex items-center space-x-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white rounded font-bold text-xs shadow flex items-center space-x-1.5 transition-colors cursor-pointer"
                >
                  {editingId ? <Check className="w-4 h-4" /> : <PlusCircle className="w-4 h-4" />}
                  <span>{saving ? 'Saving...' : editingId ? 'Update Bill' : 'Add Bill'}</span>
                </button>

                <button
                  type="button"
                  onClick={resetForm}
                  className="px-3 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded font-semibold text-xs border border-gray-300 flex items-center space-x-1 transition-colors cursor-pointer"
                  title="Reset form"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{editingId ? 'Cancel' : 'Reset'}</span>
                </button>
              </div>
            </div>
          </div>
        </form>
      </div>

      {/* Invoices List / Table Card */}
      <div className="bg-white rounded border border-[#D6D6D6] shadow-sm overflow-hidden">
        {/* Table Toolbar */}
        <div className="no-print p-3 border-b border-[#D6D6D6] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-gray-50">
          <div className="flex items-center space-x-2 flex-1 max-w-sm">
            <div className="relative w-full">
              <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-2.5" />
              <input
                type="text"
                placeholder="Search by party, vehicle, driver, item, remarks..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full text-xs pl-8 pr-3 py-1.5 border border-gray-300 rounded focus:border-[#1976D2] focus:outline-none bg-white"
              />
            </div>
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="text-xs text-gray-500 hover:text-gray-800 cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>

          <div className="flex items-center space-x-3 text-xs">
            <span className="font-semibold text-gray-600">
              Total Bills:{' '}
              <span className="font-mono font-bold text-[#0D47A1]">{filteredInvoices.length}</span>
            </span>
            <span className="text-gray-300">|</span>
            <span className="font-semibold text-gray-600">
              Total Value:{' '}
              <span className="font-mono font-bold text-emerald-800">{formatWholeCurrency(totalAmount)}</span>
            </span>
          </div>
        </div>

        {/* Data Table */}
        <div className="overflow-x-auto">
          <table className="tally-table w-full min-w-[1100px]">
            <thead>
              <tr>
                <th className="w-10 text-center">#</th>
                <th className="w-24 text-center">Date</th>
                <th className="text-left min-w-[150px]">Party Name</th>
                <th className="w-28 text-center font-mono">Vehicle No</th>
                <th className="w-32 text-left">Driver Name</th>
                <th className="w-28 text-center font-mono">Driver No</th>
                <th className="text-left min-w-[130px]">Item Name</th>
                <th className="w-24 text-right">QTY & Unit</th>
                <th className="w-20 text-right">Rate (₹)</th>
                <th className="w-24 text-right">Other Chg (₹)</th>
                <th className="text-left min-w-[120px]">Remarks</th>
                <th className="w-28 text-right">Amount (₹)</th>
                <th className="w-40 text-center no-print">Action</th>
              </tr>
            </thead>
            <tbody>
              {loadingInvoices ? (
                <tr>
                  <td colSpan="13" className="text-center py-8 text-gray-500">
                    <RefreshCw className="w-5 h-5 animate-spin inline mr-2 text-[#0A3D62]" />
                    Loading billing records from database...
                  </td>
                </tr>
              ) : filteredInvoices.length > 0 ? (
                filteredInvoices.map((inv, idx) => (
                  <tr key={inv._id || inv.id || idx} className="hover:bg-blue-50/40 transition-colors">
                    <td className="text-center font-mono text-gray-500 text-xs">{idx + 1}</td>
                    <td className="text-center font-mono text-gray-700 whitespace-nowrap">
                      {formatDate(inv.date)}
                    </td>
                    <td>
                      <div className="font-bold text-gray-900">{inv.customerName}</div>
                      {(inv.customerContact || inv.customerAddress) && (
                        <div className="text-[10px] text-gray-500">
                          {inv.customerContact && <span>{inv.customerContact}</span>}
                          {inv.customerContact && inv.customerAddress && <span> • </span>}
                          {inv.customerAddress && <span>{inv.customerAddress}</span>}
                        </div>
                      )}
                    </td>
                    <td className="text-center font-mono font-bold text-[#0D47A1] uppercase whitespace-nowrap">
                      {inv.vehicleNo || '-'}
                    </td>
                    <td className="font-medium text-gray-900 whitespace-nowrap">
                      {inv.driverName || '-'}
                    </td>
                    <td className="text-center font-mono text-gray-700 whitespace-nowrap">
                      {inv.driverNo || '-'}
                    </td>
                    <td className="font-medium text-gray-800">{inv.itemName}</td>
                    <td className="text-right font-mono whitespace-nowrap">
                      <span className="font-bold text-gray-900">
                        {inv.unit === 'KG' ? getLtrQty(inv).toFixed(2) : inv.qty} LTR
                      </span>
                    </td>
                    <td className="text-right font-mono text-gray-800">
                      {Number(inv.rate).toFixed(2)}
                    </td>
                    <td className="text-right font-mono text-gray-700">
                      {Number(inv.otherCharges) > 0 ? Number(inv.otherCharges).toFixed(2) : '-'}
                    </td>
                    <td className="text-xs text-gray-600 max-w-[150px] truncate" title={inv.remarks || ''}>
                      {inv.remarks || '-'}
                    </td>
                    <td className="text-right font-mono font-bold text-emerald-800 text-sm">
                      {formatWholeCurrency(inv.amount)}
                    </td>
                    <td className="text-center no-print">
                      <div className="flex items-center justify-center space-x-1">
                        {/* Edit Button */}
                        <button
                          type="button"
                          onClick={() => handleEdit(inv)}
                          className="p-1 text-sky-700 hover:bg-sky-100 rounded transition-colors cursor-pointer"
                          title="Edit Bill"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>

                        {/* Print Button */}
                        <button
                          type="button"
                          onClick={() => setPrintInvoice(inv)}
                          className="p-1 text-indigo-700 hover:bg-indigo-100 rounded transition-colors cursor-pointer"
                          title="Print Bill"
                        >
                          <Printer className="w-3.5 h-3.5" />
                        </button>

                        {/* Sale Voucher PDF Download Button */}
                        <button
                          type="button"
                          onClick={() => handleDownloadSingleInvoicePDF(inv, 'SALE')}
                          className="inline-flex items-center gap-0.5 px-1.5 py-1 text-emerald-700 hover:bg-emerald-100 rounded transition-colors cursor-pointer"
                          title="Download Sale Voucher PDF"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span className="text-[10px] font-bold">S</span>
                        </button>

                        {/* Purchase Voucher PDF Download Button */}
                        <button
                          type="button"
                          onClick={() => handleDownloadSingleInvoicePDF(inv, 'PURCHASE')}
                          className="inline-flex items-center gap-0.5 px-1.5 py-1 text-amber-700 hover:bg-amber-100 rounded transition-colors cursor-pointer"
                          title="Download Purchase Voucher PDF"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span className="text-[10px] font-bold">P</span>
                        </button>

                        {/* Delete Button */}
                        <button
                          type="button"
                          onClick={() => handleDelete(inv._id || inv.id, inv.customerName)}
                          className="p-1 text-rose-700 hover:bg-rose-100 rounded transition-colors cursor-pointer"
                          title="Delete Bill"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="13" className="text-center py-8 text-gray-400">
                    <Receipt className="w-8 h-8 mx-auto mb-2 text-gray-300" />
                    <p className="font-semibold text-gray-600">No Billing Invoices Added Yet</p>
                    <p className="text-xs text-gray-400 mt-1">
                      Fill the form above with party, item, quantity, unit, and rate, then click{' '}
                      <span className="font-bold text-emerald-600">"Add Bill"</span>.
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
            {filteredInvoices.length > 0 && (
              <tfoot>
                <tr className="bg-[#E8EEF5] font-bold border-t-2 border-[#D6D6D6] text-xs">
                  <td colSpan="7" className="p-2.5 text-right uppercase text-gray-700 whitespace-nowrap">
                    Total Billing Summary ({filteredInvoices.length} Bills):
                  </td>
                  <td className="p-2.5 text-right font-mono text-gray-800 whitespace-nowrap">
                    {totalQty.toFixed(2)} LTR
                  </td>
                  <td className="p-2.5 text-right font-mono text-gray-600">-</td>
                  <td className="p-2.5 text-right font-mono text-gray-600">-</td>
                  <td className="p-2.5 text-right font-mono text-gray-600">-</td>
                  <td className="p-2.5 text-right font-mono text-sm text-emerald-900 whitespace-nowrap">
                    {formatWholeCurrency(totalAmount)}
                  </td>
                  <td className="no-print"></td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>

      {/* Print Modal Component */}
      {printInvoice && (
        <BillingPrintModal
          invoice={printInvoice}
          debtors={debtors}
          onClose={() => setPrintInvoice(null)}
        />
      )}

      <DeleteConfirmModal
        isOpen={Boolean(deleteTarget)}
        title={deleteTarget?.type === 'all' ? 'Clear All Billing Records?' : 'Delete Bill?'}
        itemName={
          deleteTarget?.type === 'all'
            ? `all ${invoices.length} billing records`
            : deleteTarget?.name || 'this bill'
        }
        message="This action cannot be undone."
        confirmLabel={deleteTarget?.type === 'all' ? 'Clear All' : 'Confirm Delete'}
        loading={deleting}
        onCancel={() => !deleting && setDeleteTarget(null)}
        onConfirm={confirmDeleteBilling}
      />
    </div>
  );
};

export default BillingPage;
