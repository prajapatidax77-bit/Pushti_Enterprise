import express from 'express';
import {
  getNextPaymentNumber,
  getPaymentVouchers,
  getPaymentById,
  createPaymentVoucher,
  deletePaymentVoucher
} from '../controllers/paymentController.js';

const router = express.Router();

router.get('/next-number', getNextPaymentNumber);
router.get('/', getPaymentVouchers);
router.post('/', createPaymentVoucher);
router.get('/:id', getPaymentById);
router.delete('/:id', deletePaymentVoucher);

export default router;
