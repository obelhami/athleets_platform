
import express from 'express';
import {
  addMatchEvent,
  createMatch,
  deleteMatch,
  deleteMatchEvent,
  finishMatch,
  getMatchById,
  getMatchDeletePreview,
  getMatches,
  scheduleMatch,
  startMatch,
  updateFinishedMatchResult,
  updateMatchEvent,
} from '../controllers/match.controller.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';

const router = express.Router();

router.get('/', authenticate, getMatches);
router.post('/', authenticate, authorize('SUPER_USER', 'BDS'), createMatch);
router.get('/:matchId', authenticate, getMatchById);
router.get(
  '/:matchId/delete-preview',
  authenticate,
  authorize('SUPER_USER', 'BDS'),
  getMatchDeletePreview
);
router.delete('/:matchId', authenticate, authorize('SUPER_USER', 'BDS'), deleteMatch);
router.patch('/:matchId/schedule', authenticate, authorize('SUPER_USER', 'BDS'), scheduleMatch);
router.patch('/:matchId/start', authenticate, authorize('SUPER_USER', 'BDS'), startMatch);
router.post('/:matchId/events', authenticate, authorize('SUPER_USER', 'BDS'), addMatchEvent);
router.patch(
  '/:matchId/events/:eventId',
  authenticate,
  authorize('SUPER_USER', 'BDS'),
  updateMatchEvent
);
router.delete(
  '/:matchId/events/:eventId',
  authenticate,
  authorize('SUPER_USER', 'BDS'),
  deleteMatchEvent
);
router.patch('/:matchId/finish', authenticate, authorize('SUPER_USER', 'BDS'), finishMatch);
router.patch('/:matchId/result', authenticate, authorize('SUPER_USER', 'BDS'), updateFinishedMatchResult);

export default router;
