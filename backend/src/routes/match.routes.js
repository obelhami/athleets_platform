
import express from 'express';
import { createMatch } from '../controllers/match.controller.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';

const router = express.Router();

router.post('/', authenticate, authorize('SUPER_USER', 'BDS'), createMatch);

export default router;
