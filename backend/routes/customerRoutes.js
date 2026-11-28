import express from 'express';
import {
  getCustomers,
  getCustomerById,
  createCustomer,
  updateCustomer,
  deleteCustomer,
  getCustomerLedgerReport,
  getCustomerOutstandingReport
} from '../controllers/customerController.js';

const router = express.Router();

router.get('/', getCustomers);
router.post('/', createCustomer);
router.get('/:id', getCustomerById);
router.put('/:id', updateCustomer);
router.delete('/:id', deleteCustomer);
router.get('/:id/ledger', getCustomerLedgerReport);
router.get('/:id/outstanding', getCustomerOutstandingReport);

export default router;
