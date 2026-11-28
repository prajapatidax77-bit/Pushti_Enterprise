import { Supplier } from '../models/Supplier.js';
import { Ledger } from '../models/Ledger.js';
import { AccountGroup } from '../models/AccountGroup.js';
import { hasLedgerTransactions } from '../models/voucherModels.js';
import { ReportService } from '../services/reportService.js';

export const getSuppliers = async (req, res, next) => {
  try {
    const { search, page = 1, limit = 50 } = req.query;
    const query = {};
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { contactPerson: { $regex: search, $options: 'i' } },
        { mobile: { $regex: search, $options: 'i' } },
        { gstin: { $regex: search, $options: 'i' } }
      ];
    }

    const skip = (Number(page) - 1) * Number(limit);
    const total = await Supplier.countDocuments(query);
    const suppliers = await Supplier.find(query)
      .sort({ name: 1 })
      .skip(skip)
      .limit(Number(limit))
      .populate('ledgerId');

    res.json({
      success: true,
      data: suppliers,
      pagination: {
        total,
        page: Number(page),
        pages: Math.ceil(total / Number(limit))
      }
    });
  } catch (error) {
    next(error);
  }
};

export const getSupplierById = async (req, res, next) => {
  try {
    const supplier = await Supplier.findById(req.params.id).populate('ledgerId');
    if (!supplier) {
      return res.status(404).json({ success: false, message: 'Supplier not found' });
    }
    res.json({ success: true, data: supplier });
  } catch (error) {
    next(error);
  }
};

export const createSupplier = async (req, res, next) => {
  try {
    const {
      name,
      contactPerson,
      mobile,
      email,
      gstin,
      pan,
      billingAddress,
      city,
      state,
      stateCode,
      pincode,
      creditPeriod,
      creditLimit,
      openingBalance = 0,
      openingBalanceType = 'Credit'
    } = req.body;

    if (!name) {
      return res.status(400).json({ success: false, message: 'Supplier name is required' });
    }

    // Find Sundry Creditors group
    let group = await AccountGroup.findOne({ name: 'Sundry Creditors' });
    if (!group) {
      group = await AccountGroup.create({
        name: 'Sundry Creditors',
        nature: 'Liabilities',
        isPrimary: false
      });
    }

    // Create or find matching ledger
    let ledger = await Ledger.findOne({ name: name.trim() });
    if (!ledger) {
      ledger = await Ledger.create({
        name: name.trim(),
        group: group._id,
        groupName: group.name,
        ledgerType: 'Supplier',
        openingBalance: Number(openingBalance) || 0,
        openingBalanceType: openingBalanceType || 'Credit',
        currentBalance: Number(openingBalance) || 0,
        balanceType: openingBalanceType || 'Credit',
        address: billingAddress,
        mobileNumber: mobile,
        email,
        gstin,
        panNumber: pan,
        state,
        stateCode,
        creditPeriod: Number(creditPeriod) || 30,
        creditLimit: Number(creditLimit) || 0
      });
    }

    const supplier = await Supplier.create({
      name: name.trim(),
      contactPerson,
      mobile,
      email,
      gstin,
      pan,
      billingAddress,
      city,
      state,
      stateCode,
      pincode,
      creditPeriod: Number(creditPeriod) || 30,
      creditLimit: Number(creditLimit) || 0,
      openingBalance: Number(openingBalance) || 0,
      openingBalanceType: openingBalanceType || 'Credit',
      currentBalance: ledger.currentBalance,
      balanceType: ledger.balanceType,
      ledgerId: ledger._id
    });

    res.status(201).json({
      success: true,
      message: 'Supplier and Ledger created successfully',
      data: supplier
    });
  } catch (error) {
    next(error);
  }
};

export const updateSupplier = async (req, res, next) => {
  try {
    const supplier = await Supplier.findById(req.params.id);
    if (!supplier) {
      return res.status(404).json({ success: false, message: 'Supplier not found' });
    }

    Object.assign(supplier, req.body);
    await supplier.save();

    // Sync ledger details
    if (supplier.ledgerId) {
      await Ledger.findByIdAndUpdate(supplier.ledgerId, {
        name: supplier.name,
        address: supplier.billingAddress,
        mobileNumber: supplier.mobile,
        email: supplier.email,
        gstin: supplier.gstin,
        panNumber: supplier.pan,
        state: supplier.state,
        stateCode: supplier.stateCode,
        creditPeriod: supplier.creditPeriod,
        creditLimit: supplier.creditLimit
      });
    }

    res.json({ success: true, message: 'Supplier updated successfully', data: supplier });
  } catch (error) {
    next(error);
  }
};

export const deleteSupplier = async (req, res, next) => {
  try {
    const supplier = await Supplier.findById(req.params.id);
    if (!supplier) {
      return res.status(404).json({ success: false, message: 'Supplier not found' });
    }

    if (supplier.ledgerId) {
      const hasTransactions = await hasLedgerTransactions(supplier.ledgerId);
      if (hasTransactions) {
        return res.status(400).json({
          success: false,
          message: 'Cannot delete supplier with existing accounting transactions'
        });
      }
      await Ledger.findByIdAndDelete(supplier.ledgerId);
    }

    await Supplier.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Supplier deleted successfully' });
  } catch (error) {
    next(error);
  }
};

export const getSupplierLedgerReport = async (req, res, next) => {
  try {
    const supplier = await Supplier.findById(req.params.id);
    if (!supplier || !supplier.ledgerId) {
      return res.status(404).json({ success: false, message: 'Supplier or Ledger not found' });
    }
    const { startDate, endDate } = req.query;
    const report = await ReportService.getLedgerStatement(supplier.ledgerId, startDate, endDate);
    res.json({ success: true, data: report });
  } catch (error) {
    next(error);
  }
};

export const getSupplierOutstandingReport = async (req, res, next) => {
  try {
    const supplier = await Supplier.findById(req.params.id);
    if (!supplier || !supplier.ledgerId) {
      return res.status(404).json({ success: false, message: 'Supplier or Ledger not found' });
    }
    const report = await ReportService.getOutstanding('Supplier', supplier.ledgerId);
    res.json({ success: true, data: report });
  } catch (error) {
    next(error);
  }
};
