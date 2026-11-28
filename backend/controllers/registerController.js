import { ReportService } from '../services/reportService.js';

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
