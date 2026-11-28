import express from 'express';
import {
  getNextSalesNumber,
  getSalesVouchers,
  getSalesById,
  createSalesVoucher,
  deleteSalesVoucher
} from '../controllers/salesController.js';

const router = express.Router();

router.get('/next-number', getNextSalesNumber);
router.get('/', getSalesVouchers);
router.post('/', createSalesVoucher);
router.get('/:id', getSalesById);
router.delete('/:id', deleteSalesVoucher);

export default router;
