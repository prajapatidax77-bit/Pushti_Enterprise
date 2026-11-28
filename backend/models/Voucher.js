import mongoose from 'mongoose';

const voucherEntrySchema = new mongoose.Schema({
  ledger: { type: mongoose.Schema.Types.ObjectId, ref: 'Ledger', required: true },
  ledgerName: { type: String, required: true },
  entryType: { type: String, enum: ['Debit', 'Credit'], required: true },
  amount: { type: Number, required: true, min: 0.01 },
  particulars: { type: String, default: '' },
  currentBalanceSnapshot: { type: Number, default: 0 },
  balanceTypeSnapshot: { type: String, default: 'Debit' }
});

const voucherSchema = new mongoose.Schema({
  voucherType: {
    type: String,
    enum: ['Purchase', 'Sales', 'Payment', 'Receipt', 'Journal'],
    required: true
  },
  voucherNumber: { type: String, required: true },
  date: { type: Date, required: true, default: Date.now },

  // Specific Party / Invoice references
  supplierInvoiceNo: { type: String, default: '' },
  supplierInvoiceDate: { type: Date, default: null },
  partyLedger: { type: mongoose.Schema.Types.ObjectId, ref: 'Ledger' },
  partyName: { type: String, default: '' },
  partyType: { type: String, enum: ['Customer', 'Supplier', 'Other', ''], default: '' },

  // Cash / Bank specific for Payment and Receipt
  bankCashLedger: { type: mongoose.Schema.Types.ObjectId, ref: 'Ledger' },
  bankCashLedgerName: { type: String, default: '' },

  // Reference Tracking (Bill by Bill)
  referenceType: {
    type: String,
    enum: ['New Ref', 'Against Ref', 'Advance', 'On Account', 'None'],
    default: 'None'
  },
  referenceNo: { type: String, default: '' },
  againstBillId: { type: mongoose.Schema.Types.ObjectId, ref: 'BillReference' },
  dueDate: { type: Date, default: null },

  // Ledger Entries
  entries: [voucherEntrySchema],
  totalDebit: { type: Number, required: true },
  totalCredit: { type: Number, required: true },

  narration: { type: String, default: '' },
  status: { type: String, enum: ['Posted', 'Cancelled'], default: 'Posted' },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true, discriminatorKey: 'voucherType' });

voucherSchema.index({ voucherType: 1, voucherNumber: 1 });
voucherSchema.index({ date: 1 });

export const Voucher = mongoose.model('Voucher', voucherSchema);
