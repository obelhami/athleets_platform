import { prisma } from '../lib/prisma.js';
import { authorizeTeamRosterAction } from '../utils/teamAuthorization.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * GET /api/tournaments/:tournamentId/eligible-players
 * GET /api/tournaments/:tournamentId/teams/:teamId/eligible-players
 * Returns ACTIVE PLAYER accounts from the tournament's campus who are not yet
 * assigned to any team in the requested tournament (memberships in other
 * tournaments do not disqualify them).
 *
 * Access: SUPER_USER, authorized BDS, or CAPTAIN of the requested teamId.
 */
export async function getEligiblePlayers(req, res) {
	try {
		const { tournamentId, teamId } = req.params;

		if (!tournamentId || typeof tournamentId !== 'string' || !UUID_REGEX.test(tournamentId)) {
			return res.status(400).json({
				message: 'Invalid tournament ID.',
			});
		}

		if (teamId !== undefined && (typeof teamId !== 'string' || !UUID_REGEX.test(teamId))) {
			return res.status(400).json({
				message: 'Invalid team ID.',
			});
		}

		const authCheck = await authorizeTeamRosterAction({
			tournamentId,
			teamId: teamId || null,
			user: req.user,
			requireCaptainForPlayer: true,
			allowTournamentLevelForOrganizer: !teamId,
			captainOnlyMessage: teamId
				? 'Only the designated captain, campus BDS, or SUPER_USER can view eligible players for this team.'
				: 'You are not allowed to view eligible players for this tournament.',
			organizerScopeMessage: 'You are not allowed to view eligible players for this tournament.',
		});

		if (authCheck.error) {
			return res.status(authCheck.error.status).json({ message: authCheck.error.message });
		}

		const { tournament } = authCheck;

		const players = await prisma.user.findMany({
			where: {
				role: 'PLAYER',
				status: 'ACTIVE',
				campus: tournament.campus,
				teamMemberships: {
					none: {
						tournamentId: tournament.id,
					},
				},
			},
			orderBy: [
				{ firstName: 'asc' },
				{ lastName: 'asc' },
				{ intraLogin: 'asc' },
			],
			select: {
				id: true,
				firstName: true,
				lastName: true,
				intraLogin: true,
				avatarUrl: true,
				campus: true,
			},
		});

		return res.status(200).json({
			tournamentId: tournament.id,
			campus: tournament.campus,
			players,
		});
	} catch (error) {
		console.error('Get eligible players error:', error);
		return res.status(500).json({
			message: 'Failed to fetch eligible players.',
		});
	}
}
