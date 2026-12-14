import { prisma } from '../lib/prisma.js';

export const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const ALLOWED_CAMPUSES = new Set(['Khouribga', 'Benguerir', 'Tetouan', 'Rabat']);
export const PUBLIC_TOURNAMENT_STATUSES = [
	'REGISTRATION',
	'READY_TO_START',
	'ONGOING',
	'COMPLETED',
];

export function isValidUuid(value) {
	if (typeof value !== 'string') return null;
	const trimmed = value.trim();
	return UUID_REGEX.test(trimmed) ? trimmed : null;
}

/**
 * Centralized administrative scope check:
 * - SUPER_USER: authorized globally across all campuses and tournaments.
 * - BDS: authorized across all tournaments belonging strictly to their own campus.
 * - PLAYER/CAPTAIN: never authorized for tournament-level administrative mutations.
 */
export function canManageTournamentScope(user, tournament) {
	if (!user || !tournament) return false;
	if (user.role === 'SUPER_USER') return true;
	if (user.role === 'BDS') {
		return Boolean(user.campus) && tournament.campus === user.campus;
	}
	return false;
}

/**
 * Centralized tournament read-access check:
 * - SUPER_USER: all tournaments (including CANCELLED).
 * - BDS: all tournaments belonging strictly to their own campus.
 * - PLAYER: non-cancelled tournaments belonging strictly to their own campus.
 */
export function canViewTournamentScope(user, tournament) {
	if (!user || !tournament) return false;
	if (user.role === 'SUPER_USER') return true;
	if (user.role === 'BDS') {
		return Boolean(user.campus) && tournament.campus === user.campus;
	}
	if (user.role === 'PLAYER') {
		return (
			Boolean(user.campus) &&
			tournament.campus === user.campus &&
			PUBLIC_TOURNAMENT_STATUSES.includes(tournament.status)
		);
	}
	return false;
}

/**
 * Shared RBAC helper for team-roster & invitation permissions.
 * - SUPER_USER: authorized across all tournaments/teams.
 * - BDS: authorized across all tournaments/teams in their own campus.
 * - PLAYER: authorized only if verified CAPTAIN of the target team (or any member for read-only views).
 */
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

	const cleanTournamentId = isValidUuid(tournamentId);
	if (!cleanTournamentId) {
		return { error: { status: 400, message: 'Invalid tournament ID.' } };
	}

	let cleanTeamId = null;
	if (teamId !== null && teamId !== undefined) {
		cleanTeamId = isValidUuid(teamId);
		if (!cleanTeamId) {
			return { error: { status: 400, message: 'Invalid team ID.' } };
		}
	} else if (!allowTournamentLevelForOrganizer) {
		return { error: { status: 400, message: 'Team ID is required.' } };
	}

	const tournament = await prisma.tournament.findUnique({
		where: { id: cleanTournamentId },
	});
	if (!tournament) {
		return { error: { status: 404, message: 'Tournament not found.' } };
	}

	let team = null;
	if (cleanTeamId) {
		team = await prisma.team.findFirst({
			where: { id: cleanTeamId, tournamentId: tournament.id },
		});
		if (!team) {
			return { error: { status: 404, message: 'Team not found in this tournament.' } };
		}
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
		if (!cleanTeamId) {
			return { error: { status: 403, message: captainOnlyMessage } };
		}
		const captainMembership = await prisma.teamMember.findFirst({
			where: {
				tournamentId: tournament.id,
				teamId: cleanTeamId,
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
					where: { tournamentId: tournament.id, teamId: cleanTeamId, userId: user.id },
				}));
			if (!membership) {
				return { error: { status: 403, message: 'You are not a member of this team.' } };
			}
		}
		return { tournament, team };
	}

	return { error: { status: 403, message: 'You do not have permission to perform this action.' } };
}
