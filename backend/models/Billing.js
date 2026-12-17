import mongoose from 'mongoose';

const billingSchema = new mongoose.Schema({
  customerName: { type: String, required: true, trim: true },
  customerAddress: { type: String, default: '', trim: true },
  customerContact: { type: String, default: '', trim: true },
  date: { type: Date, required: true, default: Date.now },
  driverName: { type: String, default: '', trim: true },
  vehicleNo: { type: String, default: '', trim: true },
  driverNo: { type: String, default: '', trim: true },
  itemName: { type: String, required: true, trim: true },
  qty: { type: Number, required: true, min: 0.001 },
  unit: { type: String, enum: ['KG', 'LTR'], default: 'KG' },
  rate: { type: Number, required: true, min: 0.01 },
  otherCharges: { type: Number, default: 0, min: 0 },
  remarks: { type: String, default: '', trim: true },
  effectiveQty: { type: Number, required: true },
  amount: { type: Number, required: true }
}, {
  timestamps: true,
  collection: 'billings'
});

billingSchema.index({ createdAt: -1 });
billingSchema.index({ date: -1, createdAt: -1 });

export const Billing = mongoose.models.Billing || mongoose.model('Billing', billingSchema);
