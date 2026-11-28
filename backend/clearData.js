import mongoose from 'mongoose';
import { config } from './config/config.js';
import { User } from './models/User.js';
import { Company } from './models/Company.js';
import { AccountGroup } from './models/AccountGroup.js';
import { Ledger } from './models/Ledger.js';
import { Customer } from './models/Customer.js';
import { Supplier } from './models/Supplier.js';
import { Voucher } from './models/Voucher.js';
import { BillReference } from './models/BillReference.js';

const clearAllData = async () => {
  try {
    await mongoose.connect(config.mongoUri);
    console.log('[Clear] Connected to MongoDB:', config.mongoUri);

    // 1. Drop/remove all transactional & master data
    await Voucher.deleteMany({});
    await BillReference.deleteMany({});
    await Customer.deleteMany({});
    await Supplier.deleteMany({});
    
    // Also remove any legacy collections if present
    const db = mongoose.connection.db;
    const collections = await db.listCollections().toArray();
    const dropCandidates = ['voucherentries', 'stocktransactions', 'auditlogs', 'items', 'categories', 'units'];
    for (const c of dropCandidates) {
      if (collections.some(col => col.name === c)) {
        await db.collection(c).drop().catch(() => {});
        console.log(`[Clear] Dropped collection: ${c}`);
      }
    }

    // 2. Remove customer/supplier/other ledgers and keep only standard zero-balance chart of accounts
    await Ledger.deleteMany({});

    // 3. Reset company to clean state
    await Company.deleteMany({});
    await Company.create({
      companyName: 'My Company Pvt. Ltd.',
      address: 'Office Address',
      city: 'Mumbai',
      state: 'Maharashtra',
      stateCode: '27',
      country: 'India',
      pincode: '400001',
      mobileNumber: '+91 98765 43210',
      email: 'accounts@company.com',
      gstin: '27AAAAA0000A1Z5',
      panNumber: 'AAAAA0000A',
      financialYear: '2026-2027',
      booksBeginningFrom: new Date('2026-04-01'),
      currencySymbol: '₹'
    });
    console.log('[Clear] Reset Company to clean profile');

    // 4. Reset User (Admin)
    await User.deleteMany({});
    await User.create({
      name: 'Administrator',
      email: 'admin@tally.local',
      password: 'admin',
      role: 'admin'
    });
    console.log('[Clear] Reset Admin user: admin@tally.local / admin');

    // 5. Ensure Standard Account Groups exist (Standard Chart of Accounts structure)
    await AccountGroup.deleteMany({});
    const groupData = [
      { name: 'Capital Account', nature: 'Liabilities', isPrimary: true },
      { name: 'Current Liabilities', nature: 'Liabilities', isPrimary: true },
      { name: 'Sundry Creditors', nature: 'Liabilities', parentGroup: 'Current Liabilities' },
      { name: 'Duties & Taxes', nature: 'Liabilities', parentGroup: 'Current Liabilities' },
      
      { name: 'Current Assets', nature: 'Assets', isPrimary: true },
      { name: 'Fixed Assets', nature: 'Assets', isPrimary: true },
      { name: 'Sundry Debtors', nature: 'Assets', parentGroup: 'Current Assets' },
      { name: 'Cash-in-Hand', nature: 'Assets', parentGroup: 'Current Assets' },
      { name: 'Bank Accounts', nature: 'Assets', parentGroup: 'Current Assets' },

      { name: 'Sales Accounts', nature: 'Income', isPrimary: true, affectGrossProfit: true },
      { name: 'Purchase Accounts', nature: 'Expenses', isPrimary: true, affectGrossProfit: true },
      { name: 'Direct Income', nature: 'Income', isPrimary: true, affectGrossProfit: true },
      { name: 'Direct Expenses', nature: 'Expenses', isPrimary: true, affectGrossProfit: true },
      { name: 'Indirect Income', nature: 'Income', isPrimary: true, affectGrossProfit: false },
      { name: 'Indirect Expenses', nature: 'Expenses', isPrimary: true, affectGrossProfit: false }
    ];

    const groupMap = {};
    for (const g of groupData) {
      const created = await AccountGroup.create(g);
      groupMap[g.name] = created;
    }
    console.log('[Clear] Re-initialized base Account Groups');

    // 6. Create clean standard default Ledgers with 0.00 Balance
    const defaultLedgers = [
      { name: 'Cash', groupName: 'Cash-in-Hand', ledgerType: 'Cash', openingBalance: 0, openingBalanceType: 'Debit', isSystem: true },
      { name: 'Bank Account', groupName: 'Bank Accounts', ledgerType: 'Bank', openingBalance: 0, openingBalanceType: 'Debit', isSystem: true },
      { name: 'Sales Account', groupName: 'Sales Accounts', ledgerType: 'Income', openingBalance: 0, openingBalanceType: 'Credit', isSystem: true },
      { name: 'Purchase Account', groupName: 'Purchase Accounts', ledgerType: 'Expense', openingBalance: 0, openingBalanceType: 'Debit', isSystem: true },
      { name: 'CGST Input', groupName: 'Duties & Taxes', ledgerType: 'Duties & Taxes', openingBalance: 0, openingBalanceType: 'Debit' },
      { name: 'SGST Input', groupName: 'Duties & Taxes', ledgerType: 'Duties & Taxes', openingBalance: 0, openingBalanceType: 'Debit' },
      { name: 'IGST Input', groupName: 'Duties & Taxes', ledgerType: 'Duties & Taxes', openingBalance: 0, openingBalanceType: 'Debit' },
      { name: 'CGST Output', groupName: 'Duties & Taxes', ledgerType: 'Duties & Taxes', openingBalance: 0, openingBalanceType: 'Credit' },
      { name: 'SGST Output', groupName: 'Duties & Taxes', ledgerType: 'Duties & Taxes', openingBalance: 0, openingBalanceType: 'Credit' },
      { name: 'IGST Output', groupName: 'Duties & Taxes', ledgerType: 'Duties & Taxes', openingBalance: 0, openingBalanceType: 'Credit' }
    ];

    for (const dl of defaultLedgers) {
      await Ledger.create({
        ...dl,
        group: groupMap[dl.groupName]?._id || null,
        currentBalance: 0,
        balanceType: dl.openingBalanceType
      });
    }
    console.log('[Clear] Created standard clean Ledgers with 0.00 balance');

    console.log('\n[SUCCESS] ALL DATA HAS BEEN REMOVED! Database is now completely clean.');
    process.exit(0);
  } catch (error) {
    console.error('[Clear Error]:', error);
    process.exit(1);
  }
};

clearAllData();
