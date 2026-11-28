import { Customer } from '../models/Customer.js';
import { Ledger } from '../models/Ledger.js';
import { AccountGroup } from '../models/AccountGroup.js';
import { hasLedgerTransactions } from '../models/voucherModels.js';
import { ReportService } from '../services/reportService.js';

export const getCustomers = async (req, res, next) => {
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
    const total = await Customer.countDocuments(query);
    const customers = await Customer.find(query)
      .sort({ name: 1 })
      .skip(skip)
      .limit(Number(limit))
      .populate('ledgerId');

    res.json({
      success: true,
      data: customers,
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

export const getCustomerById = async (req, res, next) => {
  try {
    const customer = await Customer.findById(req.params.id).populate('ledgerId');
    if (!customer) {
      return res.status(404).json({ success: false, message: 'Customer not found' });
    }
    res.json({ success: true, data: customer });
  } catch (error) {
    next(error);
  }
};

export const createCustomer = async (req, res, next) => {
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
      openingBalanceType = 'Debit'
    } = req.body;

    if (!name) {
      return res.status(400).json({ success: false, message: 'Customer name is required' });
    }

    // Find Sundry Debtors group
    let group = await AccountGroup.findOne({ name: 'Sundry Debtors' });
    if (!group) {
      group = await AccountGroup.create({
        name: 'Sundry Debtors',
        nature: 'Assets',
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
        ledgerType: 'Customer',
        openingBalance: Number(openingBalance) || 0,
        openingBalanceType: openingBalanceType || 'Debit',
        currentBalance: Number(openingBalance) || 0,
        balanceType: openingBalanceType || 'Debit',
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

    const customer = await Customer.create({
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
      openingBalanceType: openingBalanceType || 'Debit',
      currentBalance: ledger.currentBalance,
      balanceType: ledger.balanceType,
      ledgerId: ledger._id
    });

    res.status(201).json({
      success: true,
      message: 'Customer and Ledger created successfully',
      data: customer
    });
  } catch (error) {
    next(error);
  }
};

export const updateCustomer = async (req, res, next) => {
  try {
    const customer = await Customer.findById(req.params.id);
    if (!customer) {
      return res.status(404).json({ success: false, message: 'Customer not found' });
    }

    Object.assign(customer, req.body);
    await customer.save();

    // Sync ledger details
    if (customer.ledgerId) {
      await Ledger.findByIdAndUpdate(customer.ledgerId, {
        name: customer.name,
        address: customer.billingAddress,
        mobileNumber: customer.mobile,
        email: customer.email,
        gstin: customer.gstin,
        panNumber: customer.pan,
        state: customer.state,
        stateCode: customer.stateCode,
        creditPeriod: customer.creditPeriod,
        creditLimit: customer.creditLimit
      });
    }

    res.json({ success: true, message: 'Customer updated successfully', data: customer });
  } catch (error) {
    next(error);
  }
};

export const deleteCustomer = async (req, res, next) => {
  try {
    const customer = await Customer.findById(req.params.id);
    if (!customer) {
      return res.status(404).json({ success: false, message: 'Customer not found' });
    }

    // Check if customer ledger has any transactions
    if (customer.ledgerId) {
      const hasTransactions = await hasLedgerTransactions(customer.ledgerId);
      if (hasTransactions) {
        return res.status(400).json({
          success: false,
          message: 'Cannot delete customer with existing accounting transactions'
        });
      }
      await Ledger.findByIdAndDelete(customer.ledgerId);
    }

    await Customer.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Customer deleted successfully' });
  } catch (error) {
    next(error);
  }
};

export const getCustomerLedgerReport = async (req, res, next) => {
  try {
    const customer = await Customer.findById(req.params.id);
    if (!customer || !customer.ledgerId) {
      return res.status(404).json({ success: false, message: 'Customer or Ledger not found' });
    }
    const { startDate, endDate } = req.query;
    const report = await ReportService.getLedgerStatement(customer.ledgerId, startDate, endDate);
    res.json({ success: true, data: report });
  } catch (error) {
    next(error);
  }
};

export const getCustomerOutstandingReport = async (req, res, next) => {
  try {
    const customer = await Customer.findById(req.params.id);
    if (!customer || !customer.ledgerId) {
      return res.status(404).json({ success: false, message: 'Customer or Ledger not found' });
    }
    const report = await ReportService.getOutstanding('Customer', customer.ledgerId);
    res.json({ success: true, data: report });
  } catch (error) {
    next(error);
  }
};
