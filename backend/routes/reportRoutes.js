import express from 'express';
import {
  getDashboard,
  getDayBook,
  getPurchaseRegister,
  getSalesRegister,
  getPaymentRegister,
  getReceiptRegister,
  getJournalRegister,
  getLedgerStatement,
  getCustomerOutstanding,
  getSupplierOutstanding,
  getTrialBalance,
  getProfitLoss,
  getBalanceSheet,
  getCashBook,
  getBankBook,
  getLedgerWiseReport
} from '../controllers/reportController.js';

const router = express.Router();

router.get('/dashboard', getDashboard);
router.get('/daybook', getDayBook);
router.get('/register/purchase', getPurchaseRegister);
router.get('/register/sales', getSalesRegister);
router.get('/register/payment', getPaymentRegister);
router.get('/register/receipt', getReceiptRegister);
router.get('/register/journal', getJournalRegister);
router.get('/ledger-wise', getLedgerWiseReport);
router.get('/ledger/:ledgerId', getLedgerStatement);
router.get('/outstanding/customer', getCustomerOutstanding);
router.get('/outstanding/supplier', getSupplierOutstanding);
router.get('/trial-balance', getTrialBalance);
router.get('/profit-loss', getProfitLoss);
router.get('/profit-and-loss', getProfitLoss);
router.get('/balance-sheet', getBalanceSheet);
router.get('/cash-book', getCashBook);
router.get('/bank-book', getBankBook);

export default router;
