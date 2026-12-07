import mongoose from 'mongoose';

const salesEntrySchema = new mongoose.Schema({
  ledger: { type: mongoose.Schema.Types.ObjectId, ref: 'Ledger', required: true },
  ledgerName: { type: String, required: true },
  entryType: { type: String, enum: ['Debit', 'Credit'], default: 'Credit' },
  amount: { type: Number, required: true, min: 0.01 },
  particulars: { type: String, default: 'Sales Revenue' },
  currentBalanceSnapshot: { type: Number, default: 0 },
  balanceTypeSnapshot: { type: String, default: 'Debit' }
});

const salesVoucherSchema = new mongoose.Schema({
  voucherType: { type: String, default: 'Sales' },
  voucherNumber: { type: String, required: true, unique: true },
  date: { type: Date, required: true, default: Date.now },

  // Specific to Sales
  partyLedger: { type: mongoose.Schema.Types.ObjectId, ref: 'Ledger', required: true },
  partyName: { type: String, required: true },
  partyType: { type: String, default: 'Customer' },

  // Bill Reference Tracking
  referenceType: {
    type: String,
    enum: ['New Ref', 'Against Ref', 'Advance', 'On Account', 'None'],
    default: 'New Ref'
  },
  referenceNo: { type: String, default: '' },
  dueDate: { type: Date, default: null },

  // Accounting Entries (Debit: Customer, Credit: Sales/Revenue)
  entries: [salesEntrySchema],
  totalDebit: { type: Number, required: true },
  totalCredit: { type: Number, required: true },

  narration: { type: String, default: '' },
  status: { type: String, enum: ['Posted', 'Cancelled'], default: 'Posted' },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
}, {
  timestamps: true,
  collection: 'sales_vouchers'
});

salesVoucherSchema.index({ date: 1 });
salesVoucherSchema.index({ partyLedger: 1 });
salesVoucherSchema.index({ status: 1, date: -1, createdAt: -1 });
salesVoucherSchema.index({ status: 1, partyLedger: 1, date: 1 });
salesVoucherSchema.index({ status: 1, 'entries.ledger': 1, date: 1 });

export const SalesVoucher = mongoose.models.SalesVoucher || mongoose.model('SalesVoucher', salesVoucherSchema);
