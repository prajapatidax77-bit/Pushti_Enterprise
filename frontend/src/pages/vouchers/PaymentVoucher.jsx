import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import api from '../../services/api';
import { formatCurrency, formatInputDate } from '../../utils/formatters';
import {
  CreditCard,
  Save,
  Calendar,
  Landmark,
  Wallet,
  FileText,
  CheckCircle2,
  AlertCircle,
  Pencil
} from 'lucide-react';
import toast from 'react-hot-toast';
import VoucherPrintModal from '../../components/common/VoucherPrintModal';
import SearchableSelect from '../../components/common/SearchableSelect';

const PaymentVoucher = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const editId = searchParams.get('edit');
  const [cashBankLedgers, setCashBankLedgers] = useState([]);
  const [partyLedgers, setPartyLedgers] = useState([]);
  const [pendingBills, setPendingBills] = useState([]);
  const [loading, setLoading] = useState(false);
  const [createdVoucher, setCreatedVoucher] = useState(null);

  // Form State
  const [voucherNumber, setVoucherNumber] = useState('');
  const [date, setDate] = useState(formatInputDate(new Date()));

  // Selected Cash / Bank
  const [selectedBankId, setSelectedBankId] = useState('');
  const [selectedBank, setSelectedBank] = useState(null);

  // Selected Party (Supplier or Expense)
  const [selectedPartyId, setSelectedPartyId] = useState('');
  const [selectedParty, setSelectedParty] = useState(null);

  // Amount & Reference
  const [amount, setAmount] = useState('');
  const [referenceType, setReferenceType] = useState('Party-wise');
  const [selectedBillId, setSelectedBillId] = useState('');
  const [referenceNo, setReferenceNo] = useState('');
  const [narration, setNarration] = useState('');

  useEffect(() => {
    const init = async () => {
      try {
        const [vchNumRes, ledgersRes] = await Promise.all([
          editId ? Promise.resolve({ data: null }) : api.get('/vouchers/next-number/Payment'),
          api.get('/ledgers')
        ]);

        if (vchNumRes.data) setVoucherNumber(vchNumRes.data.nextNumber);
        if (ledgersRes.data) {
          const all = ledgersRes.data;
          const cb = all.filter(l =>
            l.groupName === 'Cash-in-Hand' ||
            l.groupName === 'Bank Accounts' ||
            l.groupName === 'Bank OD A/c' ||
            l.ledgerType === 'Cash' ||
            l.ledgerType === 'Bank'
          );
          const parties = all.filter(l =>
            l.groupName !== 'Cash-in-Hand' &&
            l.groupName !== 'Bank Accounts' &&
            l.groupName !== 'Bank OD A/c'
          );
          setCashBankLedgers(cb);
          setPartyLedgers(parties);

          if (editId) {
            const editRes = await api.get(`/vouchers/${editId}`);
            const v = editRes.data || editRes;
            if (v) {
              setVoucherNumber(v.voucherNumber);
              if (v.date) setDate(formatInputDate(v.date));
              const bId = v.bankCashLedger?._id || v.bankCashLedger;
              setSelectedBankId(bId);
              const foundBank = cb.find(l => l._id === bId);
              setSelectedBank(foundBank || null);

              const pId = v.partyLedger?._id || v.partyLedger;
              setSelectedPartyId(pId);
              const foundParty = parties.find(l => l._id === pId);
              setSelectedParty(foundParty || null);

              setReferenceType(v.referenceType || 'Party-wise');
              setReferenceNo(v.referenceNo || '');
              if (v.againstBillId) setSelectedBillId(v.againstBillId);
              setAmount(v.totalDebit || v.totalCredit || '');
              setNarration(v.narration || '');
            }
          } else if (cb.length > 0) {
            setSelectedBankId(cb[0]._id);
            setSelectedBank(cb[0]);
          }
        }
      } catch (err) {
        console.error(err);
      }
    };
    init();
  }, [editId]);

  const handleBankChange = (id) => {
    setSelectedBankId(id);
    const b = cashBankLedgers.find(l => l._id === id);
    setSelectedBank(b || null);
  };

  const handlePartyChange = async (id) => {
    setSelectedPartyId(id);
    const p = partyLedgers.find(l => l._id === id);
    setSelectedParty(p || null);

    // Fetch unpaid bills if supplier
    if (id) {
      try {
        const res = await api.get(`/vouchers/pending-bills/${id}`);
        const bills = res.data || [];
        setPendingBills(bills);

        // Party-wise amount: sum of all pending bills for this party
        const totalPartyPending = bills.reduce((sum, b) => sum + (Number(b.balanceAmount) || 0), 0);
        const partyDue = totalPartyPending > 0
          ? Math.round(totalPartyPending * 100) / 100
          : (p?.currentBalance > 0 ? p.currentBalance : '');

        setAmount(partyDue);
        setSelectedBillId('');
        setReferenceType('Party-wise');
        setReferenceNo('');
      } catch (err) {
        setPendingBills([]);
        if (p?.currentBalance > 0) {
          setAmount(p.currentBalance);
        }
      }
    } else {
      setPendingBills([]);
      setAmount('');
    }
  };

  const handleBillSelect = (billId) => {
    setSelectedBillId(billId);
    if (!billId) {
      // Revert to Party-wise total
      const totalPartyPending = pendingBills.reduce((sum, b) => sum + (Number(b.balanceAmount) || 0), 0);
      const partyDue = totalPartyPending > 0
        ? Math.round(totalPartyPending * 100) / 100
        : (selectedParty?.currentBalance > 0 ? selectedParty.currentBalance : '');
      setAmount(partyDue);
      setReferenceNo('');
    } else {
      const bill = pendingBills.find(b => b._id === billId);
      if (bill) {
        setReferenceNo(bill.billNo);
        setAmount(bill.balanceAmount);
      }
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const trimmedVoucherNo = voucherNumber.trim();
    if (!trimmedVoucherNo) {
      toast.error('Please enter Voucher No');
      return;
    }
    if (!selectedBank) {
      toast.error('Please select Cash / Bank account');
      return;
    }
    if (!selectedParty) {
      toast.error('Please select Party / Expense account');
      return;
    }
    const payAmt = Number(amount);
    if (isNaN(payAmt) || payAmt <= 0) {
      toast.error('Please enter a valid payment amount');
      return;
    }

    // Double Entry:
    // Debit Party (reducing creditor or booking expense)
    // Credit Cash / Bank (reducing asset)
    const postEntries = [
      {
        ledger: selectedParty._id,
        ledgerName: selectedParty.name,
        entryType: 'Debit',
        amount: payAmt,
        particulars: `Payment to ${selectedParty.name} ${referenceNo ? `(Ref: ${referenceNo})` : ''}`
      },
      {
        ledger: selectedBank._id,
        ledgerName: selectedBank.name,
        entryType: 'Credit',
        amount: payAmt,
        particulars: `Paid via ${selectedBank.name}`
      }
    ];

    const payload = {
      voucherType: 'Payment',
      voucherNumber: trimmedVoucherNo,
      date,
      bankCashLedger: selectedBank._id,
      bankCashLedgerName: selectedBank.name,
      partyLedger: selectedParty._id,
      partyName: selectedParty.name,
      partyType: (selectedParty.groupName === 'Sundry Creditors' || selectedParty.ledgerType === 'Supplier') ? 'Supplier' : 'Other',
      referenceType,
      referenceNo: referenceNo || (referenceType === 'Party-wise' ? 'Party Settlement' : ''),
      againstBillId: (referenceType === 'Against Ref' && selectedBillId) ? selectedBillId : null,
      entries: postEntries,
      narration: narration ? narration.trim() : ''
    };

    try {
      setLoading(true);
      if (editId) {
        await api.put(`/vouchers/${editId}`, payload);
        toast.success(`Payment Voucher ${trimmedVoucherNo} updated successfully!`);
        navigate('/reports/payment-register');
      } else {
        await api.post('/vouchers', payload);
        toast.success('Payment Voucher posted successfully!');
        // Refresh next voucher number & refresh balances
        const [nextRes, ledgersRes] = await Promise.all([
          api.get('/vouchers/next-number/Payment'),
          api.get('/ledgers')
        ]);
        if (nextRes.data) setVoucherNumber(nextRes.data.nextNumber);
        if (ledgersRes.data) {
          const all = Array.isArray(ledgersRes.data) ? ledgersRes.data : (ledgersRes.data?.data || []);
          const cb = all.filter(l =>
            l.groupName === 'Cash-in-Hand' ||
            l.groupName === 'Bank Accounts' ||
            l.groupName === 'Bank OD A/c' ||
            l.ledgerType === 'Cash' ||
            l.ledgerType === 'Bank'
          );
          const parties = all.filter(l =>
            l.groupName !== 'Cash-in-Hand' &&
            l.groupName !== 'Bank Accounts' &&
            l.groupName !== 'Bank OD A/c'
          );
          setCashBankLedgers(cb);
          setPartyLedgers(parties);
        }
        setSelectedBankId('');
        setSelectedBank(null);
        setSelectedPartyId('');
        setSelectedParty(null);
        setPendingBills([]);
        setSelectedBillId('');
        setReferenceNo('');
        setReferenceType('Party-wise');
        setAmount('');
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
    <div className="max-w-4xl mx-auto space-y-4">
      {editId && (
        <div className="bg-amber-50 border border-amber-300 p-3 rounded-lg shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-amber-900">
          <div className="flex items-center space-x-2">
            <span className="bg-amber-600 text-white font-bold px-2 py-0.5 rounded text-[10px] uppercase">EDIT MODE</span>
            <span>Updating Voucher <strong className="font-mono text-blue-900">{voucherNumber}</strong>. Saving will reverse previous ledger balances and update all accounts.</span>
          </div>
          <button
            type="button"
            onClick={() => navigate('/vouchers/payment')}
            className="bg-amber-200 hover:bg-amber-300 text-amber-950 font-bold px-3 py-1 rounded shadow-sm self-start sm:self-auto cursor-pointer"
          >
            Cancel Edit
          </button>
        </div>
      )}
      {/* Voucher Container - Light Cream Theme */}
      <div className="bg-[#FFFDF0] border-2 border-[#FFF1B8] rounded-lg shadow-md overflow-hidden">
        {/* Top Header Card */}
        <div className="bg-[#FFFBEA] border-b border-[#FFF1B8] px-4 sm:px-6 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center space-x-3">
            <div className="bg-[#1976D2] text-white font-bold px-3 py-1 rounded text-sm tracking-wider uppercase font-mono shadow-sm">
              PAYMENT VOUCHER [F5]
            </div>
            <span className="text-xs text-amber-800 font-medium">Cash / Bank Disbursement Mode</span>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-4 text-xs">
              <div className="flex items-center space-x-1.5 bg-white px-3 py-1 rounded border border-[#FFF1B8] focus-within:border-[#1976D2] font-mono">
                <span className="text-gray-500 font-semibold">Voucher No:</span>
                <input
                  type="text"
                  value={voucherNumber}
                  onChange={(e) => setVoucherNumber(e.target.value)}
                  placeholder="PMT-0001"
                  required
                  title="Click to edit Voucher No"
                  className="w-24 sm:w-28 bg-transparent font-bold text-[#0D47A1] outline-none"
                />
                <Pencil className="w-3 h-3 text-gray-400 shrink-0" />
              </div>
              <div className="flex items-center space-x-1.5 bg-white px-3 py-1 rounded border border-[#FFF1B8]">
                <Calendar className="w-3.5 h-3.5 text-amber-600" />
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
          <form onSubmit={handleSave} className="p-3 sm:p-6 space-y-4 sm:space-y-5 text-xs">
            {/* Account (Cash / Bank) Section */}
            <div className="bg-white p-4 rounded border border-[#FFF1B8] shadow-sm space-y-2">
              <div className="flex items-center justify-between">
                <label className="block font-bold text-gray-800 uppercase tracking-wider text-[11px] flex items-center space-x-1.5">
                  <Landmark className="w-4 h-4 text-amber-600" />
                  <span>Account (Cash / Bank) <span className="text-rose-600">*</span></span>
                </label>

                {/* Cash/Bank Current Balance & Real-time Deduction Preview */}
                {selectedBank && (
                  <div className="flex flex-wrap items-center justify-between text-[11px] font-mono text-gray-600 gap-2">
                    <div>
                      <span>Current Balance: </span>
                      <span className={`font-bold px-2 py-0.5 rounded border ${selectedBank.balanceType === 'Credit' && selectedBank.currentBalance > 0
                        ? 'text-rose-700 bg-rose-50 border-rose-200'
                        : 'text-sky-800 bg-sky-50 border-sky-200'
                        }`}>
                        {selectedBank.balanceType === 'Credit' && selectedBank.currentBalance > 0 ? '-' : ''}
                        {formatCurrency(selectedBank.currentBalance)} {selectedBank.balanceType || 'Dr'}
                      </span>
                    </div>

                    {amount && !isNaN(Number(amount)) && Number(amount) > 0 && (() => {
                      const currentSigned = selectedBank.balanceType === 'Debit'
                        ? (Number(selectedBank.currentBalance) || 0)
                        : -(Number(selectedBank.currentBalance) || 0);
                      const afterPaymentSigned = currentSigned - Number(amount);
                      const isAfterDr = afterPaymentSigned >= 0;
                      const afterAbs = Math.abs(afterPaymentSigned);

                      return (
                        <div className="text-gray-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200 flex items-center space-x-1.5 shadow-xs">
                          <span>Balance After Payment: </span>
                          <span className={`font-bold font-mono ${isAfterDr ? 'text-blue-900' : 'text-rose-700'}`}>
                            {!isAfterDr ? '-' : ''}{formatCurrency(afterAbs)} {isAfterDr ? 'Dr' : 'Cr (Deficit)'}
                          </span>
                          <span className="text-rose-700 font-bold font-mono text-[10px] bg-rose-100 px-1 rounded">
                            (-{formatCurrency(amount)})
                          </span>
                        </div>
                      );
                    })()}
                  </div>
                )}
              </div>

              <SearchableSelect
                required
                accent="amber"
                value={selectedBankId}
                onChange={(val) => handleBankChange(val)}
                placeholder="-- Select Cash or Bank Account --"
                searchPlaceholder="Search cash or bank account..."
                className="bg-[#FFFEFA]"
                options={cashBankLedgers.map(l => ({
                  value: l._id,
                  label: l.name,
                  sublabel: l.groupName,
                  badge: `${l.balanceType === 'Credit' && l.currentBalance > 0 ? '-' : ''}${formatCurrency(l.currentBalance)} ${l.balanceType}`,
                  badgeColor: 'bg-amber-50 text-amber-800 border-amber-200'
                }))}
              />
            </div>

            {/* Party (Supplier / Expense) & Amount Section */}
            <div className="bg-white p-4 rounded border border-[#FFF1B8] shadow-sm space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Party Selection */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="block font-bold text-gray-800 uppercase tracking-wider text-[11px]">
                      Particulars / Party Name <span className="text-rose-600">*</span>
                    </label>
                  </div>
                  <SearchableSelect
                    required
                    accent="amber"
                    value={selectedPartyId}
                    onChange={(val) => handlePartyChange(val)}
                    placeholder="-- Select Supplier or Expense Head --"
                    searchPlaceholder="Search supplier or expense ledger..."
                    className="bg-[#FFFEFA]"
                    options={[
                      ...partyLedgers
                        .filter(l => l.groupName === 'Sundry Creditors' || l.ledgerType === 'Supplier')
                        .map(p => ({
                          value: p._id,
                          label: p.name,
                          group: 'Sundry Creditors (Suppliers)',
                          badge: `${formatCurrency(p.currentBalance)} ${p.balanceType}`,
                          badgeColor: 'bg-rose-50 text-rose-700 border-rose-200'
                        })),
                      ...partyLedgers
                        .filter(l => l.groupName.includes('Expenses') || l.ledgerType === 'Expense')
                        .map(p => ({
                          value: p._id,
                          label: p.name,
                          sublabel: p.groupName,
                          group: 'Direct / Indirect Expenses'
                        })),
                      ...partyLedgers
                        .filter(l =>
                          l.groupName !== 'Sundry Creditors' &&
                          l.ledgerType !== 'Supplier' &&
                          !l.groupName.includes('Expenses') &&
                          l.ledgerType !== 'Expense'
                        )
                        .map(p => ({
                          value: p._id,
                          label: p.name,
                          sublabel: p.groupName,
                          group: 'Other Account Heads'
                        }))
                    ]}
                  />

                  {/* Real-time Party Balance & Party-wise Quick Select */}
                  {selectedParty && (
                    <div className="flex flex-wrap items-center justify-between text-[11px] font-mono text-gray-600 pt-1.5 gap-1.5">
                      <div className="flex items-center space-x-1.5">
                        <span>Party Total Balance: </span>
                        <span className="font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                          {formatCurrency(selectedParty.currentBalance)} {selectedParty.balanceType || 'Cr'}
                        </span>
                      </div>
                      {pendingBills.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            const total = pendingBills.reduce((sum, b) => sum + (Number(b.balanceAmount) || 0), 0);
                            setAmount(Math.round(total * 100) / 100);
                            setSelectedBillId('');
                            setReferenceType('Party-wise');
                          }}
                          className="text-[10px] bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 px-2 py-0.5 rounded font-semibold transition-colors cursor-pointer"
                          title="Auto-fill total party outstanding across all bills"
                        >
                          Set Party Total Due: {formatCurrency(pendingBills.reduce((sum, b) => sum + (Number(b.balanceAmount) || 0), 0))} ({pendingBills.length} Bills)
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Amount Input */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="block font-bold text-gray-800 uppercase tracking-wider text-[11px]">
                      Amount Paid (₹) <span className="text-rose-600">*</span>
                    </label>
                    <span className="text-[10px] text-blue-700 font-semibold bg-blue-50 px-1.5 py-0.2 rounded border border-blue-200">
                      Party-wise Total
                    </span>
                  </div>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    placeholder="0.00"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full border border-gray-300 rounded px-3 py-2 text-sm font-mono font-bold text-[#0D47A1] bg-[#FFFEFA] focus:outline-none focus:border-[#1976D2]"
                  />
                </div>
              </div>

              {/* Reference Details: Party-wise by Default */}
              <div className="pt-3 border-t border-gray-100 grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-gray-700 text-[11px] mb-1">Settlement / Reference Mode</label>
                  <SearchableSelect
                    size="sm"
                    searchable={false}
                    accent="amber"
                    value={referenceType}
                    onChange={(newType) => {
                      setReferenceType(newType);
                      if (newType === 'Party-wise') {
                        setSelectedBillId('');
                        const total = pendingBills.reduce((sum, b) => sum + (Number(b.balanceAmount) || 0), 0);
                        if (total > 0) setAmount(Math.round(total * 100) / 100);
                        else if (selectedParty?.currentBalance > 0) setAmount(selectedParty.currentBalance);
                      }
                    }}
                    menuMinWidth={240}
                    options={[
                      { value: 'Party-wise', label: 'Party-wise Settlement', sublabel: 'All Bills / Party Balance' },
                      { value: 'Against Ref', label: 'Against Ref', sublabel: 'Single Bill' },
                      { value: 'Advance', label: 'Advance Payment' },
                      { value: 'On Account', label: 'On Account' }
                    ]}
                  />
                </div>

                {referenceType === 'Against Ref' && pendingBills.length > 0 ? (
                  <div className="md:col-span-2">
                    <label className="block font-semibold text-gray-700 text-[11px] mb-1">Select Bill (or choose Party Total)</label>
                    <SearchableSelect
                      size="sm"
                      accent="amber"
                      value={selectedBillId}
                      onChange={(val) => handleBillSelect(val)}
                      emptyOptionLabel={`Party-wise Total: ${formatCurrency(pendingBills.reduce((s, b) => s + (Number(b.balanceAmount) || 0), 0))} (All ${pendingBills.length} Bills)`}
                      placeholder="Select Bill"
                      searchPlaceholder="Search bill number..."
                      options={pendingBills.map(b => ({
                        value: b._id,
                        label: `Bill: ${b.billNo}`,
                        sublabel: `Total: ${formatCurrency(b.totalAmount)}`,
                        badge: `Due: ${formatCurrency(b.balanceAmount)}`,
                        badgeColor: 'bg-rose-50 text-rose-700 border-rose-200'
                      }))}
                    />
                  </div>
                ) : (
                  <div className="md:col-span-2">
                    <div className="flex justify-between items-center mb-1">
                      <label className="font-semibold text-gray-700 text-[11px]">Reference / Cheque / UTR / Transaction No.</label>
                      {referenceType === 'Party-wise' && pendingBills.length > 0 && (
                        <span className="text-[10px] text-blue-700 font-medium">
                          Cascades across all {pendingBills.length} pending bill(s) FIFO
                        </span>
                      )}
                    </div>
                    <input
                      type="text"
                      placeholder="e.g. NEFT-9928174 or Chq 00123 (Optional)"
                      value={referenceNo}
                      onChange={(e) => setReferenceNo(e.target.value)}
                      className="w-full border border-gray-300 rounded px-2.5 py-1 text-xs font-mono uppercase"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Double-Entry Preview Box */}
            <div className="bg-white p-3 rounded border border-[#FFF1B8] text-xs">
              <div className="font-semibold text-gray-700 uppercase tracking-wide text-[11px] mb-2 flex items-center space-x-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>Accounting Entry Preview</span>
              </div>
              <div className="space-y-1 font-mono">
                <div className="flex justify-between text-blue-900 bg-blue-50/50 p-1.5 rounded">
                  <span>Dr. {selectedParty ? selectedParty.name : '[Party / Expense Account]'}</span>
                  <span className="font-bold">{formatCurrency(amount || 0)}</span>
                </div>
                <div className="flex justify-between text-amber-900 bg-amber-50/50 p-1.5 rounded pl-6">
                  <span>To {selectedBank ? selectedBank.name : '[Cash / Bank Account]'} (Cr.)</span>
                  <span className="font-bold">{formatCurrency(amount || 0)}</span>
                </div>
              </div>
            </div>

            {/* Narration */}
            <div className="bg-white p-3 rounded border border-[#FFF1B8] space-y-1">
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

            {/* Buttons */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => navigate('/reports/payment-register')}
                className="px-4 py-2 border border-gray-300 bg-white hover:bg-gray-50 text-gray-700 rounded text-xs font-semibold cursor-pointer"
              >
                View Payment Register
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
                  <span>{loading ? (editId ? 'Updating...' : 'Posting...') : (editId ? 'Update Payment' : 'Save Payment [Ctrl+A]')}</span>
                </button>
              </div>
            </div>
          </form>
        </div >
      </div >
      );
};

      export default PaymentVoucher;
