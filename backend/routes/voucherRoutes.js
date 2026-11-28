import express from 'express';
import {
  getNextVoucherNumber,
  getVouchers,
  getVoucherById,
  createVoucher,
  updateVoucher,
  deleteVoucher,
  getPartyPendingBills
} from '../controllers/voucherController.js';

const router = express.Router();

router.get('/next-number/:type', getNextVoucherNumber);
router.get('/pending-bills/:partyLedgerId', getPartyPendingBills);
router.get('/', getVouchers);
router.post('/', createVoucher);
router.get('/:id', getVoucherById);
router.put('/:id', updateVoucher);
router.delete('/:id', deleteVoucher);

export default router;
