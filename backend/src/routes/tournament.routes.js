import { Router } from 'express';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';
import { createTournament, createTournamentTeam, assignTeamCaptain } from '../controllers/tournament.controller.js';

const router = Router();

router.post('/', authenticate, authorize('BDS'), createTournament);
router.post('/:tournamentId/teams', authenticate, authorize('BDS'), createTournamentTeam);
router.put('/:tournamentId/teams/:teamId/captain', authenticate, authorize('BDS'), assignTeamCaptain);

export default router;