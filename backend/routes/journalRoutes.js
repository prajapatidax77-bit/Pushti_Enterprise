import express from 'express';
import {
  getNextJournalNumber,
  getJournalVouchers,
  getJournalById,
  createJournalVoucher,
  deleteJournalVoucher
} from '../controllers/journalController.js';

const router = express.Router();

router.get('/next-number', getNextJournalNumber);
router.get('/', getJournalVouchers);
router.post('/', createJournalVoucher);
router.get('/:id', getJournalById);
router.delete('/:id', deleteJournalVoucher);

export default router;
