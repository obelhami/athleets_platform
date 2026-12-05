import { Router } from 'express';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';
import { getMyInvites, respondToInvite, sendTeamInvite, updateTournamentMarket } from '../controllers/market.controller.js';

const router = Router();

router.get('/invites/me', authenticate, authorize('PLAYER'), getMyInvites);
router.post('/invites/:inviteId/respond', authenticate, authorize('PLAYER'), respondToInvite);
router.patch('/:tournamentId/market', authenticate, authorize('BDS'), updateTournamentMarket);
router.post('/:tournamentId/teams/:teamId/invites', authenticate, authorize('PLAYER'), sendTeamInvite);

export default router;