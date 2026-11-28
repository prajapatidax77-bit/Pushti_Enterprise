import mongoose from 'mongoose';
import { config } from './config/config.js';
import { User } from './models/User.js';
import { Company } from './models/Company.js';
import { AccountGroup } from './models/AccountGroup.js';
import { Ledger } from './models/Ledger.js';
import { PurchaseVoucher } from './models/PurchaseVoucher.js';
import { SalesVoucher } from './models/SalesVoucher.js';
import { PaymentVoucher } from './models/PaymentVoucher.js';
import { ReceiptVoucher } from './models/ReceiptVoucher.js';
import { JournalVoucher } from './models/JournalVoucher.js';
import { BillReference } from './models/BillReference.js';
import { AccountingEngine } from './services/accountingEngine.js';

const seedDatabase = async () => {
  try {
    await mongoose.connect(config.mongoUri);
    console.log('[Seed] Connected to MongoDB');

    // Clear all existing data across all collections
    await User.deleteMany({});
    await Company.deleteMany({});
    await AccountGroup.deleteMany({});
    await Ledger.deleteMany({});
    await BillReference.deleteMany({});
    await PurchaseVoucher.deleteMany({});
    await SalesVoucher.deleteMany({});
    await PaymentVoucher.deleteMany({});
    await ReceiptVoucher.deleteMany({});
    await JournalVoucher.deleteMany({});

    // Also drop legacy collections if they exist
    try {
      if (mongoose.connection.collections['customers']) {
        await mongoose.connection.collections['customers'].drop();
      }
      if (mongoose.connection.collections['suppliers']) {
        await mongoose.connection.collections['suppliers'].drop();
      }
      if (mongoose.connection.collections['vouchers']) {
        await mongoose.connection.collections['vouchers'].drop();
      }
    } catch (e) {
      // Ignore if not exists
    }

    console.log('[Seed] Cleared existing data across all collections');

    // 1. Create Default Admin User
    const admin = await User.create({
      name: 'System Administrator',
      email: 'admin@tally.local',
      password: 'admin',
      role: 'admin'
    });
    console.log('[Seed] Admin user created: admin@tally.local / admin');

      // 2. Create Company Profile
      await Company.create({
        companyName: 'Tally Prime Solutions Pvt. Ltd.',
        address: 'Plot 42, Bandra-Kurla Complex, Financial District',
        city: 'Mumbai',
        state: 'Maharashtra',
        stateCode: '27',
        country: 'India',
        pincode: '400051',
        mobileNumber: '+91 98200 12345',
        email: 'accounts@tallysolutions.com',
        gstin: '27AABCT3518Q1ZV',
        panNumber: 'AABCT3518Q',
        financialYear: '2026-2027',
        booksBeginningFrom: new Date('2026-04-01'),
        currencySymbol: '₹'
      });
      console.log('[Seed] Company profile created');

      // 3. Create Standard Account Groups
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
      for(const g of groupData) {
        const created = await AccountGroup.create(g);
        groupMap[g.name] = created;
      }
    console.log('[Seed] Created Account Groups');

      // 4. Create Standard Ledgers
      const cashLedger = await Ledger.create({
        name: 'Cash-in-Hand',
        group: groupMap['Cash-in-Hand']._id,
        groupName: 'Cash-in-Hand',
        openingBalance: 50000,
        openingBalanceType: 'Debit',
        currentBalance: 50000,
        balanceType: 'Debit',
        isSystem: true
      });

      const sbiLedger = await Ledger.create({
        name: 'State Bank of India (A/c 1092)',
        group: groupMap['Bank Accounts']._id,
        groupName: 'Bank Accounts',
        openingBalance: 250000,
        openingBalanceType: 'Debit',
        currentBalance: 250000,
        balanceType: 'Debit',
        bankAccountNumber: '987654321092',
        ifscCode: 'SBIN0001234',
        bankName: 'SBI Fort Mumbai',
        isSystem: true
      });

      const hdfcLedger = await Ledger.create({
        name: 'HDFC Bank (A/c 5541)',
        group: groupMap['Bank Accounts']._id,
        groupName: 'Bank Accounts',
        openingBalance: 180000,
        openingBalanceType: 'Debit',
        currentBalance: 180000,
        balanceType: 'Debit',
        bankAccountNumber: '501002345541',
        ifscCode: 'HDFC0000554',
        bankName: 'HDFC Nariman Point',
        isSystem: true
      });

      const capitalLedger = await Ledger.create({
        name: 'Capital Account - Shareholder',
        group: groupMap['Capital Account']._id,
        groupName: 'Capital Account',
        openingBalance: 420000,
        openingBalanceType: 'Credit',
        currentBalance: 420000,
        balanceType: 'Credit',
        isSystem: true
      });

      const salesLedger = await Ledger.create({
        name: 'Sales Account @ 18%',
        group: groupMap['Sales Accounts']._id,
        groupName: 'Sales Accounts',
        openingBalance: 0,
        openingBalanceType: 'Credit',
        currentBalance: 0,
        balanceType: 'Credit',
        isSystem: true
      });

      const purchaseLedger = await Ledger.create({
        name: 'Purchase Account @ 18%',
        group: groupMap['Purchase Accounts']._id,
        groupName: 'Purchase Accounts',
        openingBalance: 0,
        openingBalanceType: 'Debit',
        currentBalance: 0,
        balanceType: 'Debit',
        isSystem: true
      });

      const cgstOutput = await Ledger.create({
        name: 'Output CGST 9%',
        group: groupMap['Duties & Taxes']._id,
        groupName: 'Duties & Taxes',
        openingBalance: 0,
        openingBalanceType: 'Credit',
        currentBalance: 0,
        balanceType: 'Credit'
      });

      const sgstOutput = await Ledger.create({
        name: 'Output SGST 9%',
        group: groupMap['Duties & Taxes']._id,
        groupName: 'Duties & Taxes',
        openingBalance: 0,
        openingBalanceType: 'Credit',
        currentBalance: 0,
        balanceType: 'Credit'
      });

      const cgstInput = await Ledger.create({
        name: 'Input CGST 9%',
        group: groupMap['Duties & Taxes']._id,
        groupName: 'Duties & Taxes',
        openingBalance: 0,
        openingBalanceType: 'Debit',
        currentBalance: 0,
        balanceType: 'Debit'
      });

      const sgstInput = await Ledger.create({
        name: 'Input SGST 9%',
        group: groupMap['Duties & Taxes']._id,
        groupName: 'Duties & Taxes',
        openingBalance: 0,
        openingBalanceType: 'Debit',
        currentBalance: 0,
        balanceType: 'Debit'
      });

      const rentLedger = await Ledger.create({
        name: 'Office Rent Expenses',
        group: groupMap['Indirect Expenses']._id,
        groupName: 'Indirect Expenses',
        openingBalance: 0,
        openingBalanceType: 'Debit',
        currentBalance: 0,
        balanceType: 'Debit'
      });

      const salaryLedger = await Ledger.create({
        name: 'Staff Salary Expenses',
        group: groupMap['Indirect Expenses']._id,
        groupName: 'Indirect Expenses',
        openingBalance: 0,
        openingBalanceType: 'Debit',
        currentBalance: 0,
        balanceType: 'Debit'
      });

      const commLedger = await Ledger.create({
        name: 'Commission Income',
        group: groupMap['Indirect Income']._id,
        groupName: 'Indirect Income',
        openingBalance: 0,
        openingBalanceType: 'Credit',
        currentBalance: 0,
        balanceType: 'Credit'
      });

      console.log('[Seed] Created standard Ledgers');

      // 5. Create Customer Ledgers (under Sundry Debtors)
      const customerList = [
        {
          name: 'Acme Infotech Solutions Pvt Ltd',
          contactPerson: 'Rajesh Mehta',
          mobile: '+91 98201 11222',
          email: 'accounts@acmeinfotech.in',
          gstin: '27AABCA1234P1Z5',
          pan: 'AABCA1234P',
          billingAddress: '402, Trade Center, Andheri East',
          city: 'Mumbai',
          state: 'Maharashtra',
          stateCode: '27',
          pincode: '400069',
          creditPeriod: 30,
          creditLimit: 500000,
          openingBalance: 45000,
          openingBalanceType: 'Debit'
        },
        {
          name: 'Reliance Retailers & Mart',
          contactPerson: 'Suresh Patel',
          mobile: '+91 98330 33444',
          email: 'billing@relianceretail.co',
          gstin: '27AABCR5678Q1Z2',
          pan: 'AABCR5678Q',
          billingAddress: '12, Market Yard, Dadar West',
          city: 'Mumbai',
          state: 'Maharashtra',
          stateCode: '27',
          pincode: '400028',
          creditPeriod: 45,
          creditLimit: 1000000,
          openingBalance: 85000,
          openingBalanceType: 'Debit'
        },
        {
          name: 'Zenith Tech Systems',
          contactPerson: 'Vikram Sengupta',
          mobile: '+91 98450 55666',
          email: 'finance@zenithsystems.org',
          gstin: '27AABCZ9012R1Z8',
          pan: 'AABCZ9012R',
          billingAddress: '55, Sector 17, Vashi',
          city: 'Navi Mumbai',
          state: 'Maharashtra',
          stateCode: '27',
          pincode: '400703',
          creditPeriod: 30,
          creditLimit: 300000,
          openingBalance: 30000,
          openingBalanceType: 'Debit'
        }
      ];

      const customerLedgers = [];
      for(const c of customerList) {
        const led = await Ledger.create({
          name: c.name,
          group: groupMap['Sundry Debtors']._id,
          groupName: 'Sundry Debtors',
          openingBalance: c.openingBalance,
          openingBalanceType: c.openingBalanceType,
          currentBalance: c.openingBalance,
          balanceType: c.openingBalanceType,
          address: c.billingAddress,
          mobileNumber: c.mobile,
          email: c.email,
          gstin: c.gstin,
          panNumber: c.pan,
          state: c.state,
          stateCode: c.stateCode,
          creditPeriod: c.creditPeriod,
          creditLimit: c.creditLimit
        });
        customerLedgers.push(led);
      }
      console.log('[Seed] Created Customers under Sundry Debtors');

      // 6. Create Supplier Ledgers (under Sundry Creditors)
      const supplierList = [
        {
          name: 'Apex Wholesale Distributors',
          contactPerson: 'Amitabh Sharma',
          mobile: '+91 98111 77888',
          email: 'sales@apexwholesale.com',
          gstin: '27AABCA7777K1Z4',
          pan: 'AABCA7777K',
          billingAddress: 'Unit 9, Wholesale Hub, Bhiwandi',
          city: 'Thane',
          state: 'Maharashtra',
          stateCode: '27',
          pincode: '421302',
          creditPeriod: 30,
          creditLimit: 800000,
          openingBalance: 60000,
          openingBalanceType: 'Credit'
        },
        {
          name: 'Global Tech Components Ltd',
          contactPerson: 'Pooja Agarwal',
          mobile: '+91 98222 88999',
          email: 'billing@globaltechparts.in',
          gstin: '27AABCG4444M1Z9',
          pan: 'AABCG4444M',
          billingAddress: 'G-14, Electronic Complex, Chakan',
          city: 'Pune',
          state: 'Maharashtra',
          stateCode: '27',
          pincode: '410501',
          creditPeriod: 45,
          creditLimit: 1200000,
          openingBalance: 120000,
          openingBalanceType: 'Credit'
        },
        {
          name: 'Prime Logistics & Freight Co',
          contactPerson: 'Dinesh Joshi',
          mobile: '+91 98333 99000',
          email: 'ops@primelogistics.com',
          gstin: '27AABCP1111N1Z3',
          pan: 'AABCP1111N',
          billingAddress: 'Hub 3, JNPT Nhava Sheva',
          city: 'Navi Mumbai',
          state: 'Maharashtra',
          stateCode: '27',
          pincode: '400707',
          creditPeriod: 15,
          creditLimit: 250000,
          openingBalance: 40000,
          openingBalanceType: 'Credit'
        }
      ];

      const supplierLedgers = [];
      for(const s of supplierList) {
        const led = await Ledger.create({
          name: s.name,
          group: groupMap['Sundry Creditors']._id,
          groupName: 'Sundry Creditors',
          openingBalance: s.openingBalance,
          openingBalanceType: s.openingBalanceType,
          currentBalance: s.openingBalance,
          balanceType: s.openingBalanceType,
          address: s.billingAddress,
          mobileNumber: s.mobile,
          email: s.email,
          gstin: s.gstin,
          panNumber: s.pan,
          state: s.state,
          stateCode: s.stateCode,
          creditPeriod: s.creditPeriod,
          creditLimit: s.creditLimit
        });
        supplierLedgers.push(led);
      }
      console.log('[Seed] Created Suppliers under Sundry Creditors');

        // 7. Post Sample Vouchers with Dedicated Models & Schemas

        // Voucher 1: Purchase Voucher PUR-0001 (₹59,000 total)
        const purVoucher = new PurchaseVoucher({
          voucherType: 'Purchase',
          voucherNumber: 'PUR-0001',
          date: new Date('2026-04-05'),
          supplierInvoiceNo: 'INV/APX/2026/089',
          supplierInvoiceDate: new Date('2026-04-04'),
          partyLedger: supplierLedgers[0]._id,
          partyName: supplierLedgers[0].name,
          partyType: 'Supplier',
          referenceType: 'New Ref',
          referenceNo: 'INV/APX/2026/089',
          dueDate: new Date('2026-05-05'),
          entries: [
            {
              ledger: purchaseLedger._id,
              ledgerName: purchaseLedger.name,
              entryType: 'Debit',
              amount: 50000,
              particulars: 'Purchase of Server Hardware'
            },
            {
              ledger: cgstInput._id,
              ledgerName: cgstInput.name,
              entryType: 'Debit',
              amount: 4500,
              particulars: 'Input CGST @ 9%'
            },
            {
              ledger: sgstInput._id,
              ledgerName: sgstInput.name,
              entryType: 'Debit',
              amount: 4500,
              particulars: 'Input SGST @ 9%'
            },
            {
              ledger: supplierLedgers[0]._id,
              ledgerName: supplierLedgers[0].name,
              entryType: 'Credit',
              amount: 59000,
              particulars: 'Invoice Total Payable'
            }
          ],
          totalDebit: 59000,
          totalCredit: 59000,
          narration: 'Being goods purchased against Invoice INV/APX/2026/089 from Apex Wholesale Distributors',
          createdBy: admin._id
        });
        await purVoucher.save();
        for(const e of purVoucher.entries) {
      await AccountingEngine.updateLedgerBalance(e.ledger, e.entryType, e.amount);
    }
    await AccountingEngine.processBillReference(purVoucher);

      // Voucher 2: Sales Voucher SAL-0001 (₹1,18,000 total)
      const salVoucher = new SalesVoucher({
        voucherType: 'Sales',
        voucherNumber: 'SAL-0001',
        date: new Date('2026-04-10'),
        partyLedger: customerLedgers[0]._id,
        partyName: customerLedgers[0].name,
        partyType: 'Customer',
        referenceType: 'New Ref',
        referenceNo: 'SAL-0001',
        dueDate: new Date('2026-05-10'),
        entries: [
          {
            ledger: customerLedgers[0]._id,
            ledgerName: customerLedgers[0].name,
            entryType: 'Debit',
            amount: 118000,
            particulars: 'Sale of ERP Enterprise Licenses'
          },
          {
            ledger: salesLedger._id,
            ledgerName: salesLedger.name,
            entryType: 'Credit',
            amount: 100000,
            particulars: 'Software Sales @ 18%'
          },
          {
            ledger: cgstOutput._id,
            ledgerName: cgstOutput.name,
            entryType: 'Credit',
            amount: 9000,
            particulars: 'Output CGST @ 9%'
          },
          {
            ledger: sgstOutput._id,
            ledgerName: sgstOutput.name,
            entryType: 'Credit',
            amount: 9000,
            particulars: 'Output SGST @ 9%'
          }
        ],
        totalDebit: 118000,
        totalCredit: 118000,
        narration: 'Being ERP software licenses sold to Acme Infotech Solutions Pvt Ltd',
        createdBy: admin._id
      });
      await salVoucher.save();
      for(const e of salVoucher.entries) {
        await AccountingEngine.updateLedgerBalance(e.ledger, e.entryType, e.amount);
  }
    await AccountingEngine.processBillReference(salVoucher);

    // Voucher 3: Payment Voucher PMT-0001 (₹50,000 paid to supplier)
    const pmtVoucher = new PaymentVoucher({
      voucherType: 'Payment',
      voucherNumber: 'PMT-0001',
      date: new Date('2026-04-15'),
      bankCashLedger: sbiLedger._id,
      bankCashLedgerName: sbiLedger.name,
      partyLedger: supplierLedgers[0]._id,
      partyName: supplierLedgers[0].name,
      partyType: 'Supplier',
      referenceType: 'Against Ref',
      referenceNo: 'INV/APX/2026/089',
      entries: [
        {
          ledger: supplierLedgers[0]._id,
          ledgerName: supplierLedgers[0].name,
          entryType: 'Debit',
          amount: 50000,
          particulars: 'Payment towards Bill INV/APX/2026/089'
        },
        {
          ledger: sbiLedger._id,
          ledgerName: sbiLedger.name,
          entryType: 'Credit',
          amount: 50000,
          particulars: 'SBI Bank NEFT Transfer'
        }
      ],
      totalDebit: 50000,
      totalCredit: 50000,
      narration: 'Being part payment made to Apex Wholesale Distributors via NEFT Ref 99281746',
      createdBy: admin._id
    });
    await pmtVoucher.save();
    for(const e of pmtVoucher.entries) {
      await AccountingEngine.updateLedgerBalance(e.ledger, e.entryType, e.amount);
}
await AccountingEngine.processBillReference(pmtVoucher);

  // Voucher 4: Receipt Voucher RCT-0001 (₹1,00,000 received from customer)
  const rctVoucher = new ReceiptVoucher({
    voucherType: 'Receipt',
    voucherNumber: 'RCT-0001',
    date: new Date('2026-04-20'),
    bankCashLedger: hdfcLedger._id,
    bankCashLedgerName: hdfcLedger.name,
    partyLedger: customerLedgers[0]._id,
    partyName: customerLedgers[0].name,
    partyType: 'Customer',
    referenceType: 'Against Ref',
    referenceNo: 'SAL-0001',
    entries: [
      {
        ledger: hdfcLedger._id,
        ledgerName: hdfcLedger.name,
        entryType: 'Debit',
        amount: 100000,
        particulars: 'HDFC Bank RTGS Inward'
      },
      {
        ledger: customerLedgers[0]._id,
        ledgerName: customerLedgers[0].name,
        entryType: 'Credit',
        amount: 100000,
        particulars: 'Received towards Bill SAL-0001'
      }
    ],
    totalDebit: 100000,
    totalCredit: 100000,
    narration: 'Being payment received from Acme Infotech Solutions against bill SAL-0001 via RTGS',
    createdBy: admin._id
  });
  await rctVoucher.save();
  for(const e of rctVoucher.entries) {
    await AccountingEngine.updateLedgerBalance(e.ledger, e.entryType, e.amount);
    }
await AccountingEngine.processBillReference(rctVoucher);

  // Voucher 5: Journal Voucher JRN-0001 (₹25,000 Office Rent)
  const jrnVoucher = new JournalVoucher({
    voucherType: 'Journal',
    voucherNumber: 'JRN-0001',
    date: new Date('2026-04-30'),
    entries: [
      {
        ledger: rentLedger._id,
        ledgerName: rentLedger.name,
        entryType: 'Debit',
        amount: 25000,
        particulars: 'Office Premises Rent for April 2026'
      },
      {
        ledger: cashLedger._id,
        ledgerName: cashLedger.name,
        entryType: 'Credit',
        amount: 25000,
        particulars: 'Cash Disbursement'
      }
    ],
    totalDebit: 25000,
    totalCredit: 25000,
    narration: 'Being monthly office rent paid in cash for April 2026',
    createdBy: admin._id
  });
  await jrnVoucher.save();
  for(const e of jrnVoucher.entries) {
    await AccountingEngine.updateLedgerBalance(e.ledger, e.entryType, e.amount);
    }

console.log('[Seed] Posted 5 sample Vouchers across dedicated voucher models with full double-entry ledger balance updates');
console.log('[Seed] Database initialization successfully completed!');
process.exit(0);
  } catch (error) {
  console.error('[Seed] Error seeding database:', error);
  process.exit(1);
}
};

seedDatabase();
