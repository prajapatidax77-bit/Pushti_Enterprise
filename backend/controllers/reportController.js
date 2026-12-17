import { ReportService } from '../services/reportService.js';

export const getDashboard = async (req, res, next) => {
  try {
    const data = await ReportService.getDashboardSummary();
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

export const getDayBook = async (req, res, next) => {
  try {
    const { startDate, endDate, voucherType } = req.query;
    const data = await ReportService.getDayBook(startDate, endDate, voucherType);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

export const getPurchaseRegister = async (req, res, next) => {
  try {
    const { startDate, endDate, partyLedger } = req.query;
    const data = await ReportService.getRegister('Purchase', startDate, endDate, partyLedger);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

export const getSalesRegister = async (req, res, next) => {
  try {
    const { startDate, endDate, partyLedger } = req.query;
    const data = await ReportService.getRegister('Sales', startDate, endDate, partyLedger);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

export const getPaymentRegister = async (req, res, next) => {
  try {
    const { startDate, endDate, partyLedger } = req.query;
    const data = await ReportService.getRegister('Payment', startDate, endDate, partyLedger);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

export const getReceiptRegister = async (req, res, next) => {
  try {
    const { startDate, endDate, partyLedger } = req.query;
    const data = await ReportService.getRegister('Receipt', startDate, endDate, partyLedger);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

export const getJournalRegister = async (req, res, next) => {
  try {
    const { startDate, endDate, partyLedger } = req.query;
    const data = await ReportService.getRegister('Journal', startDate, endDate, partyLedger);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

export const getLedgerStatement = async (req, res, next) => {
  try {
    const { ledgerId } = req.params;
    const { startDate, endDate } = req.query;
    const data = await ReportService.getLedgerStatement(ledgerId, startDate, endDate);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

export const getCustomerOutstanding = async (req, res, next) => {
  try {
    const { partyLedgerId, status } = req.query;
    const data = await ReportService.getOutstanding('Customer', partyLedgerId, status);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

export const getSupplierOutstanding = async (req, res, next) => {
  try {
    const { partyLedgerId, status } = req.query;
    const data = await ReportService.getOutstanding('Supplier', partyLedgerId, status);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

export const getTrialBalance = async (req, res, next) => {
  try {
    const { asOfDate } = req.query;
    const data = await ReportService.getTrialBalance(asOfDate);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

export const getProfitLoss = async (req, res, next) => {
  try {
    const { startDate, endDate } = req.query;
    const data = await ReportService.getProfitLoss(startDate, endDate);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

export const getBalanceSheet = async (req, res, next) => {
  try {
    const { asOfDate, startDate, endDate } = req.query;
    const data = await ReportService.getBalanceSheet(asOfDate, startDate, endDate);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

export const getCashBook = async (req, res, next) => {
  try {
    const { startDate, endDate } = req.query;
    const data = await ReportService.getCashOrBankBook('Cash', startDate, endDate);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

export const getBankBook = async (req, res, next) => {
  try {
    const { startDate, endDate } = req.query;
    const data = await ReportService.getCashOrBankBook('Bank', startDate, endDate);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

export const getLedgerWiseReport = async (req, res, next) => {
  try {
    const { startDate, endDate, ledgerId, groupName, includeZero } = req.query;
    const data = await ReportService.getLedgerWiseReport(startDate, endDate, {
      ledgerId: ledgerId || '',
      groupName: groupName || '',
      includeZero: includeZero === 'true'
    });
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};
