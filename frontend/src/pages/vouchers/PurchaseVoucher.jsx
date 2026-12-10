import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import ApiService from '../../models/ApiService';
import { formatCurrency, formatInputDate } from '../../utils/formatters';
import {
  FileSpreadsheet,
  Save,
  Plus,
  Trash2,
  CheckCircle2,
  Calendar,
  Pencil
} from 'lucide-react';
import toast from 'react-hot-toast';
import VoucherPrintModal from '../../components/common/VoucherPrintModal';
import SearchableSelect from '../../components/common/SearchableSelect';

const PurchaseVoucher = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const editId = searchParams.get('edit');
  const [allLedgers, setAllLedgers] = useState([]);
  const [partyLedgers, setPartyLedgers] = useState([]); // Sundry Creditors, Cash, Bank
  const [particularsLedgers, setParticularsLedgers] = useState([]); // Purchase Accounts, Cash-in-Hand, Bank Accounts, Duties & Taxes
  const [loading, setLoading] = useState(false);
  const [createdVoucher, setCreatedVoucher] = useState(null);

  // Form State
  const [voucherNumber, setVoucherNumber] = useState('');
  const [date, setDate] = useState(formatInputDate(new Date()));
  const [supplierInvoiceNo, setSupplierInvoiceNo] = useState('');
  const [supplierInvoiceDate, setSupplierInvoiceDate] = useState(formatInputDate(new Date()));

  // Selected Supplier / Party
  const [selectedPartyId, setSelectedPartyId] = useState('');
  const [selectedParty, setSelectedParty] = useState(null);

  // Bill Reference
  const [referenceType, setReferenceType] = useState('New Ref');

  // Table rows (Debit entries)
  const [entries, setEntries] = useState([
    { ledger: '', ledgerName: '', entryType: 'Debit', amount: '', particulars: 'Purchase Account' }
  ]);

  const [narration, setNarration] = useState('');

  // Fetch initial data & next voucher number or existing voucher for edit
  useEffect(() => {
    const init = async () => {
      try {
        const [vchNumRes, ledgersRes] = await Promise.all([
          editId ? Promise.resolve({ data: null }) : ApiService.get('/vouchers/next-number/Purchase'),
          ApiService.get('/ledgers')
        ]);

        if (vchNumRes.data) setVoucherNumber(vchNumRes.data.nextNumber);
        if (ledgersRes.data) {
          const leds = ledgersRes.data;
          setAllLedgers(leds);

          // Party Ledgers: Sundry Creditors, Cash-in-Hand, Bank Accounts
          const parties = leds.filter(l =>
            l.groupName === 'Sundry Creditors' ||
            l.groupName === 'Cash-in-Hand' ||
            l.groupName === 'Bank Accounts' ||
            l.ledgerType === 'Supplier'
          );
          setPartyLedgers(parties);

          // Particulars / Account Head: Must include Purchase Accounts, Cash-in-Hand, Bank Accounts, Duties & Taxes
          const particulars = leds.filter(l =>
            l.groupName === 'Purchase Accounts' ||
            l.groupName === 'Cash-in-Hand' ||
            l.groupName === 'Bank Accounts' ||
            l.groupName === 'Duties & Taxes' ||
            l.ledgerType === 'Expense' ||
            l.name.toLowerCase().includes('purchase')
          );
          setParticularsLedgers(particulars);

          if (editId) {
            const editRes = await ApiService.get(`/vouchers/${editId}`);
            const v = editRes.data || editRes;
            if (v) {
              setVoucherNumber(v.voucherNumber);
              if (v.date) setDate(formatInputDate(v.date));
              setSupplierInvoiceNo(v.supplierInvoiceNo || '');
              if (v.supplierInvoiceDate) setSupplierInvoiceDate(formatInputDate(v.supplierInvoiceDate));
              setReferenceType(v.referenceType || 'New Ref');
              setNarration(v.narration || '');

              const pId = v.partyLedger?._id || v.partyLedger;
              setSelectedPartyId(pId);
              const foundParty = leds.find(l => l._id === pId);
              setSelectedParty(foundParty || null);

              const debitItems = (v.entries || [])
                .filter(e => e.entryType === 'Debit')
                .map(e => ({
                  ledger: e.ledger?._id || e.ledger,
                  ledgerName: e.ledgerName,
                  entryType: 'Debit',
                  amount: e.amount,
                  particulars: e.particulars || 'Purchase Item'
                }));
              if (debitItems.length > 0) setEntries(debitItems);
            }
          } else {
            // Auto-select first default purchase ledger
            const defaultPur = particulars.find(l => l.groupName === 'Purchase Accounts' || l.name.toLowerCase().includes('purchase'));
            if (defaultPur) {
              setEntries([
                { ledger: defaultPur._id, ledgerName: defaultPur.name, entryType: 'Debit', amount: '', particulars: 'Goods Purchase' }
              ]);
            }
          }
        }
      } catch (err) {
        console.error(err);
      }
    };
    init();
  }, [editId]);

  const handlePartyChange = (id) => {
    setSelectedPartyId(id);
    const p = partyLedgers.find(item => item._id === id);
    setSelectedParty(p || null);
  };

  const handleAddRow = () => {
    setEntries(prev => [...prev, { ledger: '', ledgerName: '', entryType: 'Debit', amount: '', particulars: '' }]);
  };

  const handleRemoveRow = (idx) => {
    if (entries.length <= 1) return;
    setEntries(prev => prev.filter((_, i) => i !== idx));
  };

  const handleRowChange = (idx, field, val) => {
    setEntries(prev => {
      const next = [...prev];
      next[idx][field] = val;
      if (field === 'ledger') {
        const found = allLedgers.find(l => l._id === val);
        if (found) next[idx].ledgerName = found.name;
      }
      return next;
    });
  };

  // Calculate Totals
  const totalDebit = entries.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  const totalCredit = totalDebit;

  const handleSave = async (e) => {
    e.preventDefault();
    const trimmedVoucherNo = voucherNumber.trim();
    if (!trimmedVoucherNo) {
      toast.error('Please enter Voucher No');
      return;
    }
    if (!selectedParty) {
      toast.error('Please select Party / Supplier Account');
      return;
    }
    if (totalDebit <= 0) {
      toast.error('Please enter items with valid amount');
      return;
    }

    const postEntries = [
      ...entries
        .filter(e => Number(e.amount) > 0 && e.ledger)
        .map(e => ({
          ledger: e.ledger,
          ledgerName: e.ledgerName,
          entryType: 'Debit',
          amount: Number(e.amount),
          particulars: e.particulars || 'Purchase Item'
        })),
      {
        ledger: selectedParty._id,
        ledgerName: selectedParty.name,
        entryType: 'Credit',
        amount: totalDebit,
        particulars: `To ${selectedParty.name} (Invoice ${supplierInvoiceNo || trimmedVoucherNo})`
      }
    ];

    const payload = {
      voucherType: 'Purchase',
      voucherNumber: trimmedVoucherNo,
      date,
      supplierInvoiceNo: supplierInvoiceNo || trimmedVoucherNo,
      supplierInvoiceDate,
      partyLedger: selectedParty._id,
      partyName: selectedParty.name,
      partyType: selectedParty.groupName === 'Sundry Creditors' ? 'Supplier' : 'Other',
      referenceType,
      referenceNo: supplierInvoiceNo || trimmedVoucherNo,
      entries: postEntries,
      narration: narration ? narration.trim() : ''
    };

    try {
      setLoading(true);
      if (editId) {
        await ApiService.put(`/vouchers/${editId}`, payload);
        toast.success(`Purchase Voucher ${trimmedVoucherNo} updated successfully!`);
        navigate('/reports/purchase-register');
      } else {
        await ApiService.post('/vouchers', payload);
        toast.success('Purchase Voucher posted successfully!');

        // Refresh next voucher number & refresh balances
        const [nextRes, ledgersRes] = await Promise.all([
          ApiService.get('/vouchers/next-number/Purchase'),
          ApiService.get('/ledgers')
        ]);
        if (nextRes.data) setVoucherNumber(nextRes.data.nextNumber);
        if (ledgersRes.data) {
          const leds = Array.isArray(ledgersRes.data) ? ledgersRes.data : (ledgersRes.data?.data || []);
          setAllLedgers(leds);
          const parties = leds.filter(l =>
            l.groupName === 'Sundry Creditors' ||
            l.groupName === 'Cash-in-Hand' ||
            l.groupName === 'Bank Accounts' ||
            l.ledgerType === 'Supplier'
          );
          setPartyLedgers(parties);
          const particulars = leds.filter(l =>
            l.groupName === 'Purchase Accounts' ||
            l.groupName === 'Cash-in-Hand' ||
            l.groupName === 'Bank Accounts' ||
            l.groupName === 'Duties & Taxes' ||
            l.ledgerType === 'Expense' ||
            l.name.toLowerCase().includes('purchase')
          );
          setParticularsLedgers(particulars);
        }
        setSupplierInvoiceNo('');
        setSupplierInvoiceDate(formatInputDate(new Date()));
        setSelectedPartyId('');
        setSelectedParty(null);
        setReferenceType('New Ref');
        setEntries([
          { ledger: '', ledgerName: '', entryType: 'Debit', amount: '', particulars: 'Purchase Account' }
        ]);
        setNarration('');
        setDate(formatInputDate(new Date()));
      }
    } catch (err) {
      // handled
    } finally {
      setLoading(false);
    }
  };

  // Group particulars options cleanly for user
  const purchaseGroup = particularsLedgers.filter(l => l.groupName === 'Purchase Accounts');
  const cashGroup = particularsLedgers.filter(l => l.groupName === 'Cash-in-Hand');
  const bankGroup = particularsLedgers.filter(l => l.groupName === 'Bank Accounts');
  const taxGroup = particularsLedgers.filter(l => l.groupName === 'Duties & Taxes');
  const otherGroup = particularsLedgers.filter(l =>
    !['Purchase Accounts', 'Cash-in-Hand', 'Bank Accounts', 'Duties & Taxes'].includes(l.groupName)
  );

  return (
    <div className="max-w-5xl mx-auto space-y-4">
      {editId && (
        <div className="bg-amber-50 border border-amber-300 p-3 rounded-lg shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-amber-900">
          <div className="flex items-center space-x-2">
            <span className="bg-amber-600 text-white font-bold px-2 py-0.5 rounded text-[10px] uppercase">EDIT MODE</span>
            <span>Updating Voucher <strong className="font-mono text-blue-900">{voucherNumber}</strong>. Saving will reverse previous ledger balances and update all accounts.</span>
          </div>
          <button
            type="button"
            onClick={() => navigate('/vouchers/purchase')}
            className="bg-amber-200 hover:bg-amber-300 text-amber-950 font-bold px-3 py-1 rounded shadow-sm self-start sm:self-auto cursor-pointer"
          >
            Cancel Edit
          </button>
        </div>
      )}
      {/* Voucher Container - Light Pink Theme */}
      <div className="bg-[#FDF2F4] border-2 border-[#F9CFD7] rounded-lg shadow-md overflow-hidden">
        {/* Top Header Card */}
        <div className="bg-[#FFF5F7] border-b border-[#F9CFD7] px-4 sm:px-6 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center space-x-3">
            <div className="bg-[#1976D2] text-white font-bold px-3 py-1 rounded text-sm tracking-wider uppercase font-mono shadow-sm">
              PURCHASE VOUCHER [F9]
            </div>
            <span className="text-xs text-gray-500 font-medium">Double-Entry Procurement Mode</span>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-4 text-xs">
              <div className="flex items-center space-x-1.5 bg-white px-3 py-1 rounded border border-[#F9CFD7] focus-within:border-[#1976D2] font-mono">
                <span className="text-gray-500 font-semibold">Voucher No:</span>
                <input
                  type="text"
                  value={voucherNumber}
                  onChange={(e) => setVoucherNumber(e.target.value)}
                  placeholder="PUR-0001"
                  required
                  title="Click to edit Voucher No"
                  className="w-24 sm:w-28 bg-transparent font-bold text-[#0D47A1] outline-none"
                />
                <Pencil className="w-3 h-3 text-gray-400 shrink-0" />
              </div>
              <div className="flex items-center space-x-1.5 bg-white px-3 py-1 rounded border border-[#F9CFD7]">
                <Calendar className="w-3.5 h-3.5 text-rose-600" />
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="bg-transparent font-medium text-gray-800 outline-none cursor-pointer"
                />
              </div>
            </div>
          </div>

          {/* Voucher Form */}
          <form onSubmit={handleSave} className="p-3 sm:p-6 space-y-4 text-xs">
            {/* Party A/c Name & Supplier Invoice Details */}
            <div className="bg-white p-4 rounded border border-[#F9CFD7] shadow-sm grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Party Selection */}
              <div className="md:col-span-2 space-y-1">
                <label className="block font-bold text-gray-800 uppercase tracking-wider text-[11px]">
                  Party A/c Name (Supplier / Cash / Bank) <span className="text-rose-600">*</span>
                </label>
                <SearchableSelect
                  required
                  accent="rose"
                  value={selectedPartyId}
                  onChange={(val) => handlePartyChange(val)}
                  placeholder="-- Select Party Ledger --"
                  searchPlaceholder="Search supplier, cash or bank..."
                  className="bg-[#FFFDFE]"
                  options={[
                    ...partyLedgers
                      .filter(l => l.groupName === 'Sundry Creditors' || l.ledgerType === 'Supplier')
                      .map(s => ({
                        value: s._id,
                        label: s.name,
                        sublabel: 'Creditor',
                        group: 'Sundry Creditors (Suppliers)',
                        badge: `${formatCurrency(s.currentBalance)} ${s.balanceType}`,
                        badgeColor: 'bg-rose-50 text-rose-700 border-rose-200'
                      })),
                    ...partyLedgers
                      .filter(l => l.groupName === 'Cash-in-Hand')
                      .map(c => ({
                        value: c._id,
                        label: c.name,
                        group: 'Cash-in-Hand',
                        badge: `${formatCurrency(c.currentBalance)} ${c.balanceType}`
                      })),
                    ...partyLedgers
                      .filter(l => l.groupName === 'Bank Accounts')
                      .map(b => ({
                        value: b._id,
                        label: b.name,
                        group: 'Bank Accounts',
                        badge: `${formatCurrency(b.currentBalance)} ${b.balanceType}`
                      }))
                  ]}
                />

                {/* Real-time Party Balance */}
                {selectedParty && (
                  <div className="flex items-center justify-between text-[11px] pt-1 text-gray-600 font-mono">
                    <span>Current Ledger Balance:</span>
                    <span className="font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                      {formatCurrency(selectedParty.currentBalance)} {selectedParty.balanceType || 'Cr'}
                    </span>
                  </div>
                )}
              </div>

              {/* Supplier Invoice Details */}
              <div className="space-y-2 border-l border-gray-100 pl-4">
                <div>
                  <label className="block font-semibold text-gray-700 text-[11px] mb-0.5">Supplier Inv No.</label>
                  <input
                    type="text"
                    placeholder="e.g. INV/2026/089"
                    value={supplierInvoiceNo}
                    onChange={(e) => setSupplierInvoiceNo(e.target.value)}
                    className="w-full border border-gray-300 rounded px-2.5 py-1 text-xs font-mono uppercase focus:outline-none focus:border-[#1976D2]"
                  />
                </div>
              </div>
            </div>

            {/* Reference Bar */}
            <div className="bg-white p-3 rounded border border-[#F9CFD7] flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center space-x-2">
                <span className="font-semibold text-gray-700 whitespace-nowrap">Ref Type:</span>
                <div className="min-w-[230px]">
                  <SearchableSelect
                    size="sm"
                    searchable={false}
                    accent="rose"
                    value={referenceType}
                    onChange={(val) => setReferenceType(val)}
                    menuMinWidth={230}
                    options={[
                      { value: 'New Ref', label: 'New Ref', sublabel: 'Generate Bill Reference' },
                      { value: 'On Account', label: 'On Account', sublabel: 'General account debit' }
                    ]}
                  />
                </div>
              </div>
            </div>

            {/* Particulars & Debit/Credit Table */}
            <div className="bg-white rounded border border-[#F9CFD7] overflow-x-auto shadow-sm">
              <table className="w-full border-collapse text-xs min-w-[650px]">
                <thead>
                  <tr className="bg-[#FFF0F3] text-[#0D47A1] border-b border-[#F9CFD7]">
                    <th className="p-2.5 text-left w-10">#</th>
                    <th className="p-2.5 text-left">Particulars / Account Head</th>
                    <th className="p-2.5 text-left w-48">Description / Line Note</th>
                    <th className="p-2.5 text-right w-36">Debit (₹)</th>
                    <th className="p-2.5 text-right w-36">Credit (₹)</th>
                    <th className="p-2.5 text-center w-12"></th>
                  </tr>
                </thead>
                <tbody>
                  {entries.map((row, idx) => (
                    <tr key={idx} className="border-b border-gray-100 hover:bg-[#FFF9FA]">
                      <td className="p-2 text-center text-gray-400 font-mono">{idx + 1}</td>
                      <td className="p-2">
                        <SearchableSelect
                          size="sm"
                          required
                          accent="rose"
                          value={row.ledger}
                          onChange={(val) => handleRowChange(idx, 'ledger', val)}
                          placeholder="-- Select Account Head --"
                          searchPlaceholder="Search purchase, tax, cash or bank..."
                          menuMinWidth={300}
                          options={[
                            ...purchaseGroup.map(l => ({
                              value: l._id,
                              label: l.name,
                              group: 'Purchase Accounts (Purchase A/C)',
                              badge: `${formatCurrency(l.currentBalance)} ${l.balanceType}`
                            })),
                            ...cashGroup.map(l => ({
                              value: l._id,
                              label: l.name,
                              group: 'Cash-in-Hand',
                              badge: `${formatCurrency(l.currentBalance)} ${l.balanceType}`
                            })),
                            ...bankGroup.map(l => ({
                              value: l._id,
                              label: l.name,
                              group: 'Bank Accounts',
                              badge: `${formatCurrency(l.currentBalance)} ${l.balanceType}`
                            })),
                            ...taxGroup.map(l => ({
                              value: l._id,
                              label: l.name,
                              group: 'Duties & Taxes (GST Input)',
                              badge: `${formatCurrency(l.currentBalance)} ${l.balanceType}`
                            })),
                            ...otherGroup.map(l => ({
                              value: l._id,
                              label: l.name,
                              sublabel: l.groupName,
                              group: 'Direct / Indirect Expenses',
                              badge: `${formatCurrency(l.currentBalance)} ${l.balanceType}`
                            }))
                          ]}
                        />
                      </td>
                      <td className="p-2">
                        <input
                          type="text"
                          value={row.particulars}
                          onChange={(e) => handleRowChange(idx, 'particulars', e.target.value)}
                          className="w-full border border-gray-200 rounded px-2 py-1 text-xs focus:outline-none focus:border-[#1976D2]"
                          placeholder="Item / note..."
                        />
                      </td>
                      <td className="p-2 text-right">
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          placeholder="0.00"
                          value={row.amount}
                          onChange={(e) => handleRowChange(idx, 'amount', e.target.value)}
                          className="w-full border border-gray-300 rounded px-2.5 py-1 text-xs text-right font-mono font-bold text-gray-900 focus:outline-none focus:border-[#1976D2]"
                        />
                      </td>
                      <td className="p-2 text-right text-gray-400 font-mono">-</td>
                      <td className="p-2 text-center">
                        <button
                          type="button"
                          onClick={() => handleRemoveRow(idx)}
                          className="text-gray-400 hover:text-rose-600 p-1"
                          title="Remove Line"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}

                  {/* Party Credit Row (Auto-calculated Total Credit) */}
                  <tr className="bg-rose-50/50 border-b border-[#F9CFD7] font-semibold">
                    <td className="p-2 text-center text-gray-400 font-mono">&bull;</td>
                    <td className="p-2 text-gray-800">
                      <span className="text-[#0D47A1] font-bold">
                        {selectedParty ? selectedParty.name : 'Party Account (Credit Payable)'}
                      </span>
                      <span className="text-[10px] text-gray-500 ml-2">(Auto-Credit for Invoice Total)</span>
                    </td>
                    <td className="p-2 text-gray-500 text-[11px] italic">Invoice Total Net Payable</td>
                    <td className="p-2 text-right text-gray-400 font-mono">-</td>
                    <td className="p-2 text-right font-mono font-bold text-rose-800 text-sm">
                      {formatCurrency(totalCredit)}
                    </td>
                    <td></td>
                  </tr>
                </tbody>
                <tfoot>
                  <tr className="bg-[#FFF0F3] font-bold border-t-2 border-[#F9CFD7] text-xs">
                    <td colSpan="3" className="p-2.5 text-right uppercase tracking-wider text-gray-700">
                      Grand Total Debit / Credit:
                    </td>
                    <td className="p-2.5 text-right font-mono text-sm text-[#0D47A1]">
                      {formatCurrency(totalDebit)}
                    </td>
                    <td className="p-2.5 text-right font-mono text-sm text-[#0D47A1]">
                      {formatCurrency(totalCredit)}
                    </td>
                    <td></td>
                  </tr>
                </tfoot>
              </table>

              {/* Add Row Button */}
              <div className="p-2.5 bg-gray-50 border-t border-gray-100 flex flex-col sm:flex-row justify-between items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={handleAddRow}
                  className="flex items-center space-x-1 text-[#1976D2] hover:text-[#0D47A1] font-semibold px-2 py-1 rounded hover:bg-sky-50 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Particulars Line</span>
                </button>

                <div className="flex items-center space-x-1 text-emerald-700 font-semibold text-xs">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Double-Entry Balanced (Debit = Credit)</span>
                </div>
              </div>
            </div>

            {/* Narration */}
            <div className="bg-white p-3 rounded border border-[#F9CFD7] space-y-1">
              <label className="block font-semibold text-gray-700 text-[11px] uppercase tracking-wide">
                Narration:
              </label>
              <textarea
                rows="2"
                value={narration}
                onChange={(e) => setNarration(e.target.value)}
                placeholder="Enter narration (optional)..."
                className="w-full border border-gray-300 rounded p-2 text-xs focus:outline-none focus:border-[#1976D2]"
              ></textarea>
            </div>

            {/* Action Buttons Toolbar */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => navigate('/reports/purchase-register')}
                className="px-4 py-2 border border-gray-300 bg-white hover:bg-gray-50 text-gray-700 rounded text-xs font-semibold cursor-pointer"
              >
                View Purchase Register
              </button>

              <div className="flex items-center space-x-2 w-full sm:w-auto justify-end">
                <button
                  type="button"
                  onClick={() => navigate(-1)}
                  className="px-4 py-2 border border-gray-300 bg-white hover:bg-gray-50 text-gray-700 rounded text-xs font-semibold cursor-pointer flex-1 sm:flex-none text-center"
                >
                  Cancel [Esc]
                </button>

                <button
                  type="submit"
                  disabled={loading}
                  className="flex items-center justify-center space-x-1.5 px-6 py-2 bg-[#1976D2] hover:bg-[#0D47A1] text-white rounded text-xs font-bold shadow-md uppercase tracking-wider cursor-pointer flex-1 sm:flex-none text-center"
                >
                  <Save className="w-4 h-4" />
                  <span>{loading ? (editId ? 'Updating...' : 'Posting...') : (editId ? 'Update Voucher' : 'Save Voucher [Ctrl+A]')}</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
      );
};

      export default PurchaseVoucher;
