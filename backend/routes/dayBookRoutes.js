import express from 'express';
import { getDayBook } from '../controllers/dayBookController.js';

const router = express.Router();

router.get('/', getDayBook);

export default router;
