import express from 'express';
import {
  getNextPurchaseNumber,
  getPurchaseVouchers,
  getPurchaseById,
  createPurchaseVoucher,
  deletePurchaseVoucher
} from '../controllers/purchaseController.js';

const router = express.Router();

router.get('/next-number', getNextPurchaseNumber);
router.get('/', getPurchaseVouchers);
router.post('/', createPurchaseVoucher);
router.get('/:id', getPurchaseById);
router.delete('/:id', deletePurchaseVoucher);

export default router;
