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
	deleteTournament,
	deleteTournamentTeam,
	assignTeamCaptain,
	updateTournament,
	updateTournamentStatus,
	updateTournamentTeam,
	getTeamDeletePreview,
	getTeamLogoAvailability,
} from '../controllers/tournament.controller.js';
import {
	getTeamRoster,
	addTeamMember,
	removeTeamMember,
} from '../controllers/team.roster.controller.js';
import {
	updateTournamentMarket,
	sendTeamInvite,
	getMyInvites,
	respondToInvite,
	cancelTeamInvite,
	getTeamInvites,
} from '../controllers/market.controller.js';
import { getEligiblePlayers } from '../controllers/eligiblePlayers.controller.js';
import {
	generateTournamentFixtures,
	getTournamentStatistics,
} from '../controllers/match.controller.js';

const router = Router();

// Tournament listing & creation
router.get('/', authenticate, getTournaments);
router.post('/', authenticate, authorize('BDS', 'SUPER_USER'), createTournament);
router.get('/logos/availability', authenticate, getTeamLogoAvailability);
router.patch('/:tournamentId', authenticate, authorize('BDS', 'SUPER_USER'), updateTournament);
router.delete('/:tournamentId', authenticate, authorize('BDS', 'SUPER_USER'), deleteTournament);
router.get('/:tournamentId/groups', authenticate, getTournamentGroups);
router.get('/:tournamentId/teams', authenticate, getTournamentTeams);
router.get('/:tournamentId/players', authenticate, getTournamentPlayers);
router.get('/:tournamentId/matches', authenticate, getTournamentMatches);
router.get('/:tournamentId/statistics', authenticate, getTournamentStatistics);
router.post(
	'/:tournamentId/matches/generate',
	authenticate,
	authorize('BDS', 'SUPER_USER'),
	generateTournamentFixtures
);
router.post('/:tournamentId/teams', authenticate, authorize('BDS', 'SUPER_USER'), createTournamentTeam);
router.patch('/:tournamentId/teams/:teamId', authenticate, authorize('BDS', 'SUPER_USER'), updateTournamentTeam);
router.get('/:tournamentId/teams/:teamId/delete-preview', authenticate, authorize('BDS', 'SUPER_USER'), getTeamDeletePreview);
router.delete('/:tournamentId/teams/:teamId', authenticate, authorize('BDS', 'SUPER_USER'), deleteTournamentTeam);
router.put('/:tournamentId/teams/:teamId/captain', authenticate, authorize('BDS', 'SUPER_USER'), assignTeamCaptain);
router.patch('/:tournamentId/status', authenticate, authorize('BDS', 'SUPER_USER'), updateTournamentStatus);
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
router.post(
	'/:tournamentId/teams/:teamId/members',
	authenticate,
	authorize('PLAYER', 'BDS', 'SUPER_USER'),
	addTeamMember
);
router.get(
	'/:tournamentId/teams/:teamId/eligible-players',
	authenticate,
	authorize('PLAYER', 'BDS', 'SUPER_USER'),
	getEligiblePlayers
);
router.post(
	'/:tournamentId/teams/:teamId/invites',
	authenticate,
	authorize('PLAYER', 'BDS', 'SUPER_USER'),
	sendTeamInvite
);
router.get(
	'/:tournamentId/teams/:teamId/invites',
	authenticate,
	authorize('PLAYER', 'BDS', 'SUPER_USER'),
	getTeamInvites
);
router.patch(
	'/invites/:inviteId/cancel',
	authenticate,
	authorize('PLAYER', 'BDS', 'SUPER_USER'),
	cancelTeamInvite
);
router.delete(
	'/:tournamentId/teams/:teamId/members/:memberUserId',
	authenticate,
	authorize('PLAYER', 'BDS', 'SUPER_USER'),
	removeTeamMember
);

export default router;