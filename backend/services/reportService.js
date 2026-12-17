import {
  getModelByVoucherType,
  getAllVouchers,
  VOUCHER_MODELS
} from '../models/voucherModels.js';
import { PurchaseVoucher } from '../models/PurchaseVoucher.js';
import { SalesVoucher } from '../models/SalesVoucher.js';
import { PaymentVoucher } from '../models/PaymentVoucher.js';
import { ReceiptVoucher } from '../models/ReceiptVoucher.js';
import { JournalVoucher } from '../models/JournalVoucher.js';
import { Ledger } from '../models/Ledger.js';
import { AccountGroup } from '../models/AccountGroup.js';
import { BillReference } from '../models/BillReference.js';
import { Customer } from '../models/Customer.js';
import { Supplier } from '../models/Supplier.js';
import { AccountingEngine } from './accountingEngine.js';

const getLedgerId = (l) => {
  if (!l) return '';
  if (l._id) return l._id.toString();
  if (typeof l === 'string') return l;
  return l.toString();
};

export class ReportService {
  /**
   * Helper to parse date range
   */
  static parseDateRange(startDate, endDate) {
    const start = startDate ? new Date(startDate) : new Date(new Date().getFullYear(), 0, 1);
    start.setHours(0, 0, 0, 0);

    const end = endDate ? new Date(endDate) : new Date();
    end.setHours(23, 59, 59, 999);

    return { start, end };
  }

  /**
   * Day Book: All vouchers in date range across all separate models
   */
  static async getDayBook(startDate, endDate, voucherType = null) {
    const { start, end } = this.parseDateRange(startDate, endDate);
    const query = {
      date: { $gte: start, $lte: end },
      status: 'Posted'
    };

    const sortOrder = { date: -1, createdAt: -1, voucherNumber: -1 };
    let vouchers = [];
    if (voucherType && voucherType !== 'All') {
      const Model = getModelByVoucherType(voucherType);
      vouchers = Model ? await Model.find(query).sort(sortOrder).lean() : [];
    } else {
      vouchers = await getAllVouchers(query, sortOrder, { populate: false });
    }

    let totalDebit = 0;
    let totalCredit = 0;

    vouchers.forEach(v => {
      totalDebit += (v.totalDebit || 0);
      totalCredit += (v.totalCredit || 0);
    });

    return {
      startDate: start,
      endDate: end,
      totalVouchers: vouchers.length,
      totalDebit: Math.round(totalDebit * 100) / 100,
      totalCredit: Math.round(totalCredit * 100) / 100,
      records: vouchers
    };
  }

  /**
   * Register by Voucher Type (Purchase, Sales, Payment, Receipt) from its own Model
   */
  static async getRegister(voucherType, startDate, endDate, partyLedger = null) {
    const { start, end } = this.parseDateRange(startDate, endDate);
    const query = {
      date: { $gte: start, $lte: end },
      status: 'Posted'
    };
    if (partyLedger) {
      query.partyLedger = partyLedger;
    }

    const Model = getModelByVoucherType(voucherType);
    const sortOrder = { date: -1, createdAt: -1, voucherNumber: -1 };
    const vouchers = Model ? await Model.find(query).sort(sortOrder).lean() : [];
    let totalAmount = 0;

    const records = vouchers.map(v => {
      const amt = voucherType === 'Purchase'
        ? v.totalCredit
        : (voucherType === 'Sales' ? v.totalDebit : (v.amount || v.totalDebit || v.totalCredit));
      totalAmount += amt;
      return {
        _id: v._id,
        date: v.date,
        voucherType: v.voucherType,
        voucherNumber: v.voucherNumber,
        partyName: v.partyName,
        partyLedger: v.partyLedger,
        supplierInvoiceNo: v.supplierInvoiceNo,
        supplierInvoiceDate: v.supplierInvoiceDate,
        bankCashLedgerName: v.bankCashLedgerName,
        referenceType: v.referenceType,
        referenceNo: v.referenceNo,
        amount: amt,
        narration: v.narration,
        createdAt: v.createdAt,
        entries: v.entries || [],
        totalDebit: v.totalDebit || amt,
        totalCredit: v.totalCredit || amt
      };
    });

    return {
      voucherType,
      startDate: start,
      endDate: end,
      count: records.length,
      totalAmount: Math.round(totalAmount * 100) / 100,
      records
    };
  }

  /**
   * Ledger Statement (Customer, Supplier, or General Ledger)
   */
  static async getLedgerStatement(ledgerId, startDate, endDate) {
    const ledger = await Ledger.findById(ledgerId).lean();
    if (!ledger) throw new Error('Ledger not found');

    const { start, end } = this.parseDateRange(startDate, endDate);

    // Compute Opening balance up to startDate
    // 1. Initial master opening balance
    let runningBalance = ledger.openingBalanceType === 'Debit' ? ledger.openingBalance : -ledger.openingBalance;

    // 2. Fetch prior and period vouchers in parallel without heavy populate
    const [priorVouchers, periodVouchers] = await Promise.all([
      getAllVouchers({
        'entries.ledger': ledgerId,
        date: { $lt: start },
        status: 'Posted'
      }, { date: 1 }, { populate: false }),
      getAllVouchers({
        $or: [
          { 'entries.ledger': ledgerId },
          { partyLedger: ledgerId },
          { bankCashLedger: ledgerId }
        ],
        date: { $gte: start, $lte: end },
        status: 'Posted'
      }, { date: 1, voucherNumber: 1 }, { populate: false })
    ]);

    for (const v of priorVouchers) {
      for (const entry of v.entries) {
        if (getLedgerId(entry.ledger) === ledgerId.toString()) {
          runningBalance += entry.entryType === 'Debit' ? entry.amount : -entry.amount;
        }
      }
    }

    const openingBalanceAmt = Math.abs(runningBalance);
    const openingBalanceType = runningBalance >= 0 ? 'Debit' : 'Credit';

    let totalDebit = 0;
    let totalCredit = 0;
    const records = [];

    for (const v of periodVouchers) {
      for (const entry of v.entries) {
        if (getLedgerId(entry.ledger) === ledgerId.toString()) {
          if (entry.entryType === 'Debit') {
            totalDebit += entry.amount;
            runningBalance += entry.amount;
          } else {
            totalCredit += entry.amount;
            runningBalance -= entry.amount;
          }

          records.push({
            date: v.date,
            voucherId: v._id,
            voucherType: v.voucherType,
            voucherNumber: v.voucherNumber,
            particulars: entry.particulars || v.narration || (entry.entryType === 'Debit' ? 'To Account' : 'By Account'),
            debit: entry.entryType === 'Debit' ? entry.amount : 0,
            credit: entry.entryType === 'Credit' ? entry.amount : 0,
            balance: Math.round(Math.abs(runningBalance) * 100) / 100,
            balanceType: runningBalance >= 0 ? 'Debit' : 'Credit'
          });
        }
      }
    }

    const closingBalance = Math.round(Math.abs(runningBalance) * 100) / 100;
    const closingBalanceType = runningBalance >= 0 ? 'Debit' : 'Credit';

    return {
      ledger: {
        _id: ledger._id,
        name: ledger.name,
        groupName: ledger.groupName,
        ledgerType: ledger.ledgerType,
        gstin: ledger.gstin,
        mobileNumber: ledger.mobileNumber,
        address: ledger.address
      },
      startDate: start,
      endDate: end,
      openingBalance: Math.round(openingBalanceAmt * 100) / 100,
      openingBalanceType,
      totalDebit: Math.round(totalDebit * 100) / 100,
      totalCredit: Math.round(totalCredit * 100) / 100,
      closingBalance,
      closingBalanceType,
      records
    };
  }

  /**
   * Outstanding Report (Customer / Supplier)
   */
  static async getOutstanding(partyType, partyLedgerId = null, statusFilter = 'All') {
    const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
    const isCustomer = partyType === 'Customer';

    // 1. Reconcile single party if requested; avoid N+1 DB writes across all parties on GET
    if (partyLedgerId) {
      await AccountingEngine.reconcilePartyBills(partyLedgerId);
    }

    // 2. Fetch target party ledgers, bills, payment/receipt vouchers, and journal vouchers in parallel
    const targetPartiesQuery = partyLedgerId
      ? { _id: partyLedgerId }
      : {
        $or: [
          { groupName: isCustomer ? 'Sundry Debtors' : 'Sundry Creditors' },
          { ledgerType: partyType }
        ]
      };

    const billQuery = { partyType };
    if (partyLedgerId) {
      billQuery.partyLedgerId = partyLedgerId;
    }

    const voucherQuery = { status: 'Posted' };
    if (partyLedgerId) {
      voucherQuery.partyLedger = partyLedgerId;
    }

    const [targetParties, bills, settlementVouchers, journalVouchers] = await Promise.all([
      Ledger.find(targetPartiesQuery).sort({ name: 1 }).lean(),
      BillReference.find(billQuery).sort({ billDate: 1, createdAt: 1 }).lean(),
      isCustomer
        ? ReceiptVoucher.find(voucherQuery).select('partyLedger totalCredit referenceType referenceNo againstBillId date').sort({ date: 1, createdAt: 1 }).lean()
        : PaymentVoucher.find(voucherQuery).select('partyLedger totalDebit referenceType referenceNo againstBillId date').sort({ date: 1, createdAt: 1 }).lean(),
      JournalVoucher.find({ status: 'Posted' }).select('voucherNumber date createdAt entries').sort({ date: 1, createdAt: 1 }).lean()
    ]);

    const now = new Date();
    const allRecords = [];
    const matchedBillIds = new Set();

    // 3. Build consolidated & bill-wise records per party including Opening Balance & Journal entries
    for (const p of targetParties) {
      const pIdStr = p._id.toString();
      const cleanPName = (p.name || '').trim().toLowerCase();

      const openingAmt = Number(p.openingBalance) || 0;
      const openingType = p.openingBalanceType || (isCustomer ? 'Debit' : 'Credit');
      const openingDue = isCustomer
        ? (openingType === 'Debit' && openingAmt > 0 ? round2(openingAmt) : 0)
        : (openingType === 'Credit' && openingAmt > 0 ? round2(openingAmt) : 0);
      const openingAdv = isCustomer
        ? (openingType === 'Credit' && openingAmt > 0 ? round2(openingAmt) : 0)
        : (openingType === 'Debit' && openingAmt > 0 ? round2(openingAmt) : 0);

      const partyBills = bills.filter(b => {
        const matchesId = b.partyLedgerId && b.partyLedgerId.toString() === pIdStr;
        const matchesName = !b.partyLedgerId && b.partyName && b.partyName.trim().toLowerCase() === cleanPName;
        if (matchesId || matchesName) {
          matchedBillIds.add(b._id.toString());
          return true;
        }
        return false;
      });

      const partyVouchers = settlementVouchers.filter(
        v => v.partyLedger && v.partyLedger.toString() === pIdStr
      );

      // Build chronological obligations (Opening Due -> Sales/Purchase Bills -> Journal Due entries)
      const obligations = [];

      if (openingDue > 0) {
        obligations.push({
          _id: `op-${p._id}`,
          partyName: p.name,
          partyLedgerId: p._id,
          billNo: 'OPENING-BAL',
          voucherNumber: 'OPENING-BAL',
          billDate: p.openingBalanceDate || p.createdAt || now,
          dueDate: null,
          voucherType: 'Opening',
          totalAmount: openingDue,
          settledAmount: 0,
          balanceAmount: openingDue,
          advanceAmount: 0,
          overdueDays: 0,
          isOpening: true
        });
      }

      for (const b of partyBills) {
        const due = b.dueDate || b.billDate;
        const diffTime = now.getTime() - new Date(due).getTime();
        const overdueDays = Math.max(0, Math.floor(diffTime / (1000 * 60 * 60 * 24)));

        obligations.push({
          _id: b._id,
          partyName: p.name || b.partyName,
          partyLedgerId: b.partyLedgerId || p._id,
          billNo: b.billNo,
          voucherNumber: b.voucherNumber || '',
          billDate: b.billDate,
          dueDate: b.dueDate,
          voucherType: b.voucherType,
          totalAmount: round2(b.totalAmount),
          settledAmount: 0,
          balanceAmount: round2(b.totalAmount),
          advanceAmount: 0,
          overdueDays
        });
      }

      // Include posted Journal entries affecting this party
      const journalCredits = [];
      for (const jv of journalVouchers) {
        for (let idx = 0; idx < (jv.entries || []).length; idx++) {
          const e = jv.entries[idx];
          if (getLedgerId(e.ledger) !== pIdStr) continue;
          const amt = round2(e.amount);
          if (amt <= 0) continue;

          const increasesDue = isCustomer ? e.entryType === 'Debit' : e.entryType === 'Credit';
          if (increasesDue) {
            obligations.push({
              _id: `jrn-${jv._id}-${idx}`,
              partyName: p.name,
              partyLedgerId: p._id,
              billNo: jv.voucherNumber || 'JOURNAL',
              voucherNumber: jv.voucherNumber || '',
              billDate: jv.date || jv.createdAt || now,
              dueDate: null,
              voucherType: 'Journal',
              totalAmount: amt,
              settledAmount: 0,
              balanceAmount: amt,
              advanceAmount: 0,
              overdueDays: 0
            });
          } else {
            journalCredits.push(amt);
          }
        }
      }

      // Collect settlements: Opening Advance + Journal Credits + Receipt/Payment Vouchers
      const unallocatedCredits = [];
      if (openingAdv > 0) unallocatedCredits.push(openingAdv);
      for (const jc of journalCredits) unallocatedCredits.push(jc);

      for (const v of partyVouchers) {
        const vAmount = round2(isCustomer ? v.totalCredit : v.totalDebit);
        if (vAmount <= 0) continue;

        let matchedBill = null;
        if (v.referenceType === 'Against Ref' && v.againstBillId) {
          matchedBill = obligations.find(o => !o.isOpening && o._id.toString() === v.againstBillId.toString());
        }
        if (!matchedBill && v.referenceType === 'Against Ref' && v.referenceNo) {
          const cleanRef = v.referenceNo.trim().toLowerCase();
          matchedBill = obligations.find(o =>
            !o.isOpening &&
            ((o.billNo && o.billNo.toLowerCase() === cleanRef) ||
              (o.voucherNumber && o.voucherNumber.toLowerCase() === cleanRef))
          );
        }

        if (matchedBill) {
          const pendingOnMatched = Math.max(0, round2(matchedBill.totalAmount - matchedBill.settledAmount));
          const alloc = Math.min(vAmount, pendingOnMatched);
          matchedBill.settledAmount = round2(matchedBill.settledAmount + alloc);
          matchedBill.balanceAmount = Math.max(0, round2(matchedBill.totalAmount - matchedBill.settledAmount));
          const excess = round2(vAmount - alloc);
          if (excess > 0) {
            unallocatedCredits.push(excess);
          }
        } else {
          unallocatedCredits.push(vAmount);
        }
      }

      // Allocate unallocated credits (Opening Advance, Party-wise Payments/Receipts, etc.) FIFO
      let remainingCredit = round2(unallocatedCredits.reduce((sum, amt) => sum + amt, 0));
      for (const o of obligations) {
        if (remainingCredit <= 0) break;
        const pendingOnObl = Math.max(0, round2(o.totalAmount - o.settledAmount));
        if (pendingOnObl > 0) {
          const alloc = Math.min(remainingCredit, pendingOnObl);
          o.settledAmount = round2(o.settledAmount + alloc);
          o.balanceAmount = Math.max(0, round2(o.totalAmount - o.settledAmount));
          remainingCredit = round2(remainingCredit - alloc);
        }
      }

      // Finalize status for each obligation item
      for (const o of obligations) {
        const displayStatus = o.balanceAmount <= 0
          ? 'Paid'
          : (o.settledAmount > 0 ? 'Partially Paid' : 'Pending');

        allRecords.push({
          ...o,
          status: displayStatus,
          isAdvance: false
        });
      }

      // If excess credit/advance remains after settling all bills & opening due, add Advance record
      if (remainingCredit > 0) {
        const advBillNo = (openingAdv > 0 && partyVouchers.length === 0 && journalCredits.length === 0)
          ? 'OPENING-ADV'
          : (isCustomer ? 'ADVANCE-RECEIPT' : 'ADVANCE-PAYMENT');

        allRecords.push({
          _id: `adv-${p._id}`,
          partyName: p.name,
          partyLedgerId: p._id,
          billNo: advBillNo,
          voucherNumber: advBillNo,
          billDate: partyVouchers.length > 0
            ? partyVouchers[partyVouchers.length - 1].date
            : (p.openingBalanceDate || p.createdAt || now),
          dueDate: null,
          voucherType: isCustomer ? 'Receipt' : 'Payment',
          totalAmount: 0,
          settledAmount: remainingCredit,
          balanceAmount: 0,
          overdueDays: 0,
          status: 'Advance',
          advanceAmount: remainingCredit,
          isAdvance: true
        });
      }
    }

    // Include any orphan BillReference records whose partyLedger wasn't in targetParties
    for (const b of bills) {
      if (matchedBillIds.has(b._id.toString())) continue;
      const isAdvance = b.settledAmount > b.totalAmount || b.status === 'Advance' || (b.advanceAmount > 0);
      const advAmt = isAdvance ? round2(Math.max(b.advanceAmount || 0, b.settledAmount - b.totalAmount)) : 0;
      const due = b.dueDate || b.billDate;
      const diffTime = now.getTime() - new Date(due).getTime();
      const overdueDays = Math.max(0, Math.floor(diffTime / (1000 * 60 * 60 * 24)));
      let displayStatus = 'Pending';
      if (isAdvance) displayStatus = 'Advance';
      else if (b.balanceAmount <= 0) displayStatus = 'Paid';
      else if (b.settledAmount > 0) displayStatus = 'Partially Paid';

      allRecords.push({
        _id: b._id,
        partyName: b.partyName,
        partyLedgerId: b.partyLedgerId,
        billNo: b.billNo,
        voucherNumber: b.voucherNumber || '',
        billDate: b.billDate,
        dueDate: b.dueDate,
        voucherType: b.voucherType,
        totalAmount: round2(b.totalAmount),
        settledAmount: round2(b.settledAmount),
        balanceAmount: round2(b.balanceAmount),
        advanceAmount: advAmt,
        overdueDays,
        status: displayStatus,
        isAdvance
      });
    }

    // Sort allRecords newest first for Bill-wise display
    allRecords.sort((a, b) => new Date(b.billDate || 0) - new Date(a.billDate || 0));

    // 4. Consolidate into 1 Single Entry per Party (Supplier / Customer)
    const partyMap = new Map();

    for (const r of allRecords) {
      const cleanName = (r.partyName || '').trim().replace(/\s+/g, ' ');
      const pKey = cleanName.toLowerCase();
      if (!pKey) continue;

      if (!partyMap.has(pKey)) {
        partyMap.set(pKey, {
          _id: r.partyLedgerId ? r.partyLedgerId.toString() : pKey,
          partyLedgerId: r.partyLedgerId,
          partyName: cleanName,
          bills: [],
          billNos: [],
          totalAmount: 0,
          settledAmount: 0,
          latestBillDate: r.billDate,
          earliestDueDate: r.dueDate,
          maxOverdueDays: 0
        });
      }

      const pGroup = partyMap.get(pKey);
      pGroup.bills.push(r);
      if (r.billNo && !pGroup.billNos.includes(r.billNo)) {
        pGroup.billNos.push(r.billNo);
      }
      pGroup.totalAmount = Math.round((pGroup.totalAmount + (r.totalAmount || 0)) * 100) / 100;
      pGroup.settledAmount = Math.round((pGroup.settledAmount + (r.settledAmount || 0)) * 100) / 100;

      if (r.billDate && (!pGroup.latestBillDate || new Date(r.billDate) > new Date(pGroup.latestBillDate))) {
        pGroup.latestBillDate = r.billDate;
      }
      if (r.dueDate && (!pGroup.earliestDueDate || new Date(r.dueDate) < new Date(pGroup.earliestDueDate))) {
        pGroup.earliestDueDate = r.dueDate;
      }
      if (r.overdueDays > pGroup.maxOverdueDays) {
        pGroup.maxOverdueDays = r.overdueDays;
      }
    }

    const partyRecords = Array.from(partyMap.values()).map(p => {
      let pStatus = 'Pending';
      let pBalance = 0;
      let pAdvance = 0;
      let isAdv = false;

      if (p.settledAmount > p.totalAmount) {
        pAdvance = Math.round((p.settledAmount - p.totalAmount) * 100) / 100;
        pBalance = 0;
        pStatus = 'Advance';
        isAdv = true;
      } else if (p.settledAmount === p.totalAmount && p.totalAmount > 0) {
        pBalance = 0;
        pAdvance = 0;
        pStatus = 'Paid';
      } else if (p.settledAmount > 0 && p.settledAmount < p.totalAmount) {
        pBalance = Math.round((p.totalAmount - p.settledAmount) * 100) / 100;
        pAdvance = 0;
        pStatus = 'Partially Paid';
      } else if (p.totalAmount === 0 && p.settledAmount > 0) {
        pAdvance = p.settledAmount;
        pBalance = 0;
        pStatus = 'Advance';
        isAdv = true;
      } else {
        pBalance = p.totalAmount;
        pAdvance = 0;
        pStatus = 'Pending';
      }

      const billDisplay = p.billNos.length > 0
        ? p.billNos.join(', ')
        : (partyType === 'Supplier' ? 'ADVANCE-PAYMENT' : 'ADVANCE-RECEIPT');

      return {
        _id: p._id,
        partyLedgerId: p.partyLedgerId,
        partyName: p.partyName,
        billNo: billDisplay,
        billsCount: p.bills.length,
        billDate: p.latestBillDate,
        dueDate: p.earliestDueDate,
        totalAmount: p.totalAmount,
        settledAmount: p.settledAmount,
        balanceAmount: pBalance,
        advanceAmount: pAdvance,
        overdueDays: p.maxOverdueDays,
        status: pStatus,
        isAdvance: isAdv,
        bills: p.bills
      };
    });

    // 5. Apply statusFilter if specified
    const filterFn = (r) => {
      if (!statusFilter || statusFilter === 'All') return true;
      if (statusFilter === 'Pending') return r.status === 'Pending' || r.status === 'Partially Paid';
      if (statusFilter === 'Paid') return r.status === 'Paid';
      if (statusFilter === 'Advance') return r.status === 'Advance';
      return true;
    };

    const filteredPartyRecords = partyRecords.filter(filterFn);
    const filteredBillRecords = allRecords.filter(filterFn);

    const totalPartyInvoiced = Math.round(filteredPartyRecords.reduce((sum, p) => sum + p.totalAmount, 0) * 100) / 100;
    const totalPartySettled = Math.round(filteredPartyRecords.reduce((sum, p) => sum + p.settledAmount, 0) * 100) / 100;
    const totalPartyPending = Math.round(filteredPartyRecords.reduce((sum, p) => sum + p.balanceAmount, 0) * 100) / 100;
    const totalPartyAdvance = Math.round(filteredPartyRecords.reduce((sum, p) => sum + p.advanceAmount, 0) * 100) / 100;

    return {
      partyType,
      count: filteredPartyRecords.length,
      totalInvoicedAmount: totalPartyInvoiced,
      totalSettledAmount: totalPartySettled,
      totalPendingAmount: totalPartyPending,
      totalAdvanceAmount: totalPartyAdvance,
      counts: {
        all: partyRecords.length,
        pending: partyRecords.filter(r => r.status === 'Pending' || r.status === 'Partially Paid').length,
        paid: partyRecords.filter(r => r.status === 'Paid').length,
        advance: partyRecords.filter(r => r.status === 'Advance').length
      },
      records: filteredPartyRecords,
      partyRecords: filteredPartyRecords,
      billRecords: filteredBillRecords,
      detailedBills: allRecords
    };
  }

  /**
   * Trial Balance
   */
  static async getTrialBalance(asOfDate) {
    const dateLimit = asOfDate ? new Date(asOfDate) : new Date();
    dateLimit.setHours(23, 59, 59, 999);

    const [ledgers, vouchers] = await Promise.all([
      Ledger.find().populate('group').sort({ groupName: 1, name: 1 }).lean(),
      getAllVouchers({ date: { $lte: dateLimit }, status: 'Posted' }, { date: 1 }, { populate: false })
    ]);

    // Aggregate Debit & Credit per ledger in O(vouchers * entries)
    const txMap = new Map();
    for (const v of vouchers) {
      for (const e of v.entries || []) {
        const id = getLedgerId(e.ledger);
        if (!id) continue;
        let agg = txMap.get(id);
        if (!agg) {
          agg = { dr: 0, cr: 0 };
          txMap.set(id, agg);
        }
        if (e.entryType === 'Debit') agg.dr += e.amount;
        else agg.cr += e.amount;
      }
    }

    let grandTotalDebit = 0;
    let grandTotalCredit = 0;
    const ledgerRows = [];

    for (const l of ledgers) {
      const tx = txMap.get(l._id.toString()) || { dr: 0, cr: 0 };
      const opening = l.openingBalanceType === 'Debit' ? l.openingBalance : -l.openingBalance;
      const net = opening + tx.dr - tx.cr;

      const closingAmt = Math.round(Math.abs(net) * 100) / 100;
      const closingType = net >= 0 ? 'Debit' : 'Credit';

      const debitCol = closingType === 'Debit' ? closingAmt : 0;
      const creditCol = closingType === 'Credit' ? closingAmt : 0;

      grandTotalDebit += debitCol;
      grandTotalCredit += creditCol;

      ledgerRows.push({
        ledgerId: l._id,
        ledgerName: l.name,
        groupName: l.groupName,
        nature: l.group?.nature || 'Assets',
        openingBalance: l.openingBalance,
        openingType: l.openingBalanceType,
        transactionsDebit: Math.round(tx.dr * 100) / 100,
        transactionsCredit: Math.round(tx.cr * 100) / 100,
        closingDebit: debitCol,
        closingCredit: creditCol
      });
    }

    return {
      asOfDate: dateLimit,
      grandTotalDebit: Math.round(grandTotalDebit * 100) / 100,
      grandTotalCredit: Math.round(grandTotalCredit * 100) / 100,
      difference: Math.round(Math.abs(grandTotalDebit - grandTotalCredit) * 100) / 100,
      records: ledgerRows
    };
  }

  /**
   * Profit & Loss Statement
   */
  static async getProfitLoss(startDate, endDate) {
    const { start, end } = this.parseDateRange(startDate, endDate);
    const [vouchers, ledgers] = await Promise.all([
      getAllVouchers({ date: { $gte: start, $lte: end }, status: 'Posted' }, { date: 1 }, { populate: false }),
      Ledger.find().populate('group').lean()
    ]);

    let totalSales = 0;
    let totalPurchases = 0;
    let directIncome = 0;
    let directExpense = 0;
    let indirectIncome = 0;
    let indirectExpense = 0;

    const salesDetails = [];
    const purchaseDetails = [];
    const directIncomeDetails = [];
    const directExpenseDetails = [];
    const indirectIncomeDetails = [];
    const indirectExpenseDetails = [];

    // Helper map
    const ledgerMap = {};
    ledgers.forEach(l => {
      ledgerMap[l._id.toString()] = {
        name: l.name,
        groupName: l.groupName,
        nature: l.group?.nature,
        netDebit: 0,
        netCredit: 0
      };
    });

    for (const v of vouchers) {
      for (const e of v.entries) {
        const id = getLedgerId(e.ledger);
        if (ledgerMap[id]) {
          if (e.entryType === 'Debit') {
            ledgerMap[id].netDebit += e.amount;
          } else {
            ledgerMap[id].netCredit += e.amount;
          }
        }
      }
    }

    for (const id in ledgerMap) {
      const item = ledgerMap[id];
      const g = (item.groupName || '').toLowerCase();
      const n = (item.nature || '').toLowerCase();

      // Income natural credit balance
      const netIncome = Math.round((item.netCredit - item.netDebit) * 100) / 100;
      // Expense natural debit balance
      const netExpense = Math.round((item.netDebit - item.netCredit) * 100) / 100;

      if (g.includes('sales account') || g.includes('sales')) {
        totalSales += netIncome;
        salesDetails.push({ name: item.name, amount: netIncome });
      } else if (g.includes('purchase account') || g.includes('purchase')) {
        totalPurchases += netExpense;
        purchaseDetails.push({ name: item.name, amount: netExpense });
      } else if (g.includes('direct income') || (n === 'income' && g.includes('direct'))) {
        directIncome += netIncome;
        directIncomeDetails.push({ name: item.name, amount: netIncome });
      } else if (g.includes('direct expense') || (n === 'expenses' && g.includes('direct'))) {
        directExpense += netExpense;
        directExpenseDetails.push({ name: item.name, amount: netExpense });
      } else if (g.includes('indirect income') || n === 'income') {
        indirectIncome += netIncome;
        indirectIncomeDetails.push({ name: item.name, amount: netIncome });
      } else if (g.includes('indirect expense') || n === 'expenses') {
        indirectExpense += netExpense;
        indirectExpenseDetails.push({ name: item.name, amount: netExpense });
      }
    }

    // Trading Account: Gross Profit = (Sales + Direct Incomes) - (Purchases + Direct Expenses)
    const totalTradingIncome = totalSales + directIncome;
    const totalTradingExpense = totalPurchases + directExpense;
    const grossProfit = Math.round((totalTradingIncome - totalTradingExpense) * 100) / 100;

    // Profit & Loss Account: Net Profit = Gross Profit + Indirect Income - Indirect Expense
    const totalPLIncome = grossProfit + indirectIncome;
    const netProfit = Math.round((totalPLIncome - indirectExpense) * 100) / 100;

    return {
      startDate: start,
      endDate: end,
      sales: { total: Math.round(totalSales * 100) / 100, items: salesDetails },
      purchases: { total: Math.round(totalPurchases * 100) / 100, items: purchaseDetails },
      directIncome: { total: Math.round(directIncome * 100) / 100, items: directIncomeDetails },
      directExpense: { total: Math.round(directExpense * 100) / 100, items: directExpenseDetails },
      grossProfit,
      indirectIncome: { total: Math.round(indirectIncome * 100) / 100, items: indirectIncomeDetails },
      indirectExpense: { total: Math.round(indirectExpense * 100) / 100, items: indirectExpenseDetails },
      netProfit
    };
  }

  /**
   * Balance Sheet
   */
  static async getBalanceSheet(asOfDate, startDate = null, endDate = null) {
    const endInput = endDate || asOfDate;
    const startInput = startDate || null;
    const { start, end } = this.parseDateRange(startInput, endInput);

    const pl = await this.getProfitLoss(startInput ? start : null, end);
    const netProfit = pl.netProfit;

    const dateLimit = end ? new Date(end) : (asOfDate ? new Date(asOfDate) : new Date());
    dateLimit.setHours(23, 59, 59, 999);

    const [ledgers, vouchers] = await Promise.all([
      Ledger.find().populate('group').lean(),
      getAllVouchers({ date: { $lte: dateLimit }, status: 'Posted' }, { date: 1 }, { populate: false })
    ]);

    const txNetMap = new Map();
    for (const v of vouchers) {
      for (const e of v.entries || []) {
        const id = getLedgerId(e.ledger);
        if (!id) continue;
        const delta = e.entryType === 'Debit' ? e.amount : -e.amount;
        txNetMap.set(id, (txNetMap.get(id) || 0) + delta);
      }
    }

    const liabilities = [];
    const assets = [];
    let totalLiabilities = 0;
    let totalAssets = 0;

    for (const l of ledgers) {
      const opening = l.openingBalanceType === 'Debit' ? l.openingBalance : -l.openingBalance;
      const net = opening + (txNetMap.get(l._id.toString()) || 0);

      const nature = l.group?.nature;
      const amt = Math.round(Math.abs(net) * 100) / 100;

      if (nature === 'Liabilities') {
        // Natural Credit
        const val = net <= 0 ? amt : -amt;
        totalLiabilities += val;
        liabilities.push({ name: l.name, group: l.groupName, amount: val });
      } else if (nature === 'Assets') {
        // Natural Debit
        const val = net >= 0 ? amt : -amt;
        totalAssets += val;
        assets.push({ name: l.name, group: l.groupName, amount: val });
      }
    }

    // Include Net Profit in Capital/Liabilities
    totalLiabilities += netProfit;

    return {
      asOfDate: dateLimit,
      startDate: start,
      endDate: end,
      netProfit,
      liabilities: {
        total: Math.round(totalLiabilities * 100) / 100,
        items: liabilities
      },
      assets: {
        total: Math.round(totalAssets * 100) / 100,
        items: assets
      },
      difference: Math.round(Math.abs(totalAssets - totalLiabilities) * 100) / 100
    };
  }

  /**
   * Cash Book & Bank Book
   */
  static async getCashOrBankBook(bookType, startDate, endDate) {
    const { start, end } = this.parseDateRange(startDate, endDate);
    const ledgerQuery = bookType === 'Cash'
      ? { $or: [{ groupName: 'Cash-in-Hand' }, { ledgerType: 'Cash' }] }
      : { $or: [{ groupName: 'Bank Accounts' }, { groupName: 'Bank OD A/c' }, { ledgerType: 'Bank' }] };
    const ledgers = await Ledger.find(ledgerQuery).lean();
    const ledgerIds = ledgers.map(l => l._id.toString());
    const ledgerObjectIds = ledgers.map(l => l._id);
    const matchLedgers = [...ledgerObjectIds, ...ledgerIds];

    if (ledgerIds.length === 0) {
      return {
        bookType,
        startDate: start,
        endDate: end,
        openingBalance: 0,
        totalReceipts: 0,
        totalPayments: 0,
        closingBalance: 0,
        records: []
      };
    }

    let runningBalance = 0;
    ledgers.forEach(l => {
      runningBalance += l.openingBalanceType === 'Debit' ? l.openingBalance : -l.openingBalance;
    });

    // Fetch prior and period vouchers in parallel without heavy populate
    const [priorVouchers, periodVouchers] = await Promise.all([
      getAllVouchers({
        $or: [
          { 'entries.ledger': { $in: matchLedgers } },
          { bankCashLedger: { $in: matchLedgers } }
        ],
        date: { $lt: start },
        status: 'Posted'
      }, { date: 1 }, { populate: false }),
      getAllVouchers({
        $or: [
          { 'entries.ledger': { $in: matchLedgers } },
          { bankCashLedger: { $in: matchLedgers } }
        ],
        date: { $gte: start, $lte: end },
        status: 'Posted'
      }, { date: 1, voucherNumber: 1 }, { populate: false })
    ]);

    for (const v of priorVouchers) {
      for (const e of v.entries) {
        if (ledgerIds.includes(getLedgerId(e.ledger))) {
          runningBalance += e.entryType === 'Debit' ? e.amount : -e.amount;
        }
      }
    }

    const openingBalance = Math.round(runningBalance * 100) / 100;

    let totalReceipts = 0; // Dr
    let totalPayments = 0; // Cr
    const records = [];

    for (const v of periodVouchers) {
      for (const e of v.entries) {
        if (ledgerIds.includes(getLedgerId(e.ledger))) {
          if (e.entryType === 'Debit') {
            totalReceipts += e.amount;
            runningBalance += e.amount;
          } else {
            totalPayments += e.amount;
            runningBalance -= e.amount;
          }

          records.push({
            date: v.date,
            voucherId: v._id,
            voucherType: v.voucherType,
            voucherNumber: v.voucherNumber,
            accountName: e.ledgerName,
            oppositeParty: v.partyName || v.narration || 'General Entry',
            receipts: e.entryType === 'Debit' ? e.amount : 0,
            payments: e.entryType === 'Credit' ? e.amount : 0,
            runningBalance: Math.round(Math.abs(runningBalance) * 100) / 100,
            balanceType: runningBalance >= 0 ? 'Debit' : 'Credit',
            narration: v.narration
          });
        }
      }
    }

    return {
      bookType,
      startDate: start,
      endDate: end,
      openingBalance,
      openingBalanceType: openingBalance >= 0 ? 'Debit' : 'Credit',
      totalReceipts: Math.round(totalReceipts * 100) / 100,
      totalPayments: Math.round(totalPayments * 100) / 100,
      closingBalance: Math.round(Math.abs(runningBalance) * 100) / 100,
      closingBalanceType: runningBalance >= 0 ? 'Debit' : 'Credit',
      records
    };
  }

  /**
   * Dashboard Summary API (DB aggregations + top 10 per collection for fast live loading)
   */
  static async getDashboardSummary() {
    const [
      purchaseAgg,
      salesAgg,
      paymentAgg,
      receiptAgg,
      summaryLedgers,
      allRecent
    ] = await Promise.all([
      PurchaseVoucher.aggregate([
        { $match: { status: 'Posted' } },
        { $group: { _id: null, total: { $sum: '$totalCredit' } } }
      ]),
      SalesVoucher.aggregate([
        { $match: { status: 'Posted' } },
        { $group: { _id: null, total: { $sum: '$totalDebit' } } }
      ]),
      PaymentVoucher.aggregate([
        { $match: { status: 'Posted' } },
        { $group: { _id: null, total: { $sum: '$totalDebit' } } }
      ]),
      ReceiptVoucher.aggregate([
        { $match: { status: 'Posted' } },
        { $group: { _id: null, total: { $sum: '$totalCredit' } } }
      ]),
      Ledger.find({
        $or: [
          { groupName: { $in: ['Sundry Debtors', 'Sundry Creditors', 'Cash-in-Hand', 'Bank Accounts', 'Bank OD A/c'] } },
          { ledgerType: { $in: ['Customer', 'Supplier', 'Cash', 'Bank'] } }
        ]
      }).select('groupName ledgerType currentBalance balanceType').lean(),
      getAllVouchers({ status: 'Posted' }, { date: -1, createdAt: -1, _id: -1 }, { limitPerModel: 10, populate: false })
    ]);

    const totalPurchase = purchaseAgg[0]?.total || 0;
    const totalSales = salesAgg[0]?.total || 0;
    const totalPayment = paymentAgg[0]?.total || 0;
    const totalReceipt = receiptAgg[0]?.total || 0;

    let customerOutstanding = 0;
    let supplierOutstanding = 0;
    let cashBalance = 0;
    let bankBalance = 0;

    for (const l of summaryLedgers) {
      const bal = Number(l.currentBalance) || 0;
      const isDr = l.balanceType === 'Debit';
      const isCr = l.balanceType === 'Credit';

      if (l.groupName === 'Sundry Debtors' || l.ledgerType === 'Customer') {
        if (isDr) customerOutstanding += bal;
      } else if (l.groupName === 'Sundry Creditors' || l.ledgerType === 'Supplier') {
        if (isCr) supplierOutstanding += bal;
      } else if (l.groupName === 'Cash-in-Hand' || l.ledgerType === 'Cash') {
        cashBalance += isDr ? bal : -bal;
      } else if (l.groupName === 'Bank Accounts' || l.groupName === 'Bank OD A/c' || l.ledgerType === 'Bank') {
        bankBalance += isDr ? bal : -bal;
      }
    }

    const recentTransactions = allRecent.slice(0, 10);

    return {
      totalSales: Math.round(totalSales * 100) / 100,
      totalPurchase: Math.round(totalPurchase * 100) / 100,
      totalPayment: Math.round(totalPayment * 100) / 100,
      totalReceipt: Math.round(totalReceipt * 100) / 100,
      customerOutstanding: Math.round(customerOutstanding * 100) / 100,
      supplierOutstanding: Math.round(supplierOutstanding * 100) / 100,
      cashBalance: Math.round(cashBalance * 100) / 100,
      bankBalance: Math.round(bankBalance * 100) / 100,
      recentTransactions
    };
  }

  /**
   * Ledger-wise All Entries Report (Single Ledger or All Ledgers grouped)
   */
  static async getLedgerWiseReport(startDate, endDate, { ledgerId = '', groupName = '', includeZero = false } = {}) {
    const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
    const { start, end } = this.parseDateRange(startDate, endDate);

    const hasSpecificLedger = Boolean(ledgerId && ledgerId !== 'all');
    const ledgerQuery = {};
    if (hasSpecificLedger) {
      ledgerQuery._id = ledgerId;
    } else if (groupName && groupName !== 'All') {
      ledgerQuery.groupName = groupName;
    }

    const priorQuery = { date: { $lt: start }, status: 'Posted' };
    const periodQuery = { date: { $gte: start, $lte: end }, status: 'Posted' };

    if (hasSpecificLedger) {
      priorQuery['entries.ledger'] = ledgerId;
      periodQuery.$or = [
        { 'entries.ledger': ledgerId },
        { partyLedger: ledgerId },
        { bankCashLedger: ledgerId }
      ];
    }

    const [targetLedgers, priorVouchers, periodVouchers] = await Promise.all([
      Ledger.find(ledgerQuery).sort({ groupName: 1, name: 1 }).lean(),
      getAllVouchers(priorQuery, { date: 1 }, { populate: false }),
      getAllVouchers(periodQuery, { date: 1, voucherNumber: 1 }, { populate: false })
    ]);

    const ledgerIdSet = new Set(targetLedgers.map((l) => l._id.toString()));
    const priorNetMap = new Map();
    const periodEntriesMap = new Map();

    for (const v of priorVouchers) {
      for (const e of v.entries || []) {
        const lid = getLedgerId(e.ledger);
        if (!lid || !ledgerIdSet.has(lid)) continue;
        const delta = e.entryType === 'Debit' ? (Number(e.amount) || 0) : -(Number(e.amount) || 0);
        priorNetMap.set(lid, (priorNetMap.get(lid) || 0) + delta);
      }
    }

    for (const v of periodVouchers) {
      const vEntries = v.entries || [];
      for (const e of vEntries) {
        const lid = getLedgerId(e.ledger);
        if (!lid || !ledgerIdSet.has(lid)) continue;

        let list = periodEntriesMap.get(lid);
        if (!list) {
          list = [];
          periodEntriesMap.set(lid, list);
        }

        const otherLedgers = vEntries
          .filter((other) => getLedgerId(other.ledger) !== lid && other.ledgerName)
          .map((other) => other.ledgerName);
        const oppositeSummary = otherLedgers.length > 0
          ? `${e.entryType === 'Debit' ? 'To' : 'By'} ${otherLedgers.join(', ')}`
          : '';

        list.push({
          date: v.date,
          voucherId: v._id,
          voucherType: v.voucherType,
          voucherNumber: v.voucherNumber,
          particulars: e.particulars || oppositeSummary || v.partyName || v.narration || (e.entryType === 'Debit' ? 'To Account' : 'By Account'),
          narration: v.narration || '',
          entryType: e.entryType,
          amount: Number(e.amount) || 0
        });
      }
    }

    const ledgerSections = [];
    let grandTotalDebit = 0;
    let grandTotalCredit = 0;
    let totalEntries = 0;

    for (const l of targetLedgers) {
      const lid = l._id.toString();
      const masterOp = Number(l.openingBalance) || 0;
      const masterOpSigned = l.openingBalanceType === 'Credit' ? -masterOp : masterOp;
      let runningBalance = masterOpSigned + (priorNetMap.get(lid) || 0);

      const openingBalance = round2(Math.abs(runningBalance));
      const openingBalanceType = runningBalance >= 0 ? 'Debit' : 'Credit';

      const rawEntries = periodEntriesMap.get(lid) || [];
      let totalDebit = 0;
      let totalCredit = 0;
      const records = [];

      for (const item of rawEntries) {
        const isDr = item.entryType === 'Debit';
        const debit = isDr ? round2(item.amount) : 0;
        const credit = !isDr ? round2(item.amount) : 0;
        totalDebit += debit;
        totalCredit += credit;
        runningBalance += isDr ? item.amount : -item.amount;

        records.push({
          date: item.date,
          voucherId: item.voucherId,
          voucherType: item.voucherType,
          voucherNumber: item.voucherNumber,
          particulars: item.particulars,
          narration: item.narration,
          debit,
          credit,
          balance: round2(Math.abs(runningBalance)),
          balanceType: runningBalance >= 0 ? 'Debit' : 'Credit'
        });
      }

      const closingBalance = round2(Math.abs(runningBalance));
      const closingBalanceType = runningBalance >= 0 ? 'Debit' : 'Credit';

      const hasActivity = records.length > 0 || openingBalance > 0 || closingBalance > 0;
      if (!hasSpecificLedger && !includeZero && !hasActivity) {
        continue;
      }

      const ledgerTotalDebit = round2(totalDebit);
      const ledgerTotalCredit = round2(totalCredit);
      grandTotalDebit += ledgerTotalDebit;
      grandTotalCredit += ledgerTotalCredit;
      totalEntries += records.length;

      ledgerSections.push({
        ledger: {
          _id: l._id,
          name: l.name,
          groupName: l.groupName,
          ledgerType: l.ledgerType,
          gstin: l.gstin || '',
          mobileNumber: l.mobileNumber || '',
          address: l.address || ''
        },
        openingBalance,
        openingBalanceType,
        totalDebit: ledgerTotalDebit,
        totalCredit: ledgerTotalCredit,
        closingBalance,
        closingBalanceType,
        records
      });
    }

    return {
      startDate: start,
      endDate: end,
      ledgerCount: ledgerSections.length,
      totalEntries,
      grandTotalDebit: round2(grandTotalDebit),
      grandTotalCredit: round2(grandTotalCredit),
      ledgers: ledgerSections
    };
  }
}
