import express from 'express';
import {
  getBillings,
  createBilling,
  bulkCreateBillings,
  updateBilling,
  deleteBilling,
  clearAllBillings
} from '../controllers/billingController.js';

const router = express.Router();

router.get('/', getBillings);
router.post('/bulk', bulkCreateBillings);
router.post('/', createBilling);
router.put('/:id', updateBilling);
router.delete('/', clearAllBillings);
router.delete('/:id', deleteBilling);

export default router;
