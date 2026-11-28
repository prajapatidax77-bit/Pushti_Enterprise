import mongoose from 'mongoose';

const companySchema = new mongoose.Schema({
  companyName: { type: String, required: true, default: 'Tally Prime Solutions Pvt. Ltd.' },
  legalName: { type: String, default: '' },
  address: { type: String, default: '101, Tally Tower, Financial District' },
  city: { type: String, default: 'Mumbai' },
  state: { type: String, default: 'Maharashtra' },
  stateCode: { type: String, default: '27' },
  country: { type: String, default: 'India' },
  pincode: { type: String, default: '400001' },
  mobileNumber: { type: String, default: '+91 98765 43210' },
  alternatePhone: { type: String, default: '' },
  email: { type: String, default: 'accounts@tallysolutions.com' },
  website: { type: String, default: '' },
  gstin: { type: String, default: '27AABCT3518Q1ZV' },
  panNumber: { type: String, default: 'AABCT3518Q' },
  taxScheme: { type: String, default: 'Regular' }, // Regular, Composition, Unregistered
  financialYear: { type: String, default: '2026-2027' },
  booksBeginningFrom: { type: Date, default: () => new Date('2026-04-01') },
  currencySymbol: { type: String, default: '₹' },
  currencyFormalName: { type: String, default: 'INR' },
  bankName: { type: String, default: '' },
  bankAccountNumber: { type: String, default: '' },
  bankHolderName: { type: String, default: '' },
  bankIfsc: { type: String, default: '' },
  bankBranch: { type: String, default: '' },
  upiId: { type: String, default: '' },
  termsAndConditions: { 
    type: String, 
    default: '1. Goods once sold will not be taken back.\n2. Interest @ 18% p.a. will be charged if payment is not made within due date.\n3. Subject to local jurisdiction only.' 
  }
}, { timestamps: true });

export const Company = mongoose.model('Company', companySchema);
