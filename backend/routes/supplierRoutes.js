import express from 'express';
import {
  getSuppliers,
  getSupplierById,
  createSupplier,
  updateSupplier,
  deleteSupplier,
  getSupplierLedgerReport,
  getSupplierOutstandingReport
} from '../controllers/supplierController.js';

const router = express.Router();

router.get('/', getSuppliers);
router.post('/', createSupplier);
router.get('/:id', getSupplierById);
router.put('/:id', updateSupplier);
router.delete('/:id', deleteSupplier);
router.get('/:id/ledger', getSupplierLedgerReport);
router.get('/:id/outstanding', getSupplierOutstandingReport);

export default router;
