import { ReportService } from '../services/reportService.js';
import { AccountingEngine } from '../services/accountingEngine.js';
import { BillReference } from '../models/BillReference.js';

export const getCustomerOutstanding = async (req, res, next) => {
  try {
    const partyLedgerId = req.query.partyLedgerId || req.query.customerId || null;
    const { status } = req.query;
    const data = await ReportService.getOutstanding('Customer', partyLedgerId, status || 'All');
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

export const getSupplierOutstanding = async (req, res, next) => {
  try {
    const partyLedgerId = req.query.partyLedgerId || req.query.supplierId || null;
    const { status } = req.query;
    const data = await ReportService.getOutstanding('Supplier', partyLedgerId, status || 'All');
    res.json({ success: true, data });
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
      status: { $in: ['Pending', 'Partially Settled'] }
    }).sort({ billDate: 1, createdAt: 1 });

    res.json({ success: true, data: bills });
  } catch (error) {
    next(error);
  }
};
