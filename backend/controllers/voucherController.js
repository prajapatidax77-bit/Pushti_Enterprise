import {
  getModelByVoucherType,
  generateNextVoucherNumber,
  getAllVouchers,
  countAllVouchers,
  findVoucherByIdAcrossAll,
  deleteVoucherByIdAcrossAll
} from '../models/voucherModels.js';
import { Ledger } from '../models/Ledger.js';
import { BillReference } from '../models/BillReference.js';
import { AccountingEngine } from '../services/accountingEngine.js';
import { validateVoucherPayload } from '../validators/voucherValidator.js';

export const getNextVoucherNumber = async (req, res, next) => {
  try {
    const { type } = req.params;
    const nextNumber = await generateNextVoucherNumber(type);
    res.json({ success: true, data: { nextNumber } });
  } catch (error) {
    next(error);
  }
};

export const getVouchers = async (req, res, next) => {
  try {
    const { voucherType, startDate, endDate, partyLedger, search, page = 1, limit = 50 } = req.query;
    const query = { status: 'Posted' };

    if (partyLedger) {
      query.partyLedger = partyLedger;
    }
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
        { partyName: { $regex: search, $options: 'i' } },
        { supplierInvoiceNo: { $regex: search, $options: 'i' } },
        { narration: { $regex: search, $options: 'i' } }
      ];
    }

    if (voucherType && voucherType !== 'All') {
      const Model = getModelByVoucherType(voucherType);
      if (!Model) {
        return res.json({ success: true, data: [], pagination: { total: 0, page: 1, pages: 0 } });
      }
      const skip = (Number(page) - 1) * Number(limit);
      const total = await Model.countDocuments(query);
      let q = Model.find(query).sort({ date: -1, createdAt: -1 }).skip(skip).limit(Number(limit));
      if (Model.schema.paths['partyLedger']) q = q.populate('partyLedger');
      if (Model.schema.paths['bankCashLedger']) q = q.populate('bankCashLedger');
      const vouchers = await q.exec();

      return res.json({
        success: true,
        data: vouchers,
        pagination: {
          total,
          page: Number(page),
          pages: Math.ceil(total / Number(limit))
        }
      });
    }

    // All voucher types combined across their separate models
    const all = await getAllVouchers(query, { date: -1, createdAt: -1 });
    const skip = (Number(page) - 1) * Number(limit);
    const paginated = all.slice(skip, skip + Number(limit));

    res.json({
      success: true,
      data: paginated,
      pagination: {
        total: all.length,
        page: Number(page),
        pages: Math.ceil(all.length / Number(limit))
      }
    });
  } catch (error) {
    next(error);
  }
};

export const getVoucherById = async (req, res, next) => {
  try {
    const voucher = await findVoucherByIdAcrossAll(req.params.id);
    if (!voucher) {
      return res.status(404).json({ success: false, message: 'Voucher not found' });
    }
    res.json({ success: true, data: voucher });
  } catch (error) {
    next(error);
  }
};

export const createVoucher = async (req, res, next) => {
  try {
    const payload = { ...req.body };
    const validation = validateVoucherPayload(payload);
    if (!validation.isValid) {
      return res.status(400).json({ success: false, message: validation.errors.join(', ') });
    }
    payload.voucherNumber = String(payload.voucherNumber).trim();

    // Pick the dedicated model matching voucherType
    const Model = getModelByVoucherType(payload.voucherType);
    if (!Model) {
      return res.status(400).json({ success: false, message: `Unknown voucher type ${payload.voucherType}` });
    }

    const duplicate = await Model.findOne({ voucherNumber: payload.voucherNumber }).select('_id').lean();
    if (duplicate) {
      return res.status(400).json({
        success: false,
        message: `Voucher number "${payload.voucherNumber}" already exists`
      });
    }

    // Validate Double-Entry balancing
    const { totalDebit, totalCredit } = AccountingEngine.validateEntries(payload.entries);

    // Snapshot party ledger names and check existence
    for (const entry of payload.entries) {
      const led = await Ledger.findById(entry.ledger);
      if (!led) {
        return res.status(400).json({ success: false, message: `Ledger ${entry.ledger} not found` });
      }
      entry.ledgerName = led.name;
      entry.currentBalanceSnapshot = led.currentBalance;
      entry.balanceTypeSnapshot = led.balanceType;
    }

    // Create Voucher in its own collection with its own schema
    const voucher = new Model({
      ...payload,
      totalDebit,
      totalCredit,
      createdBy: req.user ? req.user._id : null
    });

    await voucher.save();

    // Apply double-entry balance updates to ledgers
    for (const entry of voucher.entries) {
      await AccountingEngine.updateLedgerBalance(entry.ledger, entry.entryType, entry.amount);
    }

    // Process bill references for outstandings
    await AccountingEngine.processBillReference(voucher);

    res.status(201).json({
      success: true,
      message: `${voucher.voucherType} voucher posted successfully`,
      data: voucher
    });
  } catch (error) {
    next(error);
  }
};

export const deleteVoucher = async (req, res, next) => {
  try {
    const voucher = await findVoucherByIdAcrossAll(req.params.id);
    if (!voucher) {
      return res.status(404).json({ success: false, message: 'Voucher not found' });
    }

    if (voucher.status === 'Cancelled') {
      return res.status(400).json({ success: false, message: 'Voucher is already cancelled' });
    }

    // Reverse ledger balances
    for (const entry of voucher.entries) {
      await AccountingEngine.updateLedgerBalance(entry.ledger, entry.entryType, entry.amount, true);
    }

    // Reverse bill reference
    await AccountingEngine.reverseBillReference(voucher);

    // Permanently remove the voucher document from its own model collection
    await deleteVoucherByIdAcrossAll(voucher._id);

    // Reconcile remaining bills for the party
    if (voucher.partyLedger) {
      await AccountingEngine.reconcilePartyBills(voucher.partyLedger);
    }

    res.json({
      success: true,
      message: `Voucher ${voucher.voucherNumber} deleted and all ledger balances reversed successfully`
    });
  } catch (error) {
    next(error);
  }
};

export const updateVoucher = async (req, res, next) => {
  try {
    const { id } = req.params;
    const existing = await findVoucherByIdAcrossAll(id);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Voucher not found' });
    }

    const payload = { ...req.body };
    const validation = validateVoucherPayload(payload);
    if (!validation.isValid) {
      return res.status(400).json({ success: false, message: validation.errors.join(', ') });
    }
    payload.voucherNumber = String(payload.voucherNumber).trim();

    const Model = getModelByVoucherType(existing.voucherType);
    const duplicate = await Model.findOne({
      voucherNumber: payload.voucherNumber,
      _id: { $ne: id }
    }).select('_id').lean();
    if (duplicate) {
      return res.status(400).json({
        success: false,
        message: `Voucher number "${payload.voucherNumber}" already exists`
      });
    }

    // Validate & snapshot new entries BEFORE reversing existing balances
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

    // 1. Reverse previous ledger entries
    for (const entry of existing.entries) {
      await AccountingEngine.updateLedgerBalance(entry.ledger, entry.entryType, entry.amount, true);
    }

    // 2. Reverse previous bill references
    await AccountingEngine.reverseBillReference(existing);

    // 3. Update the document in its dedicated model
    const updated = await Model.findByIdAndUpdate(
      id,
      {
        ...payload,
        totalDebit,
        totalCredit
      },
      { new: true, runValidators: true }
    );

    // 5. Apply new ledger entries
    for (const entry of updated.entries) {
      await AccountingEngine.updateLedgerBalance(entry.ledger, entry.entryType, entry.amount, false);
    }

    // 6. Process new bill references
    await AccountingEngine.processBillReference(updated);

    // 7. Reconcile party bills if applicable
    if (existing.partyLedger) {
      await AccountingEngine.reconcilePartyBills(existing.partyLedger);
    }
    if (updated.partyLedger && updated.partyLedger.toString() !== existing.partyLedger?.toString()) {
      await AccountingEngine.reconcilePartyBills(updated.partyLedger);
    }

    res.json({
      success: true,
      message: `${updated.voucherType} voucher updated successfully`,
      data: updated
    });
  } catch (error) {
    next(error);
  }
};

export const getPartyPendingBills = async (req, res, next) => {
  try {
    const { partyLedgerId } = req.params;
    await AccountingEngine.reconcilePartyBills(partyLedgerId);
    const bills = await BillReference.find({
      partyLedgerId,
      status: { $ne: 'Settled' }
    }).sort({ billDate: 1 });

    res.json({ success: true, data: bills });
  } catch (error) {
    next(error);
  }
};
