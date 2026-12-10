import { Ledger } from '../models/Ledger.js';
import { AccountGroup } from '../models/AccountGroup.js';
import { hasLedgerTransactions } from '../models/voucherModels.js';

const inferLedgerType = (groupName, nature) => {
  const g = (groupName || '').toLowerCase();
  if (g.includes('sundry debtor') || g.includes('debtor') || g.includes('customer')) return 'Customer';
  if (g.includes('sundry creditor') || g.includes('creditor') || g.includes('supplier')) return 'Supplier';
  if (g.includes('cash')) return 'Cash';
  if (g.includes('bank')) return 'Bank';
  if (g.includes('duties') || g.includes('tax') || g.includes('gst')) return 'Duties & Taxes';
  if (g.includes('capital')) return 'Capital';
  if (g.includes('sale')) return 'Income';
  if (g.includes('purchase')) return 'Expense';
  if (nature === 'Income') return 'Income';
  if (nature === 'Expenses') return 'Expense';
  return 'Other';
};

export const getLedgers = async (req, res, next) => {
  try {
    const { type, group, groups, search } = req.query;
    const query = {};
    if (type) {
      if (type === 'CashBank') {
        query.ledgerType = { $in: ['Cash', 'Bank'] };
      } else {
        query.ledgerType = type;
      }
    }
    if (group) {
      query.groupName = group;
    }
    if (groups) {
      const gList = groups.split(',').map(s => s.trim());
      query.groupName = { $in: gList };
    }
    if (search) {
      query.name = { $regex: search, $options: 'i' };
    }

    const ledgers = await Ledger.find(query).populate('group').sort({ name: 1 }).lean();
    res.json({ success: true, data: ledgers });
  } catch (error) {
    next(error);
  }
};

export const getLedgerById = async (req, res, next) => {
  try {
    const ledger = await Ledger.findById(req.params.id).populate('group');
    if (!ledger) {
      return res.status(404).json({ success: false, message: 'Ledger not found' });
    }
    res.json({ success: true, data: ledger });
  } catch (error) {
    next(error);
  }
};

export const createLedger = async (req, res, next) => {
  try {
    const {
      name,
      groupId,
      groupName,
      openingBalance = 0,
      openingBalanceType = 'Debit',
      openingBalanceDate,
      address,
      mobileNumber,
      email,
      gstin,
      panNumber,
      state,
      stateCode,
      creditPeriod,
      creditLimit,
      bankAccountNumber,
      ifscCode,
      bankName
    } = req.body;

    if (!name) {
      return res.status(400).json({ success: false, message: 'Ledger name is required' });
    }

    const existing = await Ledger.findOne({ name: name.trim() });
    if (existing) {
      return res.status(400).json({ success: false, message: 'A ledger with this name already exists' });
    }

    let group = null;
    if (groupId) {
      group = await AccountGroup.findById(groupId);
    } else if (groupName) {
      group = await AccountGroup.findOne({ name: groupName });
    }

    const resolvedGroupName = group ? group.name : (groupName || 'Primary');
    const autoLedgerType = inferLedgerType(resolvedGroupName, group?.nature);

    const ledger = await Ledger.create({
      name: name.trim(),
      group: group ? group._id : null,
      groupName: resolvedGroupName,
      ledgerType: autoLedgerType,
      openingBalance: Number(openingBalance) || 0,
      openingBalanceType: openingBalanceType || 'Debit',
      openingBalanceDate: openingBalanceDate ? new Date(openingBalanceDate) : new Date(),
      currentBalance: Number(openingBalance) || 0,
      balanceType: openingBalanceType || 'Debit',
      address,
      mobileNumber,
      email,
      gstin,
      panNumber,
      state,
      stateCode,
      creditPeriod: Number(creditPeriod) || 30,
      creditLimit: Number(creditLimit) || 0,
      bankAccountNumber,
      ifscCode,
      bankName
    });

    res.status(201).json({ success: true, message: 'Ledger created successfully', data: ledger });
  } catch (error) {
    next(error);
  }
};

export const updateLedger = async (req, res, next) => {
  try {
    const ledger = await Ledger.findById(req.params.id);
    if (!ledger) {
      return res.status(404).json({ success: false, message: 'Ledger not found' });
    }

    let group = null;
    if (req.body.groupId) {
      group = await AccountGroup.findById(req.body.groupId);
    } else if (req.body.groupName) {
      group = await AccountGroup.findOne({ name: req.body.groupName });
    }

    const resolvedGroupName = group ? group.name : (req.body.groupName || ledger.groupName);
    const autoLedgerType = inferLedgerType(resolvedGroupName, group?.nature);

    const oldOpBal = Number(ledger.openingBalance) || 0;
    const oldOpType = ledger.openingBalanceType || 'Debit';

    const updateFields = {
      ...req.body,
      groupName: resolvedGroupName,
      group: group ? group._id : ledger.group,
      ledgerType: autoLedgerType
    };
    if (req.body.openingBalanceDate !== undefined) {
      updateFields.openingBalanceDate = req.body.openingBalanceDate
        ? new Date(req.body.openingBalanceDate)
        : ledger.openingBalanceDate || ledger.createdAt || new Date();
    }
    Object.assign(ledger, updateFields);

    // Check if transactions exist
    const hasTransactions = await hasLedgerTransactions(ledger._id);
    if (!hasTransactions) {
      ledger.currentBalance = Math.abs(Number(ledger.openingBalance) || 0);
      ledger.balanceType = ledger.openingBalanceType || 'Debit';
    } else if (req.body.openingBalance !== undefined || req.body.openingBalanceType !== undefined) {
      const oldSigned = oldOpType === 'Debit' ? oldOpBal : -oldOpBal;
      const newSigned = ledger.openingBalanceType === 'Debit'
        ? (Number(ledger.openingBalance) || 0)
        : -(Number(ledger.openingBalance) || 0);
      const diff = newSigned - oldSigned;

      let currentSigned = ledger.balanceType === 'Debit' ? (ledger.currentBalance || 0) : -(ledger.currentBalance || 0);
      currentSigned += diff;

      if (currentSigned >= 0) {
        ledger.currentBalance = Math.round(currentSigned * 100) / 100;
        ledger.balanceType = 'Debit';
      } else {
        ledger.currentBalance = Math.round(Math.abs(currentSigned) * 100) / 100;
        ledger.balanceType = 'Credit';
      }
    }

    await ledger.save();
    res.json({ success: true, message: 'Ledger updated successfully', data: ledger });
  } catch (error) {
    next(error);
  }
};

export const deleteLedger = async (req, res, next) => {
  try {
    const ledger = await Ledger.findById(req.params.id);
    if (!ledger) {
      return res.status(404).json({ success: false, message: 'Ledger not found' });
    }

    const hasTransactions = await hasLedgerTransactions(req.params.id);
    if (hasTransactions) {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete ledger with existing accounting transactions'
      });
    }

    await Ledger.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Ledger deleted successfully' });
  } catch (error) {
    next(error);
  }
};

const STANDARD_GROUPS = [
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

export const getAccountGroups = async (req, res, next) => {
  try {
    let groups = await AccountGroup.find().sort({ name: 1 });
    if (groups.length === 0) {
      await AccountGroup.insertMany(STANDARD_GROUPS);
      groups = await AccountGroup.find().sort({ name: 1 });
    }
    res.json({ success: true, data: groups });
  } catch (error) {
    next(error);
  }
};

export const createAccountGroup = async (req, res, next) => {
  try {
    const { name, parentGroup, nature } = req.body;
    if (!name || !nature) {
      return res.status(400).json({ success: false, message: 'Group name and nature are required' });
    }
    const group = await AccountGroup.create({ name, parentGroup, nature });
    res.status(201).json({ success: true, data: group });
  } catch (error) {
    next(error);
  }
};
