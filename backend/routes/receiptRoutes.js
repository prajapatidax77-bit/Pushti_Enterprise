import express from 'express';
import {
  getNextReceiptNumber,
  getReceiptVouchers,
  getReceiptById,
  createReceiptVoucher,
  deleteReceiptVoucher
} from '../controllers/receiptController.js';

const router = express.Router();

router.get('/next-number', getNextReceiptNumber);
router.get('/', getReceiptVouchers);
router.post('/', createReceiptVoucher);
router.get('/:id', getReceiptById);
router.delete('/:id', deleteReceiptVoucher);

export default router;
