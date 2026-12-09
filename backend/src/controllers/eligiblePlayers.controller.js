import { prisma } from '../lib/prisma.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * GET /api/tournaments/:tournamentId/eligible-players
 * Returns ACTIVE PLAYER accounts from the tournament's campus who are not yet
 * assigned to any team in the requested tournament (memberships in other
 * tournaments do not disqualify them).
 *
 * Access: SUPER_USER (any tournament), BDS (only tournaments they manage in their campus).
 */
export async function getEligiblePlayers(req, res) {
	try {
		const { tournamentId, teamId } = req.params;

		if (!tournamentId || typeof tournamentId !== 'string' || !UUID_REGEX.test(tournamentId)) {
			return res.status(400).json({
				message: 'Invalid tournament ID.',
			});
		}

		const tournament = await prisma.tournament.findUnique({
			where: { id: tournamentId },
			select: {
				id: true,
				campus: true,
				bdsId: true,
			},
		});

		if (!tournament) {
			return res.status(404).json({
				message: 'Tournament not found.',
			});
		}

		if (teamId) {
			const team = await prisma.team.findFirst({
				where: { id: teamId, tournamentId: tournament.id },
				select: { id: true },
			});
			if (!team) {
				return res.status(404).json({
					message: 'Team not found in this tournament.',
				});
			}
		}

		if (
			req.user.role === 'BDS' &&
			tournament.bdsId !== req.user.id
		) {
			return res.status(403).json({
				message: 'You are not allowed to view eligible players for this tournament.',
			});
		}

		if (req.user.role === 'PLAYER') {
			if (!teamId) {
				return res.status(403).json({
					message: 'Only a team captain can view eligible players for a team.',
				});
			}
			const captainMembership = await prisma.teamMember.findFirst({
				where: {
					tournamentId: tournament.id,
					teamId,
					userId: req.user.id,
					role: 'CAPTAIN',
				},
			});
			if (!captainMembership) {
				return res.status(403).json({
					message: 'Only the designated captain can view eligible players for this team.',
				});
			}
		}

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
