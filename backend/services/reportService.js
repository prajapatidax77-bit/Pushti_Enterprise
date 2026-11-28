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

    let vouchers = [];
    if (voucherType && voucherType !== 'All') {
      const Model = getModelByVoucherType(voucherType);
      vouchers = Model ? await Model.find(query).sort({ date: 1, voucherNumber: 1 }) : [];
    } else {
      vouchers = await getAllVouchers(query, { date: 1, voucherNumber: 1 });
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
    const vouchers = Model ? await Model.find(query).sort(sortOrder) : [];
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
    const ledger = await Ledger.findById(ledgerId);
    if (!ledger) throw new Error('Ledger not found');

    const { start, end } = this.parseDateRange(startDate, endDate);

    // Compute Opening balance up to startDate
    // 1. Initial master opening balance
    let runningBalance = ledger.openingBalanceType === 'Debit' ? ledger.openingBalance : -ledger.openingBalance;

    // 2. Transactions before startDate
    const priorVouchers = await getAllVouchers({
      'entries.ledger': ledgerId,
      date: { $lt: start },
      status: 'Posted'
    });

    for (const v of priorVouchers) {
      for (const entry of v.entries) {
        if (getLedgerId(entry.ledger) === ledgerId.toString()) {
          runningBalance += entry.entryType === 'Debit' ? entry.amount : -entry.amount;
        }
      }
    }

    const openingBalanceAmt = Math.abs(runningBalance);
    const openingBalanceType = runningBalance >= 0 ? 'Debit' : 'Credit';

    // 3. Transactions in date range
    const periodVouchers = await getAllVouchers({
      $or: [
        { 'entries.ledger': ledgerId },
        { partyLedger: ledgerId },
        { bankCashLedger: ledgerId }
      ],
      date: { $gte: start, $lte: end },
      status: 'Posted'
    }, { date: 1, voucherNumber: 1 });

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
    // 1. Reconcile party bills with actual payments first
    if (partyLedgerId) {
      await AccountingEngine.reconcilePartyBills(partyLedgerId);
    } else {
      const parties = await Ledger.find({
        $or: [
          { groupName: partyType === 'Customer' ? 'Sundry Debtors' : 'Sundry Creditors' },
          { ledgerType: partyType }
        ]
      });
      for (const p of parties) {
        await AccountingEngine.reconcilePartyBills(p._id);
      }
    }

    // 2. Fetch all bills for partyType (do NOT filter out Settled/Paid bills)
    const query = { partyType };
    if (partyLedgerId) {
      query.partyLedgerId = partyLedgerId;
    }

    const bills = await BillReference.find(query).sort({ billDate: -1, createdAt: -1 });
    const now = new Date();

    let totalInvoicedAmount = 0;
    let totalSettledAmount = 0;
    let totalPendingAmount = 0;
    let totalAdvanceAmount = 0;

    const billRecords = bills.map(b => {
      const isAdvance = b.settledAmount > b.totalAmount || b.status === 'Advance' || (b.advanceAmount > 0);
      const advAmt = isAdvance ? Math.round((Math.max(b.advanceAmount || 0, b.settledAmount - b.totalAmount)) * 100) / 100 : 0;

      totalInvoicedAmount += b.totalAmount;
      totalSettledAmount += b.settledAmount;
      totalPendingAmount += b.balanceAmount;
      totalAdvanceAmount += advAmt;

      const due = b.dueDate || b.billDate;
      const diffTime = now.getTime() - new Date(due).getTime();
      const overdueDays = Math.max(0, Math.floor(diffTime / (1000 * 60 * 60 * 24)));

      // Display Status: 'Advance', 'Paid', 'Partially Paid', 'Pending'
      let displayStatus = 'Pending';
      if (isAdvance) {
        displayStatus = 'Advance';
      } else if (b.balanceAmount <= 0) {
        displayStatus = 'Paid';
      } else if (b.settledAmount > 0) {
        displayStatus = 'Partially Paid';
      }

      return {
        _id: b._id,
        partyName: b.partyName,
        partyLedgerId: b.partyLedgerId,
        billNo: b.billNo,
        voucherNumber: b.voucherNumber || '',
        billDate: b.billDate,
        dueDate: b.dueDate,
        voucherType: b.voucherType,
        totalAmount: b.totalAmount,
        settledAmount: b.settledAmount,
        balanceAmount: b.balanceAmount,
        advanceAmount: advAmt,
        overdueDays,
        status: displayStatus,
        isAdvance: isAdvance
      };
    });

    // 3. Check for Standalone Advance Payments / Receipts (only for parties with NO existing bills)
    let totalAdvanceAmountCalc = totalAdvanceAmount;
    const advanceRecords = [];
    const targetPartiesQuery = partyLedgerId
      ? { _id: partyLedgerId }
      : {
        $or: [
          { groupName: partyType === 'Customer' ? 'Sundry Debtors' : 'Sundry Creditors' },
          { ledgerType: partyType }
        ]
      };

    const targetParties = await Ledger.find(targetPartiesQuery);
    for (const p of targetParties) {
      // If party already has bills, any excess advance is already attached to their bills
      const cleanPName = (p.name || '').trim().toLowerCase();
      const partyBills = billRecords.filter(r =>
        (r.partyLedgerId && r.partyLedgerId.toString() === p._id.toString()) ||
        (r.partyName && r.partyName.trim().toLowerCase() === cleanPName)
      );
      if (partyBills.length > 0) {
        continue;
      }

      // For party with NO bills at all:
      // For Supplier (Sundry Creditors): Debit balance means Advance Paid to supplier
      // For Customer (Sundry Debtors): Credit balance means Advance Received from customer
      let ledgerAdv = 0;
      if (partyType === 'Supplier' && p.balanceType === 'Debit' && p.currentBalance > 0) {
        ledgerAdv = p.currentBalance;
      } else if (partyType === 'Customer' && p.balanceType === 'Credit' && p.currentBalance > 0) {
        ledgerAdv = p.currentBalance;
      }

      if (ledgerAdv > 0) {
        totalAdvanceAmountCalc += ledgerAdv;
        totalSettledAmount += ledgerAdv;
        advanceRecords.push({
          _id: `adv-${p._id}`,
          partyName: p.name,
          partyLedgerId: p._id,
          billNo: partyType === 'Supplier' ? 'ADVANCE-PAYMENT' : 'ADVANCE-RECEIPT',
          billDate: new Date(),
          dueDate: null,
          voucherType: partyType === 'Supplier' ? 'Payment' : 'Receipt',
          totalAmount: 0,
          settledAmount: ledgerAdv,
          balanceAmount: 0,
          overdueDays: 0,
          status: 'Advance',
          advanceAmount: ledgerAdv,
          isAdvance: true
        });
      }
    }

    totalAdvanceAmount = totalAdvanceAmountCalc;

    const allRecords = [...billRecords, ...advanceRecords];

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

    const ledgers = await Ledger.find().populate('group').sort({ groupName: 1, name: 1 });
    const vouchers = await getAllVouchers({ date: { $lte: dateLimit }, status: 'Posted' });

    let grandTotalDebit = 0;
    let grandTotalCredit = 0;

    const ledgerRows = [];

    for (const l of ledgers) {
      let net = l.openingBalanceType === 'Debit' ? l.openingBalance : -l.openingBalance;
      let totalDr = 0;
      let totalCr = 0;

      for (const v of vouchers) {
        for (const e of v.entries) {
          if (getLedgerId(e.ledger) === l._id.toString()) {
            if (e.entryType === 'Debit') {
              totalDr += e.amount;
              net += e.amount;
            } else {
              totalCr += e.amount;
              net -= e.amount;
            }
          }
        }
      }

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
        transactionsDebit: Math.round(totalDr * 100) / 100,
        transactionsCredit: Math.round(totalCr * 100) / 100,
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
    const vouchers = await getAllVouchers({ date: { $gte: start, $lte: end }, status: 'Posted' });
    const ledgers = await Ledger.find().populate('group');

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

    const ledgers = await Ledger.find().populate('group');
    const vouchers = await getAllVouchers({ date: { $lte: dateLimit }, status: 'Posted' });

    const liabilities = [];
    const assets = [];
    let totalLiabilities = 0;
    let totalAssets = 0;

    for (const l of ledgers) {
      let net = l.openingBalanceType === 'Debit' ? l.openingBalance : -l.openingBalance;
      for (const v of vouchers) {
        for (const e of v.entries) {
          if (getLedgerId(e.ledger) === l._id.toString()) {
            net += e.entryType === 'Debit' ? e.amount : -e.amount;
          }
        }
      }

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
    const ledgers = await Ledger.find(ledgerQuery);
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

    // Transactions before startDate
    const priorVouchers = await getAllVouchers({
      $or: [
        { 'entries.ledger': { $in: matchLedgers } },
        { bankCashLedger: { $in: matchLedgers } }
      ],
      date: { $lt: start },
      status: 'Posted'
    });

    for (const v of priorVouchers) {
      for (const e of v.entries) {
        if (ledgerIds.includes(getLedgerId(e.ledger))) {
          runningBalance += e.entryType === 'Debit' ? e.amount : -e.amount;
        }
      }
    }

    const openingBalance = Math.round(runningBalance * 100) / 100;

    const periodVouchers = await getAllVouchers({
      $or: [
        { 'entries.ledger': { $in: matchLedgers } },
        { bankCashLedger: { $in: matchLedgers } }
      ],
      date: { $gte: start, $lte: end },
      status: 'Posted'
    }, { date: 1, voucherNumber: 1 });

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
   * Dashboard Summary API
   */
  static async getDashboardSummary() {
    const [purchases, sales, payments, receipts] = await Promise.all([
      PurchaseVoucher.find({ status: 'Posted' }),
      SalesVoucher.find({ status: 'Posted' }),
      PaymentVoucher.find({ status: 'Posted' }),
      ReceiptVoucher.find({ status: 'Posted' })
    ]);

    let totalSales = 0;
    let totalPurchase = 0;
    let totalPayment = 0;
    let totalReceipt = 0;

    sales.forEach(v => { totalSales += (v.totalDebit || 0); });
    purchases.forEach(v => { totalPurchase += (v.totalCredit || 0); });
    payments.forEach(v => { totalPayment += (v.totalDebit || 0); });
    receipts.forEach(v => { totalReceipt += (v.totalCredit || 0); });

    // Customer Outstanding: Sum of Debit balances of all Sundry Debtors
    const custLedgers = await Ledger.find({
      $or: [{ groupName: 'Sundry Debtors' }, { ledgerType: 'Customer' }]
    });
    const customerOutstanding = custLedgers.reduce((acc, l) => {
      return acc + (l.balanceType === 'Debit' ? l.currentBalance : 0);
    }, 0);

    // Supplier Outstanding: Sum of Credit balances of all Sundry Creditors
    const suppLedgers = await Ledger.find({
      $or: [{ groupName: 'Sundry Creditors' }, { ledgerType: 'Supplier' }]
    });
    const supplierOutstanding = suppLedgers.reduce((acc, l) => {
      return acc + (l.balanceType === 'Credit' ? l.currentBalance : 0);
    }, 0);

    // Cash and Bank Balances
    const cashLedgers = await Ledger.find({
      $or: [{ groupName: 'Cash-in-Hand' }, { ledgerType: 'Cash' }]
    });
    const bankLedgers = await Ledger.find({
      $or: [{ groupName: 'Bank Accounts' }, { groupName: 'Bank OD A/c' }, { ledgerType: 'Bank' }]
    });

    const cashBalance = cashLedgers.reduce((acc, l) => acc + (l.balanceType === 'Debit' ? l.currentBalance : -l.currentBalance), 0);
    const bankBalance = bankLedgers.reduce((acc, l) => acc + (l.balanceType === 'Debit' ? l.currentBalance : -l.currentBalance), 0);

    // Recent Transactions
    const allRecent = await getAllVouchers({ status: 'Posted' }, { date: -1, createdAt: -1 });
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
}
