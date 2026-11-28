import mongoose from 'mongoose';

const accountGroupSchema = new mongoose.Schema({
  name: { type: String, required: true, unique: true, trim: true },
  parentGroup: { type: String, default: null },
  nature: { 
    type: String, 
    required: true, 
    enum: ['Assets', 'Liabilities', 'Income', 'Expenses'] 
  },
  isPrimary: { type: Boolean, default: false },
  affectGrossProfit: { type: Boolean, default: false }
}, { timestamps: true });

export const AccountGroup = mongoose.model('AccountGroup', accountGroupSchema);
