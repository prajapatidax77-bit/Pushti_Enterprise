import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import api from '../../services/api';
import { formatCurrency, formatInputDate } from '../../utils/formatters';
import {
  FileText,
  Save,
  Plus,
  Trash2,
  Calendar,
  CheckCircle2,
  AlertTriangle,
  Pencil
} from 'lucide-react';
import toast from 'react-hot-toast';
import VoucherPrintModal from '../../components/common/VoucherPrintModal';
import SearchableSelect from '../../components/common/SearchableSelect';

const JournalVoucher = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const editId = searchParams.get('edit');
  const [ledgers, setLedgers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [createdVoucher, setCreatedVoucher] = useState(null);

  // Form State
  const [voucherNumber, setVoucherNumber] = useState('');
  const [date, setDate] = useState(formatInputDate(new Date()));

  // Multiple entries (Standard Journal: Dr row, Cr row)
  const [entries, setEntries] = useState([
    { entryType: 'Debit', ledger: '', ledgerName: '', amount: '', particulars: '' },
    { entryType: 'Credit', ledger: '', ledgerName: '', amount: '', particulars: '' }
  ]);

  const [narration, setNarration] = useState('');

  useEffect(() => {
    const init = async () => {
      try {
        const [vchNumRes, ledgersRes] = await Promise.all([
          editId ? Promise.resolve({ data: null }) : api.get('/vouchers/next-number/Journal'),
          api.get('/ledgers')
        ]);

        if (vchNumRes.data) setVoucherNumber(vchNumRes.data.nextNumber);
        if (ledgersRes.data) {
          const leds = ledgersRes.data;
          setLedgers(leds);

          if (editId) {
            const editRes = await api.get(`/vouchers/${editId}`);
            const v = editRes.data || editRes;
            if (v) {
              setVoucherNumber(v.voucherNumber);
              if (v.date) setDate(formatInputDate(v.date));
              setNarration(v.narration || '');

              const jEntries = (v.entries || []).map(e => ({
                entryType: e.entryType || 'Debit',
                ledger: e.ledger?._id || e.ledger,
                ledgerName: e.ledgerName,
                amount: e.amount,
                particulars: e.particulars || ''
              }));
              if (jEntries.length > 0) setEntries(jEntries);
            }
          }
        }
      } catch (err) {
        console.error(err);
      }
    };
    init();
  }, [editId]);

  const handleAddRow = (type = 'Debit') => {
    setEntries(prev => [...prev, { entryType: type, ledger: '', ledgerName: '', amount: '', particulars: '' }]);
  };

  const handleRemoveRow = (idx) => {
    if (entries.length <= 2) {
      toast.error('A journal voucher must have at least two entries');
      return;
    }
    setEntries(prev => prev.filter((_, i) => i !== idx));
  };

  const handleRowChange = (idx, field, val) => {
    setEntries(prev => {
      const next = [...prev];
      next[idx][field] = val;
      if (field === 'ledger') {
        const found = ledgers.find(l => l._id === val);
        if (found) next[idx].ledgerName = found.name;
      }
      return next;
    });
  };

  // Totals
  const totalDebit = entries
    .filter(e => e.entryType === 'Debit')
    .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);

  const totalCredit = entries
    .filter(e => e.entryType === 'Credit')
    .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);

  const difference = Math.abs(Math.round((totalDebit - totalCredit) * 100) / 100);
  const isBalanced = totalDebit > 0 && difference === 0;

  const handleSave = async (e) => {
    e.preventDefault();
    if (!isBalanced) {
      toast.error(`Journal entries do not balance! Difference: ₹${difference.toFixed(2)}`);
      return;
    }

    const invalid = entries.find(e => !e.ledger || Number(e.amount) <= 0);
    if (invalid) {
      toast.error('Please select an account ledger and enter a valid amount for every line');
      return;
    }

    const trimmedVoucherNo = voucherNumber.trim();
    if (!trimmedVoucherNo) {
      toast.error('Please enter Voucher No');
      return;
    }

    const postEntries = entries.map(e => ({
      ledger: e.ledger,
      ledgerName: e.ledgerName,
      entryType: e.entryType,
      amount: Number(e.amount),
      particulars: e.particulars || (e.entryType === 'Debit' ? 'By Account' : 'To Account')
    }));

    const payload = {
      voucherType: 'Journal',
      voucherNumber: trimmedVoucherNo,
      date,
      entries: postEntries,
      narration: narration ? narration.trim() : ''
    };

    try {
      setLoading(true);
      if (editId) {
        await api.put(`/vouchers/${editId}`, payload);
        toast.success(`Journal Voucher ${trimmedVoucherNo} updated successfully!`);
        navigate('/reports/journal-register');
      } else {
        await api.post('/vouchers', payload);
        toast.success('Journal Voucher posted successfully!');
        // Refresh next voucher number & refresh balances
        const [nextRes, ledgersRes] = await Promise.all([
          api.get('/vouchers/next-number/Journal'),
          api.get('/ledgers')
        ]);
        if (nextRes.data) setVoucherNumber(nextRes.data.nextNumber);
        if (ledgersRes.data) {
          const leds = Array.isArray(ledgersRes.data) ? ledgersRes.data : (ledgersRes.data?.data || []);
          setLedgers(leds);
        }
        setEntries([
          { entryType: 'Debit', ledger: '', ledgerName: '', amount: '', particulars: '' },
          { entryType: 'Credit', ledger: '', ledgerName: '', amount: '', particulars: '' }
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
            onClick={() => navigate('/vouchers/journal')}
            className="bg-amber-200 hover:bg-amber-300 text-amber-950 font-bold px-3 py-1 rounded shadow-sm self-start sm:self-auto cursor-pointer"
          >
            Cancel Edit
          </button>
        </div>
      )}
      {/* Traditional Accounting Table Layout */}
      <div className="bg-[#FFFFFF] border-2 border-[#D6D6D6] rounded-lg shadow-md overflow-hidden">
        {/* Header Bar */}
        <div className="bg-[#F8F9FA] border-b border-[#D6D6D6] px-4 sm:px-6 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center space-x-3">
            <div className="bg-[#1976D2] text-white font-bold px-3 py-1 rounded text-sm tracking-wider uppercase font-mono shadow-sm">
              JOURNAL VOUCHER [F7]
            </div>
            <span className="text-xs text-gray-500 font-medium">Traditional Double-Entry Adjustment Mode</span>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-4 text-xs">
            <div className="flex items-center space-x-1.5 bg-white px-3 py-1 rounded border border-[#D6D6D6] focus-within:border-[#1976D2] font-mono">
              <span className="text-gray-500 font-semibold">Voucher No:</span>
              <input
                type="text"
                value={voucherNumber}
                onChange={(e) => setVoucherNumber(e.target.value)}
                placeholder="JRN-0001"
                required
                title="Click to edit Voucher No"
                className="w-24 sm:w-28 bg-transparent font-bold text-[#0D47A1] outline-none"
              />
              <Pencil className="w-3 h-3 text-gray-400 shrink-0" />
            </div>
            <div className="flex items-center space-x-1.5 bg-white px-3 py-1 rounded border border-[#D6D6D6]">
              <Calendar className="w-3.5 h-3.5 text-purple-600" />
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
          {/* Traditional Accounting Grid */}
          <div className="border border-[#D6D6D6] rounded overflow-x-auto shadow-sm">
            <table className="w-full border-collapse text-xs min-w-[650px]">
              <thead>
                <tr className="bg-[#E8EEF5] text-[#0D47A1] border-b border-[#D6D6D6]">
                  <th className="p-2.5 text-center w-20">Dr / Cr</th>
                  <th className="p-2.5 text-left">Particulars / Account Ledger</th>
                  <th className="p-2.5 text-left w-48">Description / Line Note</th>
                  <th className="p-2.5 text-right w-36">Debit (₹)</th>
                  <th className="p-2.5 text-right w-36">Credit (₹)</th>
                  <th className="p-2.5 text-center w-12"></th>
                </tr>
              </thead>
              <tbody>
                {entries.map((row, idx) => {
                  const selectedLedgerObj = ledgers.find(l => l._id === row.ledger);
                  return (
                    <tr key={idx} className="border-b border-gray-100 hover:bg-[#F9FAFC]">
                      {/* Dr / Cr Selector */}
                      <td className="p-2 text-center">
                        <select
                          value={row.entryType}
                          onChange={(e) => handleRowChange(idx, 'entryType', e.target.value)}
                          className={`font-bold font-mono px-2 py-1 rounded border text-xs ${row.entryType === 'Debit'
                            ? 'bg-blue-50 text-blue-700 border-blue-300'
                            : 'bg-emerald-50 text-emerald-700 border-emerald-300'
                            }`}
                        >
                          <option value="Debit">Dr</option>
                          <option value="Credit">Cr</option>
                        </select>
                      </td>

                      {/* Ledger Selection with balance */}
                      <td className="p-2">
                        <SearchableSelect
                          size="sm"
                          required
                          value={row.ledger}
                        onChange={(val) => handleRowChange(idx, 'ledger', val)}
                        placeholder="-- Select Ledger Account --"
                        searchPlaceholder="Search ledger name or group..."
                        menuMinWidth={300}
                        options={ledgers.map(l => ({
                          value: l._id,
                          label: l.name,
                          sublabel: l.groupName,
                          badge: `${formatCurrency(l.currentBalance)} ${l.balanceType}`
                        }))}
                        />
                        {selectedLedgerObj && (
                          <div className="text-[10px] text-gray-500 font-mono mt-0.5 pl-1">
                            Current Balance: {formatCurrency(selectedLedgerObj.currentBalance)} {selectedLedgerObj.balanceType}
                          </div>
                        )}
                      </td>

                      {/* Description */}
                      <td className="p-2">
                        <input
                          type="text"
                          value={row.particulars}
                          onChange={(e) => handleRowChange(idx, 'particulars', e.target.value)}
                          placeholder="Line note..."
                          className="w-full border border-gray-200 rounded px-2 py-1 text-xs focus:outline-none focus:border-[#1976D2]"
                        />
                      </td>

                      {/* Debit Input */}
                      <td className="p-2 text-right">
                        {row.entryType === 'Debit' ? (
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            placeholder="0.00"
                            value={row.amount}
                            onChange={(e) => handleRowChange(idx, 'amount', e.target.value)}
                            className="w-full border border-gray-300 rounded px-2.5 py-1 text-xs text-right font-mono font-bold text-gray-900 focus:outline-none focus:border-[#1976D2]"
                          />
                        ) : (
                          <span className="text-gray-400 font-mono pr-3">-</span>
                        )}
                      </td>

                      {/* Credit Input */}
                      <td className="p-2 text-right">
                        {row.entryType === 'Credit' ? (
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            placeholder="0.00"
                            value={row.amount}
                            onChange={(e) => handleRowChange(idx, 'amount', e.target.value)}
                            className="w-full border border-gray-300 rounded px-2.5 py-1 text-xs text-right font-mono font-bold text-gray-900 focus:outline-none focus:border-[#1976D2]"
                          />
                        ) : (
                          <span className="text-gray-400 font-mono pr-3">-</span>
                        )}
                      </td>

                      {/* Delete */}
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
                  );
                })}
              </tbody>
              <tfoot>
                {/* Total Row */}
                <tr className="bg-[#E8EEF5] font-bold border-t-2 border-[#D6D6D6] text-xs">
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

            {/* Bottom Grid Bar: Add line & Balance Status */}
            <div className="p-2.5 bg-gray-50 border-t border-gray-200 flex flex-wrap justify-between items-center text-xs gap-3">
              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={() => handleAddRow('Debit')}
                  className="flex items-center space-x-1 text-blue-700 hover:text-blue-900 font-semibold px-2 py-1 rounded border border-blue-200 bg-blue-50/50"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Dr Line</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleAddRow('Credit')}
                  className="flex items-center space-x-1 text-emerald-700 hover:text-emerald-900 font-semibold px-2 py-1 rounded border border-emerald-200 bg-emerald-50/50"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Cr Line</span>
                </button>
              </div>

              {/* Balance Verification Indicator */}
              <div>
                {isBalanced ? (
                  <div className="flex items-center space-x-1.5 text-emerald-700 font-semibold">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Double-Entry Balanced (Dr = Cr)</span>
                  </div>
                ) : (
                  <div className="flex items-center space-x-1.5 text-rose-700 font-bold bg-rose-50 px-2.5 py-1 rounded border border-rose-200">
                    <AlertTriangle className="w-4 h-4" />
                    <span>Difference: {formatCurrency(difference)}</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Narration */}
          <div className="bg-white p-3 rounded border border-[#D6D6D6] space-y-1">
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
              onClick={() => navigate('/reports/journal-register')}
              className="px-4 py-2 border border-gray-300 bg-white hover:bg-gray-50 text-gray-700 rounded text-xs font-semibold cursor-pointer"
            >
              View Journal Register
            </button>

            <div className="flex items-center space-x-2 w-full sm:w-auto justify-end">
              <button
                type="button"
                onClick={() => navigate('/reports/journal-register')}
                className="px-4 py-2 border border-gray-300 bg-white hover:bg-gray-50 text-gray-700 rounded text-xs font-semibold cursor-pointer flex-1 sm:flex-none text-center"
              >
                Cancel [Esc]
              </button>

              <button
                type="submit"
                disabled={loading || !isBalanced}
                className={`flex items-center justify-center space-x-1.5 px-6 py-2 rounded text-xs font-bold shadow-md uppercase tracking-wider text-white cursor-pointer flex-1 sm:flex-none text-center ${isBalanced && !loading ? 'bg-[#1976D2] hover:bg-[#0D47A1]' : 'bg-gray-400 cursor-not-allowed'
                  }`}
              >
                <Save className="w-4 h-4" />
                <span>{loading ? (editId ? 'Updating...' : 'Posting...') : (editId ? 'Update Journal' : 'Save Journal [Ctrl+A]')}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

export default JournalVoucher;
