import express from 'express';
import {
  getTrialBalance,
  getProfitLoss,
  getBalanceSheet,
  getCashBook,
  getBankBook,
  getCashBankBook
} from '../controllers/financialReportController.js';

const router = express.Router();

router.get('/trial-balance', getTrialBalance);
router.get('/profit-loss', getProfitLoss);
router.get('/profit-and-loss', getProfitLoss);
router.get('/balance-sheet', getBalanceSheet);
router.get('/cash-book', getCashBook);
router.get('/bank-book', getBankBook);
router.get('/cash-bank-book', getCashBankBook);

export default router;
