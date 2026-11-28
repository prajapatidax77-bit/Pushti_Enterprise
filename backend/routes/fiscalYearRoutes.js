import express from 'express';
import {
  getFiscalYears,
  createFiscalYear,
  activateFiscalYear,
  deleteFiscalYear
} from '../controllers/fiscalYearController.js';

const router = express.Router();

router.get('/', getFiscalYears);
router.post('/', createFiscalYear);
router.put('/:id/activate', activateFiscalYear);
router.delete('/:id', deleteFiscalYear);

export default router;