import { Ledger } from '../models/Ledger.js';
import { Customer } from '../models/Customer.js';
import { Supplier } from '../models/Supplier.js';
import { BillReference } from '../models/BillReference.js';
import { AccountGroup } from '../models/AccountGroup.js';
import { PaymentVoucher } from '../models/PaymentVoucher.js';
import { ReceiptVoucher } from '../models/ReceiptVoucher.js';

export class AccountingEngine {
  /**
   * Validates that Sum(Debit) == Sum(Credit) and entries are valid
   */
  static validateEntries(entries) {
    if (!entries || !Array.isArray(entries) || entries.length < 2) {
      throw new Error('A voucher must contain at least two entries (one Debit and one Credit)');
    }

    let totalDebit = 0;
    let totalCredit = 0;

    for (const entry of entries) {
      if (!entry.ledger) {
        throw new Error('Every entry must specify a valid Ledger');
      }
      const amount = Number(entry.amount);
      if (isNaN(amount) || amount <= 0) {
        throw new Error('Entry amount must be greater than zero');
      }

      if (entry.entryType === 'Debit') {
        totalDebit += amount;
      } else if (entry.entryType === 'Credit') {
        totalCredit += amount;
      } else {
        throw new Error(`Invalid entry type: ${entry.entryType}`);
      }
    }

    // Rounding check to 2 decimal places
    totalDebit = Math.round(totalDebit * 100) / 100;
    totalCredit = Math.round(totalCredit * 100) / 100;

    if (Math.abs(totalDebit - totalCredit) > 0.01) {
      throw new Error(`Double-entry balance mismatch! Total Debit (₹${totalDebit.toFixed(2)}) must equal Total Credit (₹${totalCredit.toFixed(2)})`);
    }

    return { totalDebit, totalCredit };
  }

  /**
   * Recompute current balance for a ledger from opening balance and all posted entries
   */
  static async updateLedgerBalance(ledgerId, entryType, amount, isReversal = false) {
    const ledger = await Ledger.findById(ledgerId);
    if (!ledger) {
      throw new Error(`Ledger with ID ${ledgerId} not found`);
    }

    // Convert balance to signed integer (Debit is positive, Credit is negative)
    let signedBalance = ledger.balanceType === 'Debit' ? ledger.currentBalance : -ledger.currentBalance;

    let delta = entryType === 'Debit' ? amount : -amount;
    if (isReversal) {
      delta = -delta;
    }

    signedBalance += delta;

    if (signedBalance >= 0) {
      ledger.currentBalance = Math.round(signedBalance * 100) / 100;
      ledger.balanceType = 'Debit';
    } else {
      ledger.currentBalance = Math.round(Math.abs(signedBalance) * 100) / 100;
      ledger.balanceType = 'Credit';
    }

    await ledger.save();

    // Sync with Customer or Supplier if linked
    if (ledger.ledgerType === 'Customer') {
      await Customer.findOneAndUpdate(
        { ledgerId: ledger._id },
        {
          currentBalance: ledger.currentBalance,
          balanceType: ledger.balanceType
        }
      );
    } else if (ledger.ledgerType === 'Supplier') {
      await Supplier.findOneAndUpdate(
        { ledgerId: ledger._id },
        {
          currentBalance: ledger.currentBalance,
          balanceType: ledger.balanceType
        }
      );
    }

    return {
      currentBalance: ledger.currentBalance,
      balanceType: ledger.balanceType
    };
  }

  /**
   * Process and update Bill References for outstandings
   */
  static async processBillReference(voucher, session = null) {
    const { voucherType, voucherNumber, date, partyLedger, partyName, partyType, totalDebit, totalCredit, referenceType, referenceNo, againstBillId, dueDate } = voucher;
    const amount = voucherType === 'Purchase' ? totalCredit : totalDebit;

    // 1. When creating a Purchase or Sales: Create BillReference
    if (voucherType === 'Purchase' || voucherType === 'Sales') {
      const billNo = referenceNo || (voucherType === 'Purchase' ? voucher.supplierInvoiceNo : voucherNumber) || voucherNumber;

      let pType = voucherType === 'Sales' ? 'Customer' : 'Supplier';
      if (partyLedger) {
        const led = await Ledger.findById(partyLedger);
        if (led) {
          if (led.groupName === 'Sundry Debtors' || led.ledgerType === 'Customer') pType = 'Customer';
          if (led.groupName === 'Sundry Creditors' || led.ledgerType === 'Supplier') pType = 'Supplier';
        }
      }

      const bill = new BillReference({
        billNo: billNo || voucherNumber,
        voucherNumber: voucherNumber || '',
        billDate: date || new Date(),
        partyType: pType,
        partyLedgerId: partyLedger,
        partyName: partyName || (voucherType === 'Sales' ? 'Customer' : 'Supplier'),
        voucherId: voucher._id,
        voucherModelRef: voucherType === 'Sales' ? 'SalesVoucher' : 'PurchaseVoucher',
        voucherType: voucherType,
        totalAmount: amount,
        balanceAmount: amount,
        settledAmount: 0,
        dueDate: dueDate || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        status: 'Pending'
      });
      await bill.save();
    }

    // 2. When creating Payment or Receipt: Settle bills with cascading FIFO
    if (voucherType === 'Payment' || voucherType === 'Receipt') {
      if (partyLedger) {
        let remaining = voucherType === 'Payment' ? totalDebit : totalCredit;

          // Step A: If againstBillId is explicitly specified (Single Bill Settlement)
          if (referenceType === 'Against Ref' && againstBillId) {
            const bill = await BillReference.findById(againstBillId);
            if (bill) {
              const pendingOnBill = Math.max(0, bill.totalAmount - bill.settledAmount);
              const settle = Math.min(remaining, pendingOnBill);
              bill.settledAmount = Math.round((bill.settledAmount + settle) * 100) / 100;
              bill.balanceAmount = Math.max(0, Math.round((bill.totalAmount - bill.settledAmount) * 100) / 100);
              bill.status = bill.balanceAmount <= 0 ? 'Settled' : 'Partially Settled';
              await bill.save();
              remaining = Math.round((remaining - settle) * 100) / 100;
            }
          } else if (referenceType === 'Against Ref' && referenceNo) {
            const cleanRef = referenceNo.trim().toLowerCase();
            const bill = await BillReference.findOne({
              partyLedgerId: partyLedger,
              $or: [
                { billNo: { $regex: new RegExp(`^${cleanRef}$`, 'i') } },
                { voucherNumber: { $regex: new RegExp(`^${cleanRef}$`, 'i') } }
              ]
            });
            if (bill) {
              const pendingOnBill = Math.max(0, bill.totalAmount - bill.settledAmount);
              const settle = Math.min(remaining, pendingOnBill);
              bill.settledAmount = Math.round((bill.settledAmount + settle) * 100) / 100;
              bill.balanceAmount = Math.max(0, Math.round((bill.totalAmount - bill.settledAmount) * 100) / 100);
              bill.status = bill.balanceAmount <= 0 ? 'Settled' : 'Partially Settled';
              await bill.save();
              remaining = Math.round((remaining - settle) * 100) / 100;
            }
          }

          // Step B: Cascade any remaining payment amount across other pending bills for this party (FIFO)
          if (remaining > 0) {
            const pendingBills = await BillReference.find({
              partyLedgerId: partyLedger,
              status: { $in: ['Pending', 'Partially Settled'] }
            }).sort({ billDate: 1, createdAt: 1 });

            for (const bill of pendingBills) {
              if (remaining <= 0) break;
              const settle = Math.min(remaining, bill.balanceAmount);
              bill.settledAmount = Math.round((bill.settledAmount + settle) * 100) / 100;
              bill.balanceAmount = Math.max(0, Math.round((bill.totalAmount - bill.settledAmount) * 100) / 100);
              bill.status = bill.balanceAmount <= 0 ? 'Settled' : 'Partially Settled';
              await bill.save();
              remaining = Math.round((remaining - settle) * 100) / 100;
            }

            // If still excess and bills exist, apply remaining advance to the latest bill
            if (remaining > 0) {
              const allPartyBills = await BillReference.find({ partyLedgerId: partyLedger }).sort({ billDate: -1, createdAt: -1 });
              if (allPartyBills.length > 0) {
                const latestBill = allPartyBills[0];
                latestBill.settledAmount = Math.round((latestBill.settledAmount + remaining) * 100) / 100;
                latestBill.balanceAmount = 0;
                latestBill.status = 'Advance';
                await latestBill.save();
                remaining = 0;
              }
            }
          }

          // Step C: Auto-reconcile party bill references with ledger balance
          await this.reconcilePartyBills(partyLedger);
        }
      }
    }

  /**
   * Reconcile all bills for a party against their ledger balance & actual vouchers
   */
  static async reconcilePartyBills(partyLedgerId) {
    if (!partyLedgerId) return;
    const ledger = await Ledger.findById(partyLedgerId);
    if (!ledger) return;

    const isSupplier = ledger.groupName === 'Sundry Creditors' || ledger.ledgerType === 'Supplier';
    const isCustomer = ledger.groupName === 'Sundry Debtors' || ledger.ledgerType === 'Customer';
    if (!isSupplier && !isCustomer) return;

    const bills = await BillReference.find({ partyLedgerId }).sort({ billDate: 1, createdAt: 1 });
    if (bills.length === 0) return;

    const vouchers = isSupplier
      ? await PaymentVoucher.find({ partyLedger: partyLedgerId, status: 'Posted' }).sort({ date: 1, createdAt: 1 })
      : await ReceiptVoucher.find({ partyLedger: partyLedgerId, status: 'Posted' }).sort({ date: 1, createdAt: 1 });

    // Reset all bill settled amounts
    for (const b of bills) {
      b.settledAmount = 0;
      b.balanceAmount = b.totalAmount;
      b.status = 'Pending';
    }

    const unallocatedVoucherAmounts = [];

    // Pass 1: Direct bill assignments (only if explicit Against Ref)
    for (const v of vouchers) {
      const vAmount = isSupplier ? v.totalDebit : v.totalCredit;
      let matchedBill = null;

        if (v.referenceType === 'Against Ref' && v.againstBillId) {
          matchedBill = bills.find(b => b._id.toString() === v.againstBillId.toString());
        }
          if (!matchedBill && v.referenceType === 'Against Ref' && v.referenceNo) {
            const cleanRef = v.referenceNo.trim().toLowerCase();
            matchedBill = bills.find(b =>
              (b.billNo && b.billNo.toLowerCase() === cleanRef) ||
              (b.voucherNumber && b.voucherNumber.toLowerCase() === cleanRef)
            );
          }

          if (matchedBill) {
            const pendingOnMatched = Math.max(0, matchedBill.totalAmount - matchedBill.settledAmount);
            const alloc = Math.min(vAmount, pendingOnMatched);
            matchedBill.settledAmount = Math.round((matchedBill.settledAmount + alloc) * 100) / 100;
            const excess = Math.round((vAmount - alloc) * 100) / 100;
            if (excess > 0) {
              unallocatedVoucherAmounts.push(excess);
            }
          } else {
            unallocatedVoucherAmounts.push(vAmount);
          }
        }

        // Pass 2: Allocate unallocated payments FIFO across pending bills
        for (let unalloc of unallocatedVoucherAmounts) {
          for (const b of bills) {
            if (unalloc <= 0) break;
            const pendingOnBill = Math.max(0, b.totalAmount - b.settledAmount);
            if (pendingOnBill > 0) {
              const alloc = Math.min(unalloc, pendingOnBill);
              b.settledAmount = Math.round((b.settledAmount + alloc) * 100) / 100;
              unalloc = Math.round((unalloc - alloc) * 100) / 100;
            }
          }
          // If payment is still unallocated and there are bills, assign remaining excess to latest bill
          if (unalloc > 0 && bills.length > 0) {
            const lastBill = bills[bills.length - 1];
            lastBill.settledAmount = Math.round((lastBill.settledAmount + unalloc) * 100) / 100;
            unalloc = 0;
          }
        }

        // Pass 3: Update balanceAmount and status
        for (const b of bills) {
          if (b.settledAmount > b.totalAmount) {
            b.balanceAmount = 0;
            b.status = 'Advance';
          } else if (b.settledAmount === b.totalAmount) {
            b.balanceAmount = 0;
            b.status = 'Settled';
          } else if (b.settledAmount > 0) {
            b.balanceAmount = Math.max(0, Math.round((b.totalAmount - b.settledAmount) * 100) / 100);
            b.status = 'Partially Settled';
          } else {
            b.balanceAmount = b.totalAmount;
            b.status = 'Pending';
          }
          await b.save();
        }
      }

  /**
   * Reverse bill references on voucher cancellation
   */
  static async reverseBillReference(voucher) {
    if (voucher.voucherType === 'Purchase' || voucher.voucherType === 'Sales') {
      await BillReference.deleteMany({ voucherId: voucher._id });
    }
    if (voucher.partyLedger) {
      await this.reconcilePartyBills(voucher.partyLedger);
    }
  }
}
