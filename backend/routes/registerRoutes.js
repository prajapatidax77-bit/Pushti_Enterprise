import express from 'express';
import {
  getPurchaseRegister,
  getSalesRegister,
  getPaymentRegister,
  getReceiptRegister,
  getJournalRegister
} from '../controllers/registerController.js';

const router = express.Router();

router.get('/purchase', getPurchaseRegister);
router.get('/sales', getSalesRegister);
router.get('/payment', getPaymentRegister);
router.get('/receipt', getReceiptRegister);
router.get('/journal', getJournalRegister);

export default router;
