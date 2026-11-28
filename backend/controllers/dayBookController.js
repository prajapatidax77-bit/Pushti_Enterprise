import { ReportService } from '../services/reportService.js';

export const getDayBook = async (req, res, next) => {
  try {
    const { startDate, endDate, voucherType } = req.query;
    const data = await ReportService.getDayBook(startDate, endDate, voucherType);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};
