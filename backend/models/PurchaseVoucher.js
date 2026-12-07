import mongoose from 'mongoose';

const purchaseEntrySchema = new mongoose.Schema({
  ledger: { type: mongoose.Schema.Types.ObjectId, ref: 'Ledger', required: true },
  ledgerName: { type: String, required: true },
  entryType: { type: String, enum: ['Debit', 'Credit'], default: 'Debit' },
  amount: { type: Number, required: true, min: 0.01 },
  particulars: { type: String, default: 'Goods Purchase' },
  currentBalanceSnapshot: { type: Number, default: 0 },
  balanceTypeSnapshot: { type: String, default: 'Debit' }
});

const purchaseVoucherSchema = new mongoose.Schema({
  voucherType: { type: String, default: 'Purchase' },
  voucherNumber: { type: String, required: true, unique: true },
  date: { type: Date, required: true, default: Date.now },

  // Specific to Purchase
  supplierInvoiceNo: { type: String, default: '' },
  supplierInvoiceDate: { type: Date, default: null },
  partyLedger: { type: mongoose.Schema.Types.ObjectId, ref: 'Ledger', required: true },
  partyName: { type: String, required: true },
  partyType: { type: String, default: 'Supplier' },

  // Bill Reference Tracking
  referenceType: {
    type: String,
    enum: ['New Ref', 'Against Ref', 'Advance', 'On Account', 'None'],
    default: 'New Ref'
  },
  referenceNo: { type: String, default: '' },
  dueDate: { type: Date, default: null },

  // Accounting Entries (Debit: Purchase/Expenses, Credit: Supplier)
  entries: [purchaseEntrySchema],
  totalDebit: { type: Number, required: true },
  totalCredit: { type: Number, required: true },

  narration: { type: String, default: '' },
  status: { type: String, enum: ['Posted', 'Cancelled'], default: 'Posted' },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
}, {
  timestamps: true,
  collection: 'purchase_vouchers'
});

purchaseVoucherSchema.index({ date: 1 });
purchaseVoucherSchema.index({ partyLedger: 1 });
purchaseVoucherSchema.index({ status: 1, date: -1, createdAt: -1 });
purchaseVoucherSchema.index({ status: 1, partyLedger: 1, date: 1 });
purchaseVoucherSchema.index({ status: 1, 'entries.ledger': 1, date: 1 });

export const PurchaseVoucher = mongoose.models.PurchaseVoucher || mongoose.model('PurchaseVoucher', purchaseVoucherSchema);
