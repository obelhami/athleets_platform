import { prisma } from '../lib/prisma.js';

/**
 * Shared RBAC helper for team-roster & invitation permissions.
 * - SUPER_USER: authorized across all tournaments/teams.
 * - BDS: authorized for tournaments they manage or on their assigned campus.
 * - PLAYER: authorized only if verified CAPTAIN of the target team (or any member for read-only views).
 */
export function canManageTournamentScope(user, tournament) {
	if (!user || !tournament) return false;
	if (user.role === 'SUPER_USER') return true;
	if (user.role === 'BDS') {
		return (
			tournament.bdsId === user.id ||
			(Boolean(user.campus) && tournament.campus === user.campus)
		);
	}
	return false;
}

export async function authorizeTeamRosterAction({
	tournamentId,
	teamId = null,
	user,
	requireCaptainForPlayer = true,
	allowTournamentLevelForOrganizer = false,
	captainOnlyMessage = 'Only the team captain, campus BDS, or SUPER_USER can manage this team roster.',
	organizerScopeMessage = 'You are not authorized to manage teams in this tournament.',
}) {
	if (!user) {
		return { error: { status: 401, message: 'Authentication required.' } };
	}

	const tournament = await prisma.tournament.findUnique({
		where: { id: tournamentId },
	});
	if (!tournament) {
		return { error: { status: 404, message: 'Tournament not found.' } };
	}

	let team = null;
	if (teamId) {
		team = await prisma.team.findFirst({
			where: { id: teamId, tournamentId: tournament.id },
		});
		if (!team) {
			return { error: { status: 404, message: 'Team not found in this tournament.' } };
		}
	} else if (!allowTournamentLevelForOrganizer) {
		return { error: { status: 400, message: 'Team ID is required.' } };
	}

	if (user.role === 'SUPER_USER') {
		return { tournament, team };
	}

	if (user.role === 'BDS') {
		if (!canManageTournamentScope(user, tournament)) {
			return { error: { status: 403, message: organizerScopeMessage } };
		}
		return { tournament, team };
	}

	if (user.role === 'PLAYER') {
		if (!teamId) {
			return { error: { status: 403, message: captainOnlyMessage } };
		}
		const captainMembership = await prisma.teamMember.findFirst({
			where: {
				tournamentId: tournament.id,
				teamId,
				userId: user.id,
				role: 'CAPTAIN',
			},
		});
		if (requireCaptainForPlayer && !captainMembership) {
			return { error: { status: 403, message: captainOnlyMessage } };
		}
		if (!requireCaptainForPlayer) {
			const membership =
				captainMembership ||
				(await prisma.teamMember.findFirst({
					where: { tournamentId: tournament.id, teamId, userId: user.id },
				}));
			if (!membership) {
				return { error: { status: 403, message: 'You are not a member of this team.' } };
			}
		}
		return { tournament, team };
	}

	return { error: { status: 403, message: 'You do not have permission to perform this action.' } };
}
