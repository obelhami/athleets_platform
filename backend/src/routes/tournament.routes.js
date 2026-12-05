import { Router } from 'express';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';
import { createTournament, createTournamentTeam, assignTeamCaptain } from '../controllers/tournament.controller.js';

const router = Router();

router.post('/create', authenticate, authorize('SUPER_USER', 'BDS'), createTournament);
router.post('/:tournamentId/teams', authenticate, authorize('SUPER_USER', 'BDS'), createTournamentTeam);
router.put('/:tournamentId/teams/:teamId/captain', authenticate, authorize('SUPER_USER', 'BDS'), assignTeamCaptain);

export default router;