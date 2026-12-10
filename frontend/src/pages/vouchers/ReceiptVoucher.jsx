import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import api from '../../services/api';
import { formatCurrency, formatInputDate } from '../../utils/formatters';
import {
  Wallet,
  Save,
  Calendar,
  Landmark,
  CheckCircle2,
  Pencil
} from 'lucide-react';
import toast from 'react-hot-toast';
import VoucherPrintModal from '../../components/common/VoucherPrintModal';
import SearchableSelect from '../../components/common/SearchableSelect';

const ReceiptVoucher = () => {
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

  // Selected Party (Customer or Income)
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
          editId ? Promise.resolve({ data: null }) : api.get('/vouchers/next-number/Receipt'),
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

    // Fetch unpaid bills if customer
    if (id) {
      try {
        const res = await api.get(`/vouchers/pending-bills/${id}`);
        const bills = res.data || [];
        setPendingBills(bills);

        // Party-wise amount: sum of all pending bills for this customer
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
      toast.error('Please select Customer / Income account');
      return;
    }
    const rctAmt = Number(amount);
    if (isNaN(rctAmt) || rctAmt <= 0) {
      toast.error('Please enter a valid receipt amount');
      return;
    }

    // Double Entry (Opposite of payment):
    // Debit Cash / Bank (increasing asset)
    // Credit Customer / Income (reducing receivable or booking revenue)
    const postEntries = [
      {
        ledger: selectedBank._id,
        ledgerName: selectedBank.name,
        entryType: 'Debit',
        amount: rctAmt,
        particulars: `Received into ${selectedBank.name}`
      },
      {
        ledger: selectedParty._id,
        ledgerName: selectedParty.name,
        entryType: 'Credit',
        amount: rctAmt,
        particulars: `Received from ${selectedParty.name} ${referenceNo ? `(Ref: ${referenceNo})` : ''}`
      }
    ];

    const payload = {
      voucherType: 'Receipt',
      voucherNumber: trimmedVoucherNo,
      date,
      bankCashLedger: selectedBank._id,
      bankCashLedgerName: selectedBank.name,
      partyLedger: selectedParty._id,
      partyName: selectedParty.name,
      partyType: (selectedParty.groupName === 'Sundry Debtors' || selectedParty.ledgerType === 'Customer') ? 'Customer' : 'Other',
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
        toast.success(`Receipt Voucher ${trimmedVoucherNo} updated successfully!`);
        navigate('/reports/receipt-register');
      } else {
        await api.post('/vouchers', payload);
        toast.success('Receipt Voucher posted successfully!');
        // Refresh next voucher number & balances
        const [nextRes, ledgersRes] = await Promise.all([
          api.get('/vouchers/next-number/Receipt'),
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
            onClick={() => navigate('/vouchers/receipt')}
            className="bg-amber-200 hover:bg-amber-300 text-amber-950 font-bold px-3 py-1 rounded shadow-sm self-start sm:self-auto cursor-pointer"
          >
            Cancel Edit
          </button>
        </div>
      )}
      {/* Voucher Container - Light Cream Theme (Identical to Payment Voucher) */}
      <div className="bg-[#FFFDF0] border-2 border-[#FFF1B8] rounded-lg shadow-md overflow-hidden">
        {/* Top Header Card */}
        <div className="bg-[#FFFBEA] border-b border-[#FFF1B8] px-4 sm:px-6 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center space-x-3">
            <div className="bg-[#1976D2] text-white font-bold px-3 py-1 rounded text-sm tracking-wider uppercase font-mono shadow-sm">
              RECEIPT VOUCHER [F6]
            </div>
            <span className="text-xs text-amber-800 font-medium">Cash / Bank Inflow & Collection Mode</span>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-4 text-xs">
              <div className="flex items-center space-x-1.5 bg-white px-3 py-1 rounded border border-[#FFF1B8] focus-within:border-[#1976D2] font-mono">
                <span className="text-gray-500 font-semibold">Voucher No:</span>
                <input
                  type="text"
                  value={voucherNumber}
                  onChange={(e) => setVoucherNumber(e.target.value)}
                  placeholder="RCT-0001"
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
                  <span>Account (Cash / Bank Deposited In) <span className="text-rose-600">*</span></span>
                </label>

                {/* Cash/Bank Current Balance & Real-time Addition Preview */}
                {selectedBank && (
                  <div className="flex flex-wrap items-center justify-between text-[11px] font-mono text-gray-600 gap-2">
                    <div>
                      <span>Current Balance: </span>
                      <span className={`font-bold px-2 py-0.5 rounded border ${selectedBank.balanceType === 'Credit' && selectedBank.currentBalance > 0
                        ? 'text-rose-700 bg-rose-50 border-rose-200'
                        : 'text-emerald-800 bg-emerald-50 border-emerald-200'
                        }`}>
                        {selectedBank.balanceType === 'Credit' && selectedBank.currentBalance > 0 ? '-' : ''}
                        {formatCurrency(selectedBank.currentBalance)} {selectedBank.balanceType || 'Dr'}
                      </span>
                    </div>

                    {amount && !isNaN(Number(amount)) && Number(amount) > 0 && (() => {
                      const currentSigned = selectedBank.balanceType === 'Debit'
                        ? (Number(selectedBank.currentBalance) || 0)
                        : -(Number(selectedBank.currentBalance) || 0);
                      const afterReceiptSigned = currentSigned + Number(amount);
                      const isAfterDr = afterReceiptSigned >= 0;
                      const afterAbs = Math.abs(afterReceiptSigned);

                      return (
                        <div className="text-gray-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 flex items-center space-x-1.5 shadow-xs">
                          <span>Balance After Receipt: </span>
                          <span className={`font-bold font-mono ${isAfterDr ? 'text-emerald-800' : 'text-rose-700'}`}>
                            {!isAfterDr ? '-' : ''}{formatCurrency(afterAbs)} {isAfterDr ? 'Dr' : 'Cr (Deficit)'}
                          </span>
                          <span className="text-emerald-700 font-bold font-mono text-[10px] bg-emerald-100 px-1 rounded">
                            (+{formatCurrency(amount)})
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

            {/* Party (Customer / Income) & Amount Section */}
            <div className="bg-white p-4 rounded border border-[#FFF1B8] shadow-sm space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Customer Selection */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="block font-bold text-gray-800 uppercase tracking-wider text-[11px]">
                      Particulars / Customer (Payer) <span className="text-rose-600">*</span>
                    </label>
                  </div>
                  <SearchableSelect
                    required
                    accent="amber"
                    value={selectedPartyId}
                    onChange={(val) => handlePartyChange(val)}
                    placeholder="-- Select Customer or Income Head --"
                    searchPlaceholder="Search customer or income ledger..."
                    className="bg-[#FFFEFA]"
                    options={[
                      ...partyLedgers
                        .filter(l => l.groupName === 'Sundry Debtors' || l.ledgerType === 'Customer')
                        .map(p => ({
                          value: p._id,
                          label: p.name,
                          group: 'Sundry Debtors (Customers)',
                          badge: `${formatCurrency(p.currentBalance)} ${p.balanceType}`,
                          badgeColor: 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        })),
                      ...partyLedgers
                        .filter(l => l.groupName.includes('Income') || l.ledgerType === 'Income')
                        .map(p => ({
                          value: p._id,
                          label: p.name,
                          sublabel: p.groupName,
                          group: 'Direct / Indirect Income Heads'
                        })),
                      ...partyLedgers
                        .filter(l =>
                          l.groupName !== 'Sundry Debtors' &&
                          l.ledgerType !== 'Customer' &&
                          !l.groupName.includes('Income') &&
                          l.ledgerType !== 'Income'
                        )
                        .map(p => ({
                          value: p._id,
                          label: p.name,
                          sublabel: p.groupName,
                          group: 'Other Account Heads'
                        }))
                    ]}
                  />

                  {/* Real-time Customer Balance & Party-wise Quick Select */}
                  {selectedParty && (
                    <div className="flex flex-wrap items-center justify-between text-[11px] font-mono text-gray-600 pt-1.5 gap-1.5">
                      <div className="flex items-center space-x-1.5">
                        <span>Customer Total Balance: </span>
                        <span className="font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                          {formatCurrency(selectedParty.currentBalance)} {selectedParty.balanceType || 'Dr'}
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
                          className="text-[10px] bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border border-emerald-200 px-2 py-0.5 rounded font-semibold transition-colors cursor-pointer"
                          title="Auto-fill total customer outstanding across all bills"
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
                      Amount Received (₹) <span className="text-rose-600">*</span>
                    </label>
                    <span className="text-[10px] text-emerald-700 font-semibold bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-200">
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
                      { value: 'Party-wise', label: 'Party-wise Settlement', sublabel: 'All Invoices / Party Balance' },
                      { value: 'Against Ref', label: 'Against Ref', sublabel: 'Single Invoice' },
                      { value: 'Advance', label: 'Advance Received' },
                      { value: 'On Account', label: 'On Account' }
                    ]}
                  />
                </div>

                {referenceType === 'Against Ref' && pendingBills.length > 0 ? (
                  <div className="md:col-span-2">
                    <label className="block font-semibold text-gray-700 text-[11px] mb-1">Select Invoice (or choose Party Total)</label>
                    <SearchableSelect
                      size="sm"
                      accent="amber"
                      value={selectedBillId}
                      onChange={(val) => handleBillSelect(val)}
                      emptyOptionLabel={`Party-wise Total: ${formatCurrency(pendingBills.reduce((s, b) => s + (Number(b.balanceAmount) || 0), 0))} (All ${pendingBills.length} Invoices)`}
                      placeholder="Select Invoice"
                      searchPlaceholder="Search invoice number..."
                      options={pendingBills.map(b => ({
                        value: b._id,
                        label: `Bill: ${b.billNo}`,
                        sublabel: `Total: ${formatCurrency(b.totalAmount)}`,
                        badge: `Due: ${formatCurrency(b.balanceAmount)}`,
                        badgeColor: 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      }))}
                    />
                  </div>
                ) : (
                  <div className="md:col-span-2">
                    <div className="flex justify-between items-center mb-1">
                      <label className="font-semibold text-gray-700 text-[11px]">Reference / Cheque / UTR / RTGS No.</label>
                      {referenceType === 'Party-wise' && pendingBills.length > 0 && (
                        <span className="text-[10px] text-emerald-700 font-medium">
                          Cascades across all {pendingBills.length} pending invoice(s) FIFO
                        </span>
                      )}
                    </div>
                    <input
                      type="text"
                      placeholder="e.g. RTGS-118274 or Chq 998822 (Optional)"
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
                  <span>Dr. {selectedBank ? selectedBank.name : '[Cash / Bank Account]'}</span>
                  <span className="font-bold">{formatCurrency(amount || 0)}</span>
                </div>
                <div className="flex justify-between text-emerald-900 bg-emerald-50/50 p-1.5 rounded pl-6">
                  <span>To {selectedParty ? selectedParty.name : '[Customer / Income Account]'} (Cr.)</span>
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
                onClick={() => navigate('/reports/receipt-register')}
                className="px-4 py-2 border border-gray-300 bg-white hover:bg-gray-50 text-gray-700 rounded text-xs font-semibold cursor-pointer"
              >
                View Receipt Register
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
                  <span>{loading ? (editId ? 'Updating...' : 'Posting...') : (editId ? 'Update Receipt' : 'Save Receipt [Ctrl+A]')}</span>
                </button>
              </div>
            </div>
          </form>
        </div >
      </div >
      );
};

      export default ReceiptVoucher;
