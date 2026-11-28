import express from 'express';
import {
  getCustomerOutstanding,
  getSupplierOutstanding,
  getPartyPendingBills
} from '../controllers/outstandingController.js';

const router = express.Router();

router.get('/customer', getCustomerOutstanding);
router.get('/supplier', getSupplierOutstanding);
router.get('/pending-bills/:partyLedgerId', getPartyPendingBills);

export default router;
