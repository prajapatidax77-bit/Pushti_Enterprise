import mongoose from 'mongoose';

const billReferenceSchema = new mongoose.Schema({
  billNo: { type: String, required: true },
  voucherNumber: { type: String, default: '' },
  billDate: { type: Date, required: true },
  partyType: { type: String, enum: ['Customer', 'Supplier'], required: true },
  partyLedgerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Ledger', required: true },
  partyName: { type: String, required: true },
  voucherId: { type: mongoose.Schema.Types.ObjectId, refPath: 'voucherModelRef', required: true },
  voucherModelRef: { type: String, default: 'PurchaseVoucher' },
  voucherType: { type: String, enum: ['Purchase', 'Sales'], required: true },
  totalAmount: { type: Number, required: true },
  settledAmount: { type: Number, default: 0 },
  balanceAmount: { type: Number, required: true },
  dueDate: { type: Date, default: null },
  status: {
    type: String,
    enum: ['Pending', 'Partially Settled', 'Settled', 'Advance'],
    default: 'Pending'
  }
}, { timestamps: true });

billReferenceSchema.index({ partyLedgerId: 1, status: 1 });
billReferenceSchema.index({ billNo: 1 });
billReferenceSchema.index({ voucherNumber: 1 });

export const BillReference = mongoose.model('BillReference', billReferenceSchema);
