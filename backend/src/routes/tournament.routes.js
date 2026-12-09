import { Router } from 'express';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';
import {
	getTournaments,
	getTournamentGroups,
	getTournamentTeams,
	getTournamentPlayers,
	getTournamentMatches,
	createTournament,
	createTournamentTeam,
	assignTeamCaptain,
} from '../controllers/tournament.controller.js';
import {
	getTeamRoster,
	removeTeamMember,
} from '../controllers/team.roster.controller.js';
import {
	updateTournamentMarket,
	sendTeamInvite,
	getMyInvites,
	respondToInvite,
} from '../controllers/market.controller.js';
import { getEligiblePlayers } from '../controllers/eligiblePlayers.controller.js';
import { generateTournamentFixtures } from '../controllers/match.controller.js';

const router = Router();

// Tournament listing & creation
router.get('/', authenticate, getTournaments);
router.post('/', authenticate, authorize('BDS', 'SUPER_USER'), createTournament);
router.get('/:tournamentId/groups', authenticate, getTournamentGroups);
router.get('/:tournamentId/teams', authenticate, getTournamentTeams);
router.get('/:tournamentId/players', authenticate, getTournamentPlayers);
router.get('/:tournamentId/matches', authenticate, getTournamentMatches);
router.post(
	'/:tournamentId/matches/generate',
	authenticate,
	authorize('BDS', 'SUPER_USER'),
	generateTournamentFixtures
);
router.post('/:tournamentId/teams', authenticate, authorize('BDS', 'SUPER_USER'), createTournamentTeam);
router.put('/:tournamentId/teams/:teamId/captain', authenticate, authorize('BDS', 'SUPER_USER'), assignTeamCaptain);
router.patch('/:tournamentId/market', authenticate, authorize('BDS', 'SUPER_USER'), updateTournamentMarket);

// Player inbox & invite responses (placed before /:tournamentId parameterized routes)
router.get('/invites/me', authenticate, authorize('PLAYER'), getMyInvites);
router.post('/invites/:inviteId/respond', authenticate, authorize('PLAYER'), respondToInvite);

// Eligible unassigned players for a tournament (SUPER_USER & BDS)
router.get(
	'/:tournamentId/eligible-players',
	authenticate,
	authorize('BDS', 'SUPER_USER'),
	getEligiblePlayers
);

// Roster viewing & Captain invite/kick actions
router.get('/:tournamentId/teams/:teamId/members', authenticate, getTeamRoster);
router.post('/:tournamentId/teams/:teamId/invites', authenticate, authorize('PLAYER'), sendTeamInvite);
router.delete(
	'/:tournamentId/teams/:teamId/members/:memberUserId',
	authenticate,
	authorize('PLAYER'),
	removeTeamMember
);

export default router;