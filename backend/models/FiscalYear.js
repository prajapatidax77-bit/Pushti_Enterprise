import mongoose from 'mongoose';

const fiscalYearSchema = new mongoose.Schema({
  year: { type: String, required: true, unique: true },
  startDate: { type: Date, required: true },
  endDate: { type: Date, required: true },
  status: { type: String, default: 'Current' }, // 'Current', 'Previous', 'Upcoming'
  isActive: { type: Boolean, default: false }
}, { timestamps: true });

export const FiscalYear = mongoose.model('FiscalYear', fiscalYearSchema);