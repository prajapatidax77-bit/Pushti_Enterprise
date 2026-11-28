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
  X,
  FileSpreadsheet,
  FileText,
  Calculator,
  UserCheck,
  Calendar,
  Hash,
  Package
} from 'lucide-react';
import toast from 'react-hot-toast';
import jsPDF from 'jspdf';
import 'jspdf-autotable';
import api from '../services/api';
import { useApp } from '../context/AppContext';
import { formatCurrency, formatDate, formatInputDate } from '../utils/formatters';
import { exportToExcel, exportToPDF } from '../utils/exportUtils';
import BillingPrintModal from '../components/billing/BillingPrintModal';

const LOCAL_STORAGE_KEY = 'tally_billing_records_v1';

const getInitialInvoices = () => {
  try {
    const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
    return saved ? JSON.parse(saved) : [];
  } catch (err) {
    console.error('Error loading billing data from localStorage:', err);
    return [];
  }
};

const getNextInvoiceNo = (invoices = []) => {
  if (!invoices || invoices.length === 0) return 'INV-0001';
  let maxNum = 0;
  invoices.forEach(inv => {
    const match = (inv.invoiceNo || '').match(/\d+/);
    if (match) {
      const num = parseInt(match[0], 10);
      if (num > maxNum) maxNum = num;
    }
  });
  return `INV-${String(maxNum + 1).padStart(4, '0')}`;
};

const BillingPage = () => {
  const { company } = useApp();

  // Invoices list in localStorage
  const [invoices, setInvoices] = useState(getInitialInvoices);

  // Sundry Debtors customers list
  const [debtors, setDebtors] = useState([]);
  const [loadingDebtors, setLoadingDebtors] = useState(false);
  const [isCustomCustomer, setIsCustomCustomer] = useState(false);

  // Form State
  const [formData, setFormData] = useState({
    id: null,
    customerName: '',
    customCustomerName: '',
    customerAddress: '',
    customerContact: '',
    date: formatInputDate(new Date()),
    invoiceNo: 'INV-0001',
    itemName: '',
    qty: '',
    unit: 'KG', // 'KG' or 'LTR'
    rate: ''
  });

  const [editingId, setEditingId] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [printInvoice, setPrintInvoice] = useState(null);

  // Sync with localStorage
  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(invoices));
    } catch (err) {
      console.error('Error saving billing data to localStorage:', err);
    }
  }, [invoices]);

  // Set initial invoice number when records load
  useEffect(() => {
    if (!editingId && invoices.length > 0) {
      setFormData(prev => ({
        ...prev,
        invoiceNo: getNextInvoiceNo(invoices)
      }));
    }
  }, [invoices.length]);

  // Fetch Sundry Debtors
  useEffect(() => {
    const fetchDebtors = async () => {
      try {
        setLoadingDebtors(true);
        const res = await api.get('/ledgers', {
          params: { groups: 'Sundry Debtors' }
        });
        const list = Array.isArray(res.data) ? res.data : (res.data?.data || []);
        const filtered = list.filter(
          l => l.groupName === 'Sundry Debtors' || l.ledgerType === 'Customer'
        );
        setDebtors(filtered);
      } catch (err) {
        console.error('Failed to fetch Sundry Debtors:', err);
      } finally {
        setLoadingDebtors(false);
      }
    };
    fetchDebtors();
  }, []);

  // Calculation logic:
  // If unit === 'KG': effectiveQty = QTY / 1.03, Amount = (QTY / 1.03) * rate
  // If unit === 'LTR': effectiveQty = QTY, Amount = QTY * rate
  const calculation = useMemo(() => {
    const q = parseFloat(formData.qty) || 0;
    const r = parseFloat(formData.rate) || 0;
    if (q <= 0 || r <= 0) {
      return { effectiveQty: 0, amount: 0, formulaStr: '' };
    }

    if (formData.unit === 'KG') {
      const effQty = q / 1.03;
      const amt = effQty * r;
      return {
        effectiveQty: effQty,
        amount: Number(amt.toFixed(2)),
        formulaStr: `${q} ÷ 1.03 = ${effQty.toFixed(3)} KG × ₹${r} = ₹${amt.toFixed(2)}`
      };
    } else {
      const amt = q * r;
      return {
        effectiveQty: q,
        amount: Number(amt.toFixed(2)),
        formulaStr: `${q} LTR × ₹${r} = ₹${amt.toFixed(2)}`
      };
    }
  }, [formData.qty, formData.unit, formData.rate]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleCustomerSelect = (e) => {
    const val = e.target.value;
    if (val === '__custom__') {
      setIsCustomCustomer(true);
      setFormData(prev => ({
        ...prev,
        customerName: '',
        customCustomerName: '',
        customerAddress: '',
        customerContact: ''
      }));
    } else {
      setIsCustomCustomer(false);
      const selected = debtors.find(d => d.name === val);
      setFormData(prev => ({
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
      invoiceNo: getNextInvoiceNo(invoices),
      itemName: '',
      qty: '',
      unit: 'KG',
      rate: ''
    });
  };

  const handleSaveInvoice = (e) => {
    e.preventDefault();

    const finalCustomer = isCustomCustomer
      ? formData.customCustomerName.trim()
      : formData.customerName.trim();

    if (!finalCustomer) {
      toast.error('Please select or enter Customer Name (Sundry Debtor)');
      return;
    }

    if (!formData.invoiceNo.trim()) {
      toast.error('Please enter Invoice Number');
      return;
    }

    if (!formData.itemName.trim()) {
      toast.error('Please enter Item Name');
      return;
    }

    const q = parseFloat(formData.qty);
    const r = parseFloat(formData.rate);

    if (isNaN(q) || q <= 0) {
      toast.error('Please enter valid Quantity (> 0)');
      return;
    }

    if (isNaN(r) || r <= 0) {
      toast.error('Please enter valid Rate (> 0)');
      return;
    }

    const { effectiveQty, amount } = calculation;

    const selected = debtors.find(d => d.name === finalCustomer);
    const finalAddress = formData.customerAddress || selected?.address || '';
    const finalContact = formData.customerContact || selected?.mobileNumber || selected?.mobile || selected?.phone || '';

    if (editingId) {
      // Update existing
      setInvoices(prev =>
        prev.map(item =>
          item.id === editingId
            ? {
              ...item,
              customerName: finalCustomer,
              customerAddress: finalAddress,
              customerContact: finalContact,
              date: formData.date,
              invoiceNo: formData.invoiceNo.trim(),
              itemName: formData.itemName.trim(),
              qty: q,
              unit: formData.unit,
              rate: r,
              effectiveQty,
              amount,
              updatedAt: new Date().toISOString()
            }
            : item
        )
      );
      toast.success(`Invoice ${formData.invoiceNo} updated successfully!`);
      resetForm();
    } else {
      // Check duplicate invoice number
      const duplicate = invoices.some(
        inv => inv.invoiceNo.toLowerCase() === formData.invoiceNo.trim().toLowerCase()
      );
      if (duplicate) {
        toast.error(`Invoice No "${formData.invoiceNo}" already exists! Please use a unique number.`);
        return;
      }

      const newInvoice = {
        id: Date.now().toString(),
        customerName: finalCustomer,
        customerAddress: finalAddress,
        customerContact: finalContact,
        date: formData.date,
        invoiceNo: formData.invoiceNo.trim(),
        itemName: formData.itemName.trim(),
        qty: q,
        unit: formData.unit,
        rate: r,
        effectiveQty,
        amount,
        createdAt: new Date().toISOString()
      };

      const updated = [newInvoice, ...invoices];
      setInvoices(updated);
      toast.success(`Invoice ${newInvoice.invoiceNo} added to Billing table!`);

      // Reset item inputs and auto-increment invoice number for next bill
      setFormData(prev => ({
        ...prev,
        invoiceNo: getNextInvoiceNo(updated),
        itemName: '',
        qty: '',
        rate: ''
      }));
    }
  };

  const handleEdit = (item) => {
    setEditingId(item.id);
    // Check if customer exists in debtors list
    const found = debtors.some(d => d.name === item.customerName);
    const debtor = debtors.find(d => d.name === item.customerName);
    const addr = item.customerAddress || debtor?.address || '';
    const cont = item.customerContact || debtor?.mobileNumber || debtor?.mobile || debtor?.phone || '';

    if (found) {
      setIsCustomCustomer(false);
      setFormData({
        id: item.id,
        customerName: item.customerName,
        customCustomerName: '',
        customerAddress: addr,
        customerContact: cont,
        date: item.date,
        invoiceNo: item.invoiceNo,
        itemName: item.itemName,
        qty: item.qty,
        unit: item.unit,
        rate: item.rate
      });
    } else {
      setIsCustomCustomer(true);
      setFormData({
        id: item.id,
        customerName: '__custom__',
        customCustomerName: item.customerName,
        customerAddress: addr,
        customerContact: cont,
        date: item.date,
        invoiceNo: item.invoiceNo,
        itemName: item.itemName,
        qty: item.qty,
        unit: item.unit,
        rate: item.rate
      });
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = (id, invNo) => {
    if (window.confirm(`Are you sure you want to delete Invoice "${invNo}"?`)) {
      setInvoices(prev => prev.filter(item => item.id !== id));
      toast.success(`Invoice ${invNo} deleted`);
      if (editingId === id) {
        resetForm();
      }
    }
  };

  const handleClearAll = () => {
    if (invoices.length === 0) return;
    if (window.confirm('Are you sure you want to delete ALL billing invoices? This action cannot be undone.')) {
      setInvoices([]);
      localStorage.removeItem(LOCAL_STORAGE_KEY);
      resetForm();
      toast.success('All billing records cleared');
    }
  };

  // Filtered invoices for search
  const filteredInvoices = useMemo(() => {
    if (!searchTerm.trim()) return invoices;
    const term = searchTerm.toLowerCase();
    return invoices.filter(
      inv =>
        (inv.invoiceNo || '').toLowerCase().includes(term) ||
        (inv.customerName || '').toLowerCase().includes(term) ||
        (inv.itemName || '').toLowerCase().includes(term) ||
        (inv.date || '').includes(term)
    );
  }, [invoices, searchTerm]);

  // Totals
  const totalAmount = useMemo(() => {
    return filteredInvoices.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
  }, [filteredInvoices]);

  const totalQty = useMemo(() => {
    return filteredInvoices.reduce((sum, item) => sum + (Number(item.qty) || 0), 0);
  }, [filteredInvoices]);

  // Export full table to Excel
  const handleExportTableExcel = () => {
    if (filteredInvoices.length === 0) {
      toast.error('No billing records to export');
      return;
    }
    const rows = filteredInvoices.map((inv, idx) => ({
      '#': idx + 1,
      'Date': formatDate(inv.date),
      'Invoice No': inv.invoiceNo,
      'Customer Name (Sundry Debtor)': inv.customerName,
      'Item Name': inv.itemName,
      'Qty Entered': inv.qty,
      'Unit': inv.unit,
      'Effective Qty': inv.unit === 'KG' ? Number(inv.effectiveQty).toFixed(3) : inv.qty,
      'Rate (₹)': inv.rate,
      'Calculation Formula': inv.unit === 'KG' ? `(${inv.qty} / 1.03) * ${inv.rate}` : `${inv.qty} * ${inv.rate}`,
      'Amount (₹)': inv.amount
    }));

    rows.push({
      '#': '',
      'Date': '',
      'Invoice No': '',
      'Customer Name (Sundry Debtor)': '',
      'Item Name': '',
      'Qty Entered': totalQty,
      'Unit': '',
      'Effective Qty': '',
      'Rate (₹)': 'TOTAL BILLING AMOUNT:',
      'Calculation Formula': '',
      'Amount (₹)': totalAmount
    });

    exportToExcel(rows, 'Billing_Invoices_Report');
  };

  // Export full table to PDF
  const handleExportTablePDF = () => {
    if (filteredInvoices.length === 0) {
      toast.error('No billing records to export');
      return;
    }
    const columns = ['#', 'Date', 'Invoice No', 'Customer Name', 'Item Name', 'Qty', 'Unit', 'Rate (₹)', 'Amount (₹)'];
    const rows = filteredInvoices.map((inv, idx) => [
      String(idx + 1),
      formatDate(inv.date),
      inv.invoiceNo,
      inv.customerName,
      inv.itemName,
      inv.unit === 'KG' ? `${inv.qty} (Eff: ${Number(inv.effectiveQty).toFixed(2)})` : String(inv.qty),
      inv.unit,
      formatCurrency(inv.rate),
      formatCurrency(inv.amount)
    ]);

    const foot = [
      [
        {
          content: 'TOTAL BILLING AMOUNT:',
          colSpan: 8,
          styles: { halign: 'right', fontStyle: 'bold' }
        },
        {
          content: formatCurrency(totalAmount),
          styles: { halign: 'right', fontStyle: 'bold' }
        }
      ]
    ];

    exportToPDF({
      title: 'Billing Invoices Summary Report',
      columns,
      rows,
      foot,
      fileName: 'Billing_Summary_Report',
      companyName: company?.companyName || ''
    });
  };

  // Single Invoice PDF Generation
  const handleDownloadSingleInvoicePDF = (item) => {
    try {
      const doc = new jsPDF('portrait');

      // Company Header
      doc.setFontSize(16);
      doc.setTextColor(13, 71, 161);
      doc.setFont('helvetica', 'bold');
      doc.text(company?.companyName || 'PUSHTI ENTERPRISE', 14, 18);

      doc.setFontSize(8.5);
      doc.setTextColor(80, 80, 80);
      doc.setFont('helvetica', 'normal');
      if (company?.address) {
        doc.text(`${company.address}, ${company.city || ''} ${company.state || ''} ${company.pincode || ''}`, 14, 24);
      }
      doc.text(
        `Phone: ${company?.mobileNumber || company?.phoneNumber || '-'} | Email: ${company?.email || '-'}`,
        14,
        29
      );

      doc.setDrawColor(200, 200, 200);
      doc.line(14, 33, 196, 33);

      // Title
      doc.setFontSize(13);
      doc.setTextColor(0, 0, 0);
      doc.setFont('helvetica', 'bold');
      doc.text('TAX INVOICE / BILL', 14, 41);

      // Invoice Details Box
      doc.setFontSize(9);
      doc.setFont('helvetica', 'bold');
      doc.text('Invoice No:', 14, 49);
      doc.setFont('helvetica', 'normal');
      doc.text(item.invoiceNo, 36, 49);

      doc.setFont('helvetica', 'bold');
      doc.text('Date:', 14, 55);
      doc.setFont('helvetica', 'normal');
      doc.text(formatDate(item.date), 36, 55);

      // Customer Details
      const debtor = debtors.find(d => d.name === item.customerName);
      const customerAddress = item.customerAddress || debtor?.address || '-';
      const customerContact = item.customerContact || debtor?.mobileNumber || debtor?.mobile || debtor?.phone || '-';

      doc.setFont('helvetica', 'bold');
      doc.text('Customer:', 110, 49);
      doc.setFont('helvetica', 'bold');
      doc.text(item.customerName, 134, 49);

      doc.setFont('helvetica', 'bold');
      doc.text('Address:', 110, 55);
      doc.setFont('helvetica', 'normal');
      const splitAddress = doc.splitTextToSize(customerAddress, 62);
      doc.text(splitAddress, 134, 55);

      const contactY = 55 + (splitAddress.length * 4.5);
      doc.setFont('helvetica', 'bold');
      doc.text('Contact No:', 110, contactY);
      doc.setFont('helvetica', 'normal');
      doc.text(customerContact, 134, contactY);

      const isKg = item.unit === 'KG';
      const calcNote = isKg
        ? `Formula: Qty (${item.qty} KG) ÷ 1.03 = ${Number(item.effectiveQty).toFixed(3)} KG × Rate Rs. ${item.rate}`
        : `Formula: Qty (${item.qty} LTR) × Rate Rs. ${item.rate}`;

      const tableStartY = Math.max(contactY + 7, 65);

      // Table
      doc.autoTable({
        startY: tableStartY,
        head: [['#', 'Item Description', 'Qty', 'Unit', 'Rate (Rs.)', 'Amount (Rs.)']],
        body: [
          [
            '1',
            item.itemName,
            String(item.qty),
            item.unit,
            Number(item.rate).toFixed(2),
            Number(item.amount).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
          ]
        ],
        foot: [
          [
            { content: 'TOTAL AMOUNT PAYABLE:', colSpan: 6, styles: { halign: 'right', fontStyle: 'bold' } },
            {
              content: `Rs. ${Number(item.amount).toLocaleString('en-IN', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2
              })}`,
              styles: { halign: 'right', fontStyle: 'bold', textColor: [13, 71, 161] }
            }
          ]
        ],
        theme: 'grid',
        headStyles: {
          fillColor: [25, 118, 210],
          textColor: 255,
          fontSize: 8.5,
          fontStyle: 'bold'
        },
        styles: {
          fontSize: 8.5,
          cellPadding: 3,
          valign: 'middle'
        },
        footStyles: {
          fillColor: [238, 242, 246],
          fontSize: 9
        }
      });

      const finalY = (doc.lastAutoTable?.finalY || 100) + 8;

      // Calculation Breakdown Box
      doc.setFillColor(248, 249, 250);
      doc.roundedRect(14, finalY, 182, 14, 1.5, 1.5, 'F');
      doc.setFontSize(8);
      doc.setTextColor(70, 70, 70);
      doc.setFont('helvetica', 'italic');
      doc.text(`Note: ${calcNote}`, 18, finalY + 9);

      // Signatures
      const sigY = finalY + 36;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(0, 0, 0);
      doc.text('Prepared By', 20, sigY);
      doc.line(18, sigY + 2, 50, sigY + 2);

      doc.text('Authorized Signatory', 145, sigY);
      doc.line(143, sigY + 2, 185, sigY + 2);

      doc.save(`${item.invoiceNo}_${item.customerName.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`);
      toast.success(`Invoice ${item.invoiceNo} PDF downloaded`);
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
                Local Standalone
              </span>
            </h1>
            <p className="text-[11px] text-gray-500">
              Formula: Unit <span className="font-semibold text-gray-700">KG</span> = (QTY ÷ 1.03) × Rate | Unit{' '}
              <span className="font-semibold text-gray-700">LTR</span> = QTY × Rate (Calculated in Billing page only)
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          <button
            onClick={handleExportTableExcel}
            className="flex items-center space-x-1 px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-xs font-semibold shadow-xs"
            title="Export Billing Table to Excel"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Excel</span>
          </button>
          <button
            onClick={handleExportTablePDF}
            className="flex items-center space-x-1 px-2.5 py-1.5 bg-[#1976D2] hover:bg-[#1565C0] text-white rounded text-xs font-semibold shadow-xs"
            title="Export Billing Table to PDF"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>PDF</span>
          </button>
          {invoices.length > 0 && (
            <button
              onClick={handleClearAll}
              className="flex items-center space-x-1 px-2.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded text-xs font-semibold"
              title="Clear all local billing records"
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
              Editing: {formData.invoiceNo}
            </span>
          )}
        </div>

        <form onSubmit={handleSaveInvoice} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
            {/* Customer Name Dropdown (Sundry Debtors) */}
            <div className="md:col-span-2">
              <label className="block text-[11px] font-bold text-gray-700 uppercase tracking-wide mb-1 flex items-center justify-between">
                <span>Customer Name (Sundry Debtors) *</span>
                {loadingDebtors && <span className="text-[10px] text-sky-600 font-normal">Loading debtors...</span>}
              </label>

              {!isCustomCustomer ? (
                <div className="space-y-1">
                  <select
                    value={formData.customerName}
                    onChange={handleCustomerSelect}
                    className="w-full text-xs p-2 border border-gray-300 rounded font-semibold text-gray-800 bg-white focus:border-[#1976D2] focus:outline-none"
                    required
                  >
                    <option value="">-- Select Sundry Debtor (Customer) --</option>
                    {debtors.map(d => (
                      <option key={d._id || d.name} value={d.name}>
                        {d.name} {d.mobileNumber || d.mobile ? `(${d.mobileNumber || d.mobile})` : ''}
                      </option>
                    ))}
                    <option value="__custom__">+ Enter Custom Customer Name</option>
                  </select>
                  {formData.customerName && (
                    <div className="text-[10px] text-gray-500 flex items-center gap-2 mt-0.5 font-medium">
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
                      placeholder="Type Customer / Party Name..."
                      value={formData.customCustomerName}
                      onChange={handleInputChange}
                      className="w-full text-xs p-2 border border-gray-300 rounded font-semibold text-gray-800 focus:border-[#1976D2] focus:outline-none"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setIsCustomCustomer(false)}
                      className="text-xs px-2 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded border border-gray-300 whitespace-nowrap"
                      title="Switch back to debtors list"
                    >
                      Select List
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-1">
                    <input
                      type="text"
                      name="customerAddress"
                      placeholder="Customer Address (optional)"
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
                className="w-full text-xs p-2 border border-gray-300 rounded font-mono font-semibold text-gray-800 focus:border-[#1976D2] focus:outline-none"
                required
              />
            </div>

            {/* Invoice No */}
            <div>
              <label className="block text-[11px] font-bold text-gray-700 uppercase tracking-wide mb-1">
                Invoice No *
              </label>
              <input
                type="text"
                name="invoiceNo"
                placeholder="e.g. INV-0001"
                value={formData.invoiceNo}
                onChange={handleInputChange}
                className="w-full text-xs p-2 border border-gray-300 rounded font-mono font-bold text-[#0D47A1] focus:border-[#1976D2] focus:outline-none"
                required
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
              <select
                name="unit"
                value={formData.unit}
                onChange={handleInputChange}
                className="w-full text-xs p-2 border border-gray-300 rounded font-bold text-gray-900 bg-white focus:border-[#1976D2] focus:outline-none"
              >
                <option value="KG">KG </option>
                <option value="LTR">LTR </option>
              </select>
            </div>

            {/* Rate */}
            <div>
              <label className="block text-[11px] font-bold text-gray-700 uppercase tracking-wide mb-1">
                Rate (₹) *
              </label>
              <input
                type="number"
                step="any"
                min="0.01"
                name="rate"
                placeholder="e.g. 50"
                value={formData.rate}
                onChange={handleInputChange}
                className="w-full text-xs p-2 border border-gray-300 rounded font-mono font-bold text-gray-900 focus:border-[#1976D2] focus:outline-none"
                required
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

            <div className="flex items-center space-x-4">
              <div className="text-right">
                <span className="text-[10px] font-bold uppercase text-gray-500 block">Calculated Amount</span>
                <span className="font-mono text-lg font-black text-[#0D47A1]">
                  {formatCurrency(calculation.amount)}
                </span>
              </div>

              <div className="flex items-center space-x-2">
                <button
                  type="submit"
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded font-bold text-xs shadow flex items-center space-x-1.5 transition-colors"
                >
                  {editingId ? <Check className="w-4 h-4" /> : <PlusCircle className="w-4 h-4" />}
                  <span>{editingId ? 'Update Bill' : 'Add Bill'}</span>
                </button>

                <button
                  type="button"
                  onClick={resetForm}
                  className="px-3 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded font-semibold text-xs border border-gray-300 flex items-center space-x-1 transition-colors"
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
                placeholder="Search by invoice no, customer, item..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className="w-full text-xs pl-8 pr-3 py-1.5 border border-gray-300 rounded focus:border-[#1976D2] focus:outline-none bg-white"
              />
            </div>
            {searchTerm && (
              <button
                onClick={() => setSearchTerm('')}
                className="text-xs text-gray-500 hover:text-gray-800"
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
              <span className="font-mono font-bold text-emerald-800">{formatCurrency(totalAmount)}</span>
            </span>
          </div>
        </div>

        {/* Data Table */}
        <div className="overflow-x-auto">
          <table className="tally-table">
            <thead>
              <tr>
                <th className="w-10 text-center">#</th>
                <th className="w-28 text-center">Date</th>
                <th className="w-28 text-center">Invoice No</th>
                <th className="text-left">Customer Name</th>
                <th className="text-left">Item Name</th>
                <th className="w-28 text-right">QTY & Unit</th>
                <th className="w-24 text-right">Rate (₹)</th>
                <th className="w-32 text-right">Amount (₹)</th>
                <th className="w-36 text-center no-print">Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredInvoices.length > 0 ? (
                filteredInvoices.map((inv, idx) => (
                  <tr key={inv.id || idx} className="hover:bg-blue-50/40 transition-colors">
                    <td className="text-center font-mono text-gray-500 text-xs">{idx + 1}</td>
                    <td className="text-center font-mono text-gray-700 whitespace-nowrap">
                      {formatDate(inv.date)}
                    </td>
                    <td className="text-center font-mono font-bold text-[#0D47A1] whitespace-nowrap">
                      {inv.invoiceNo}
                    </td>
                    <td>
                      <div className="font-bold text-gray-900">{inv.customerName}</div>
                    </td>
                    <td className="font-medium text-gray-800">{inv.itemName}</td>
                    <td className="text-right font-mono">
                      <span className="font-bold text-gray-900">
                        {inv.qty} {inv.unit}
                      </span>
                      {/* {inv.unit === 'KG' && (
                        <div className="text-[10px] text-gray-500 italic">
                          Eff: {Number(inv.effectiveQty).toFixed(2)} KG
                        </div>
                      )} */}
                    </td>
                    <td className="text-right font-mono text-gray-800">
                      {Number(inv.rate).toFixed(2)}
                    </td>
                    <td className="text-right font-mono font-bold text-emerald-800 text-sm">
                      {formatCurrency(inv.amount)}
                    </td>
                    <td className="text-center no-print">
                      <div className="flex items-center justify-center space-x-1">
                        {/* Edit Button */}
                        <button
                          onClick={() => handleEdit(inv)}
                          className="p-1 text-sky-700 hover:bg-sky-100 rounded transition-colors"
                          title="Edit Bill"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>

                        {/* Print Button */}
                        <button
                          onClick={() => setPrintInvoice(inv)}
                          className="p-1 text-indigo-700 hover:bg-indigo-100 rounded transition-colors"
                          title="Print Invoice"
                        >
                          <Printer className="w-3.5 h-3.5" />
                        </button>

                        {/* PDF Download Button */}
                        <button
                          onClick={() => handleDownloadSingleInvoicePDF(inv)}
                          className="p-1 text-emerald-700 hover:bg-emerald-100 rounded transition-colors"
                          title="Download Invoice PDF"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>

                        {/* Delete Button */}
                        <button
                          onClick={() => handleDelete(inv.id, inv.invoiceNo)}
                          className="p-1 text-rose-700 hover:bg-rose-100 rounded transition-colors"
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
                  <td colSpan="9" className="text-center py-8 text-gray-400">
                    <Receipt className="w-8 h-8 mx-auto mb-2 text-gray-300" />
                    <p className="font-semibold text-gray-600">No Billing Invoices Added Yet</p>
                    <p className="text-xs text-gray-400 mt-1">
                      Fill the form above with customer, item, quantity, unit, and rate, then click{' '}
                      <span className="font-bold text-emerald-600">"Add Bill"</span>.
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
            {filteredInvoices.length > 0 && (
              <tfoot>
                <tr className="bg-[#E8EEF5] font-bold border-t-2 border-[#D6D6D6] text-xs">
                  <td colSpan="5" className="p-2.5 text-right uppercase text-gray-700 whitespace-nowrap">
                    Total Billing Summary ({filteredInvoices.length} Bills):
                  </td>
                  <td className="p-2.5 text-right font-mono text-gray-800 whitespace-nowrap">
                    {totalQty.toFixed(2)}
                  </td>
                  <td className="p-2.5 text-right font-mono text-gray-600">-</td>
                  <td className="p-2.5 text-right font-mono text-sm text-emerald-900 whitespace-nowrap">
                    {formatCurrency(totalAmount)}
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
    </div>
  );
};

export default BillingPage;
