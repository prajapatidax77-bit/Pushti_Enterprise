import express from 'express';
import { getCompany, updateCompany } from '../controllers/companyController.js';

const router = express.Router();

router.get('/', getCompany);
router.get('/:id', getCompany);
router.post('/', updateCompany);
router.put('/', updateCompany);
router.put('/:id', updateCompany);

export default router;
