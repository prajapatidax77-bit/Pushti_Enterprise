import express from 'express';
import {
  getLedgers,
  getLedgerById,
  createLedger,
  updateLedger,
  deleteLedger,
  getAccountGroups,
  createAccountGroup
} from '../controllers/ledgerController.js';

const router = express.Router();

router.get('/groups', getAccountGroups);
router.post('/groups', createAccountGroup);
router.get('/', getLedgers);
router.post('/', createLedger);
router.get('/:id', getLedgerById);
router.put('/:id', updateLedger);
router.delete('/:id', deleteLedger);

export default router;
