import mongoose from 'mongoose';

const ledgerSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, unique: true },
  group: { type: mongoose.Schema.Types.ObjectId, ref: 'AccountGroup' },
  groupName: { type: String, required: true },
  ledgerType: {
    type: String,
    enum: ['Customer', 'Supplier', 'Cash', 'Bank', 'Expense', 'Income', 'Duties & Taxes', 'Capital', 'Other'],
    default: 'Other'
  },
  openingBalance: { type: Number, default: 0 },
  openingBalanceType: { type: String, enum: ['Debit', 'Credit'], default: 'Debit' },
  openingBalanceDate: { type: Date, default: Date.now },
  currentBalance: { type: Number, default: 0 },
  balanceType: { type: String, enum: ['Debit', 'Credit'], default: 'Debit' },

  // Party / Details
  address: { type: String, default: '' },
  mobileNumber: { type: String, default: '' },
  email: { type: String, default: '' },
  gstin: { type: String, default: '' },
  panNumber: { type: String, default: '' },
  state: { type: String, default: 'Maharashtra' },
  stateCode: { type: String, default: '27' },
  creditPeriod: { type: Number, default: 30 },
  creditLimit: { type: Number, default: 0 },
  bankAccountNumber: { type: String, default: '' },
  ifscCode: { type: String, default: '' },
  bankName: { type: String, default: '' },
  isSystem: { type: Boolean, default: false }
}, { timestamps: true });

ledgerSchema.index({ groupName: 1, name: 1 });
ledgerSchema.index({ ledgerType: 1, name: 1 });

export const Ledger = mongoose.model('Ledger', ledgerSchema);
