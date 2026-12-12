import express from 'express';
import {
	activateMarket,
	getMarketStatus,
} from '../controllers/marketSession.controller.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';

const router = express.Router();

// Tournament-specific market status (SUPER_USER, authorized BDS, or tournament participants)
router.get('/', authenticate, getMarketStatus);

// Open a tournament-specific market session (SUPER_USER or owning campus BDS only)
router.post('/activate', authenticate, authorize('SUPER_USER', 'BDS'), activateMarket);

export default router;
