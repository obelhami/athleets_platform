
import express from 'express';
import { createMatch, scheduleMatch } from '../controllers/match.controller.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';

const router = express.Router();

router.post('/', authenticate, authorize('SUPER_USER', 'BDS'), createMatch);
router.patch('/:matchId/schedule', authenticate, authorize('SUPER_USER', 'BDS'), scheduleMatch);

export default router;
