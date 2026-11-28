import mongoose from 'mongoose';

const supplierSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  contactPerson: { type: String, default: '' },
  mobile: { type: String, default: '' },
  email: { type: String, default: '' },
  gstin: { type: String, default: '' },
  pan: { type: String, default: '' },
  billingAddress: { type: String, default: '' },
  city: { type: String, default: '' },
  state: { type: String, default: 'Maharashtra' },
  stateCode: { type: String, default: '27' },
  pincode: { type: String, default: '' },
  creditPeriod: { type: Number, default: 30 },
  creditLimit: { type: Number, default: 0 },
  openingBalance: { type: Number, default: 0 },
  openingBalanceType: { type: String, enum: ['Debit', 'Credit'], default: 'Credit' },
  currentBalance: { type: Number, default: 0 },
  balanceType: { type: String, enum: ['Debit', 'Credit'], default: 'Credit' },
  ledgerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Ledger' }
}, { timestamps: true });

export const Supplier = mongoose.model('Supplier', supplierSchema);
