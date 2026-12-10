import { JournalVoucher } from '../models/JournalVoucher.js';
import { generateNextVoucherNumber } from '../models/voucherModels.js';
import { Ledger } from '../models/Ledger.js';
import { AccountingEngine } from '../services/accountingEngine.js';
import { validateVoucherPayload } from '../validators/voucherValidator.js';

export const getNextJournalNumber = async (req, res, next) => {
  try {
    const nextNumber = await generateNextVoucherNumber('Journal');
    res.json({ success: true, data: { nextNumber } });
  } catch (error) {
    next(error);
  }
};

export const getJournalVouchers = async (req, res, next) => {
  try {
    const { startDate, endDate, search, page = 1, limit = 50 } = req.query;
    const query = { status: 'Posted' };

    if (startDate || endDate) {
      query.date = {};
      if (startDate) {
        const s = new Date(startDate);
        s.setHours(0, 0, 0, 0);
        query.date.$gte = s;
      }
      if (endDate) {
        const e = new Date(endDate);
        e.setHours(23, 59, 59, 999);
        query.date.$lte = e;
      }
    }
    if (search) {
      query.$or = [
        { voucherNumber: { $regex: search, $options: 'i' } },
        { narration: { $regex: search, $options: 'i' } }
      ];
    }

    const skip = (Number(page) - 1) * Number(limit);
    const total = await JournalVoucher.countDocuments(query);
    const vouchers = await JournalVoucher.find(query)
      .sort({ date: -1, createdAt: -1 })
      .skip(skip)
      .limit(Number(limit))
      .populate('entries.ledger');

    res.json({
      success: true,
      data: vouchers,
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

export const getJournalById = async (req, res, next) => {
  try {
    const voucher = await JournalVoucher.findById(req.params.id)
      .populate('entries.ledger');

    if (!voucher) {
      return res.status(404).json({ success: false, message: 'Journal voucher not found' });
    }
    res.json({ success: true, data: voucher });
  } catch (error) {
    next(error);
  }
};

export const createJournalVoucher = async (req, res, next) => {
  try {
    const payload = { ...req.body, voucherType: 'Journal' };
    const validation = validateVoucherPayload(payload);
    if (!validation.isValid) {
      return res.status(400).json({ success: false, message: validation.errors.join(', ') });
    }
    payload.voucherNumber = String(payload.voucherNumber).trim();

    const duplicate = await JournalVoucher.findOne({ voucherNumber: payload.voucherNumber }).select('_id').lean();
    if (duplicate) {
      return res.status(400).json({ success: false, message: `Voucher number "${payload.voucherNumber}" already exists` });
    }

    const { totalDebit, totalCredit } = AccountingEngine.validateEntries(payload.entries);

    for (const entry of payload.entries) {
      const led = await Ledger.findById(entry.ledger);
      if (!led) {
        return res.status(400).json({ success: false, message: `Ledger ${entry.ledger} not found` });
      }
      entry.ledgerName = led.name;
      entry.currentBalanceSnapshot = led.currentBalance;
      entry.balanceTypeSnapshot = led.balanceType;
    }

    const voucher = new JournalVoucher({
      ...payload,
      totalDebit,
      totalCredit,
      createdBy: req.user ? req.user._id : null
    });

    await voucher.save();

    for (const entry of voucher.entries) {
      await AccountingEngine.updateLedgerBalance(entry.ledger, entry.entryType, entry.amount);
    }

    res.status(201).json({
      success: true,
      message: 'Journal voucher posted successfully',
      data: voucher
    });
  } catch (error) {
    next(error);
  }
};

export const deleteJournalVoucher = async (req, res, next) => {
  try {
    const voucher = await JournalVoucher.findById(req.params.id);
    if (!voucher) {
      return res.status(404).json({ success: false, message: 'Journal voucher not found' });
    }

    for (const entry of voucher.entries) {
      await AccountingEngine.updateLedgerBalance(entry.ledger, entry.entryType, entry.amount, true);
    }

    await JournalVoucher.findByIdAndDelete(voucher._id);

    res.json({ success: true, message: `Journal voucher ${voucher.voucherNumber} deleted successfully` });
  } catch (error) {
    next(error);
  }
};
