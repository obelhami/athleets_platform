import { Router } from 'express';
import { addTeamMember, getTeamRoster, removeTeamMember } from '../controllers/team.roster.controller.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';

const router = Router();

router.get('/:tournamentId/teams/:teamId/members', authenticate, getTeamRoster);
router.post('/:tournamentId/teams/:teamId/members', authenticate, authorize('PLAYER'), addTeamMember);
router.delete('/:tournamentId/teams/:teamId/members/:memberUserId',
	authenticate, authorize('PLAYER'), removeTeamMember);

export default router;