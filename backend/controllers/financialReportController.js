import { ReportService } from '../services/reportService.js';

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

export const getCashBankBook = async (req, res, next) => {
  try {
    const { ledgerId, startDate, endDate } = req.query;
    const data = await ReportService.getCashBankBook(ledgerId, startDate, endDate);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};
