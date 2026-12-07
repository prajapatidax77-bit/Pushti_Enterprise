import mongoose from 'mongoose';

const journalEntrySchema = new mongoose.Schema({
  ledger: { type: mongoose.Schema.Types.ObjectId, ref: 'Ledger', required: true },
  ledgerName: { type: String, required: true },
  entryType: { type: String, enum: ['Debit', 'Credit'], required: true },
  amount: { type: Number, required: true, min: 0.01 },
  particulars: { type: String, default: '' },
  currentBalanceSnapshot: { type: Number, default: 0 },
  balanceTypeSnapshot: { type: String, default: 'Debit' }
});

const journalVoucherSchema = new mongoose.Schema({
  voucherType: { type: String, default: 'Journal' },
  voucherNumber: { type: String, required: true, unique: true },
  date: { type: Date, required: true, default: Date.now },

  // Multiple Debit & Credit Entries
  entries: [journalEntrySchema],
  totalDebit: { type: Number, required: true },
  totalCredit: { type: Number, required: true },

  narration: { type: String, default: '' },
  status: { type: String, enum: ['Posted', 'Cancelled'], default: 'Posted' },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
}, {
  timestamps: true,
  collection: 'journal_vouchers'
});

journalVoucherSchema.index({ date: 1 });
journalVoucherSchema.index({ status: 1, date: -1, createdAt: -1 });
journalVoucherSchema.index({ status: 1, 'entries.ledger': 1, date: 1 });

export const JournalVoucher = mongoose.models.JournalVoucher || mongoose.model('JournalVoucher', journalVoucherSchema);
