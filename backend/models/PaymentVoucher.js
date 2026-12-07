import mongoose from 'mongoose';

const paymentEntrySchema = new mongoose.Schema({
  ledger: { type: mongoose.Schema.Types.ObjectId, ref: 'Ledger', required: true },
  ledgerName: { type: String, required: true },
  entryType: { type: String, enum: ['Debit', 'Credit'], required: true },
  amount: { type: Number, required: true, min: 0.01 },
  particulars: { type: String, default: '' },
  currentBalanceSnapshot: { type: Number, default: 0 },
  balanceTypeSnapshot: { type: String, default: 'Debit' }
});

const paymentVoucherSchema = new mongoose.Schema({
  voucherType: { type: String, default: 'Payment' },
  voucherNumber: { type: String, required: true, unique: true },
  date: { type: Date, required: true, default: Date.now },

  // Specific to Payment
  bankCashLedger: { type: mongoose.Schema.Types.ObjectId, ref: 'Ledger', required: true },
  bankCashLedgerName: { type: String, required: true },
  partyLedger: { type: mongoose.Schema.Types.ObjectId, ref: 'Ledger', required: true },
  partyName: { type: String, required: true },
  partyType: { type: String, default: 'Supplier' },

  // Bill Reference Tracking
  referenceType: {
    type: String,
    enum: ['New Ref', 'Against Ref', 'Advance', 'On Account', 'Party-wise', 'None'],
    default: 'Party-wise'
  },
  referenceNo: { type: String, default: '' },
  againstBillId: { type: mongoose.Schema.Types.ObjectId, ref: 'BillReference', default: null },

  // Accounting Entries (Debit: Party/Expense, Credit: Cash/Bank)
  entries: [paymentEntrySchema],
  totalDebit: { type: Number, required: true },
  totalCredit: { type: Number, required: true },

  narration: { type: String, default: '' },
  status: { type: String, enum: ['Posted', 'Cancelled'], default: 'Posted' },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
}, {
  timestamps: true,
  collection: 'payment_vouchers'
});

paymentVoucherSchema.index({ date: 1 });
paymentVoucherSchema.index({ partyLedger: 1 });
paymentVoucherSchema.index({ bankCashLedger: 1 });
paymentVoucherSchema.index({ status: 1, date: -1, createdAt: -1 });
paymentVoucherSchema.index({ status: 1, partyLedger: 1, date: 1 });
paymentVoucherSchema.index({ status: 1, 'entries.ledger': 1, date: 1 });

export const PaymentVoucher = mongoose.models.PaymentVoucher || mongoose.model('PaymentVoucher', paymentVoucherSchema);
