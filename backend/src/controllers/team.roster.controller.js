import { prisma } from '../lib/prisma.js';
import { getActiveMarketSession } from '../services/marketSessionService.js';

const USER_PUBLIC_SELECT = {
	id: true,
	firstName: true,
	lastName: true,
	intraLogin: true,
	email: true,
	avatarUrl: true,
	campus: true,
};

/**
	* Helper: Verifies the tournament exists, is open for roster edits,
	* and that `captainUserId` is the CAPTAIN of `teamId` in `tournamentId`.
*/
async function verifyCaptainAndTournament(tournamentId, teamId, captainUserId) {
	const tournament = await prisma.tournament.findUnique({
		where: { id: tournamentId },
	});

	if (!tournament) {
		return { error: { status: 404, message: 'Tournament not found.' } };
	}

	if (![ 'REGISTRATION'].includes(tournament.status)) {
		return {
			error: {
				status: 400,
				message: 'Roster changes are locked once the tournament has started.',
			},
		};
	}

	const team = await prisma.team.findFirst({
		where: { id: teamId, tournamentId },
	});

	if (!team) {
		return { error: { status: 404, message: 'Team not found in this tournament.' } };
	}

	const captainMembership = await prisma.teamMember.findFirst({
		where: {
			tournamentId,
			teamId,
			userId: captainUserId,
			role: 'CAPTAIN',
		},
	});

	if (!captainMembership) {
		return {
			error: {
				status: 403,
				message: 'Only the designated captain of this team can manage its roster.',
			},
		};
	}

	return { tournament, team };
}

async function verifyRosterManager(tournamentId, teamId, user, reqActionRequiresCaptain = false) {
	const tournament = await prisma.tournament.findUnique({
		where: { id: tournamentId },
	});

	if (!tournament) {
		return { error: { status: 404, message: 'Tournament not found.' } };
	}

	const team = await prisma.team.findFirst({
		where: { id: teamId, tournamentId },
	});

	if (!team) {
		return { error: { status: 404, message: 'Team not found in this tournament.' } };
	}

	if (user.role === 'SUPER_USER') {
		return { tournament, team };
	}

	if (user.role === 'BDS') {
		if (tournament.bdsId !== user.id) {
			return { error: { status: 403, message: 'You are not authorized to manage teams in this tournament.' } };
		}
		return { tournament, team };
	}

	if (user.role === 'PLAYER') {
		const captainMembership = await prisma.teamMember.findFirst({
			where: {
				tournamentId,
				teamId,
				userId: user.id,
				role: 'CAPTAIN',
			},
		});
		if (reqActionRequiresCaptain && !captainMembership) {
			return { error: { status: 403, message: 'Only the designated captain of this team can manage its roster.' } };
		}
		if (!reqActionRequiresCaptain) {
			const membership = captainMembership || await prisma.teamMember.findFirst({
				where: { tournamentId, teamId, userId: user.id },
			});
			if (!membership) {
				return { error: { status: 403, message: 'You are not a member of this team.' } };
			}
		}
		return { tournament, team };
	}

	return { error: { status: 403, message: 'You do not have permission to manage this roster.' } };
}

/**
 * GET /api/tournaments/:tournamentId/teams/:teamId/members
 * View the current roster and capacity status of a team.
 */
export async function getTeamRoster(req, res) {
	try {
		const { tournamentId, teamId } = req.params;
		const check = await verifyRosterManager(tournamentId, teamId, req.user);
		if (check.error) {
			return res.status(check.error.status).json({ message: check.error.message });
		}
		const { team: authorizedTeam } = check;

		const team = await prisma.team.findFirst({
			where: { id: authorizedTeam.id, tournamentId },
			include: {
				tournament: {
					select: {
						id: true,
						name: true,
						campus: true,
						status: true,
						minPlayersPerTeam: true,
						maxPlayersPerTeam: true,
					},
				},
				members: {
					orderBy: [
						{ role: 'asc' }, // CAPTAIN first, then PLAYER
						{ joinedAt: 'asc' },
					],
					include: {
						user: { select: USER_PUBLIC_SELECT },
					},
				},
			},
		});

		if (!team) {
			return res.status(404).json({ message: 'Team not found in this tournament.' });
		}

		return res.status(200).json({
			team: {
				id: team.id,
				name: team.name,
				logoUrl: team.logoUrl,
				rosterCount: team.members.length,
				minPlayersPerTeam: team.tournament.minPlayersPerTeam,
				maxPlayersPerTeam: team.tournament.maxPlayersPerTeam,
				isReadyForDraw: team.members.length >= team.tournament.minPlayersPerTeam,
				members: team.members,
			},
		});
	} catch (error) {
		console.error('Get team roster error:', error);
		return res.status(500).json({ message: 'Internal server error' });
	}
}

/**
 * POST /api/tournaments/:tournamentId/teams/:teamId/members
 * Captain adds a player from the same campus to their tournament team.
 * Body: { userId?: string, intraLogin?: string }
 */
export async function addTeamMember(req, res) {
	try {
		const { tournamentId, teamId } = req.params;
		const { userId, intraLogin } = req.body || {};

		if (!userId && !intraLogin) {
			return res.status(400).json({
				message: 'Provide either userId or intraLogin of the player to invite.',
			});
		}

		if (userId !== undefined && typeof userId !== 'string') {
			return res.status(400).json({ message: 'userId must be a valid string.' });
		}
		if (intraLogin !== undefined && typeof intraLogin !== 'string') {
			return res.status(400).json({ message: 'intraLogin must be a valid string.' });
		}

		// 1. Verify role and tournament scope
		const check = await verifyRosterManager(tournamentId, teamId, req.user, true);
		if (check.error) {
			return res.status(check.error.status).json({ message: check.error.message });
		}
		const { tournament } = check;
		if (tournament.status === 'COMPLETED' || tournament.status === 'CANCELLED') {
			return res.status(400).json({
				message: 'Roster changes are closed because this tournament has ended.',
			});
		}

		if (tournament.status !== 'REGISTRATION') {
			const { active: activeMarketSession } = await getActiveMarketSession(tournament.id);
			const hasLegacyOngoingMarket =
				tournament.status === 'ONGOING' &&
				Boolean(tournament.activeMarketType) &&
				(!tournament.marketClosesAt || new Date() <= new Date(tournament.marketClosesAt));

			if (!activeMarketSession && !hasLegacyOngoingMarket) {
				return res.status(400).json({
					message: 'Roster changes are closed while registration and the tournament market are closed.',
				});
			}
		}

		// 2. Locate target player by ID or 42 intraLogin
		const targetPlayer = userId
			? await prisma.user.findUnique({ where: { id: userId } })
			: await prisma.user.findUnique({ where: { intraLogin: intraLogin.trim().toLowerCase() } });

		if (!targetPlayer || targetPlayer.role !== 'PLAYER' || targetPlayer.status !== 'ACTIVE') {
			return res.status(404).json({ message: 'Player not found or inactive.' });
		}

		if (targetPlayer.campus !== tournament.campus) {
			return res.status(403).json({
				message: `Player must belong to campus ${tournament.campus}.`,
			});
		}

		// 3. Validate team capacity, confirmed membership, and pending invitation uniqueness
		const invite = await prisma.$transaction(async (tx) => {
			const currentRosterCount = await tx.teamMember.count({ where: { teamId } });
			if (currentRosterCount >= tournament.maxPlayersPerTeam) {
				throw new Error('TEAM_FULL');
			}

			const existingMembership = await tx.teamMember.findUnique({
				where: {
					tournamentId_userId: {
						tournamentId,
						userId: targetPlayer.id,
					},
				},
			});

			if (existingMembership) {
				if (existingMembership.teamId === teamId) {
					throw new Error('ALREADY_ON_THIS_TEAM');
				}
				throw new Error('ALREADY_ON_ANOTHER_TEAM');
			}

			const pendingInvite = await tx.teamInvite.findFirst({
				where: {
					tournamentId,
					teamId,
					userId: targetPlayer.id,
					status: 'PENDING',
				},
			});
			if (pendingInvite) {
				throw new Error('PENDING_INVITE');
			}

			return tx.teamInvite.create({
				data: {
					tournamentId,
					teamId,
					invitedById: req.user.id,
					userId: targetPlayer.id,
				},
				include: {
					team: { select: { id: true, name: true, logoUrl: true } },
					user: { select: { id: true, firstName: true, lastName: true, intraLogin: true } },
					invitedBy: { select: { id: true, firstName: true, lastName: true, intraLogin: true } },
				},
			});
		});

		return res.status(201).json({
			message: 'Invitation sent successfully.',
			invite,
		});
	} catch (error) {
		if (error.message === 'TEAM_FULL') {
			return res.status(400).json({ message: 'Your team has already reached maximum player capacity.' });
		}
		if (error.message === 'ALREADY_ON_THIS_TEAM') {
			return res.status(409).json({ message: 'Player is already on your team.' });
		}
		if (error.message === 'ALREADY_ON_ANOTHER_TEAM') {
			return res.status(409).json({
				message: 'Player is already registered on another team in this tournament.',
			});
		}
		if (error.message === 'PENDING_INVITE') {
			return res.status(409).json({ message: 'A pending invitation already exists for this player.' });
		}
		if (error.code === 'P2002') {
			return res.status(409).json({
				message: 'Player is already registered in this tournament.',
			});
		}
		console.error('Add team member error:', error);
		return res.status(500).json({ message: 'Internal server error' });
	}
}

/**
 * DELETE /api/tournaments/:tournamentId/teams/:teamId/members/:memberUserId
 * Captain removes a player from their tournament team (cannot remove themselves).
 */
export async function removeTeamMember(req, res) {
	try {
		const { tournamentId, teamId, memberUserId } = req.params;

		// 1. Verify role and tournament scope
		const check = await verifyRosterManager(tournamentId, teamId, req.user, true);
		if (check.error) {
			return res.status(check.error.status).json({ message: check.error.message });
		}
		const { tournament } = check;
		if (tournament.status !== 'REGISTRATION') {
			return res.status(400).json({
				message: 'Roster changes are locked once the tournament has started.',
			});
		}

		// 2. Prevent captain from removing themselves (only BDS can reassign captain)
		if (memberUserId === req.user.id) {
			return res.status(400).json({
				message: 'Captains cannot remove themselves from the team. Ask the BDS to reassign captaincy first.',
			});
		}

		// 3. Ensure target member exists on this exact team
		const membership = await prisma.teamMember.findFirst({
			where: {
				tournamentId,
				teamId,
				userId: memberUserId,
			},
		});

		if (!membership) {
			return res.status(404).json({ message: 'Player is not a member of this team.' });
		}

		if (membership.role === 'CAPTAIN') {
			return res.status(403).json({ message: 'Cannot remove a team captain.' });
		}

		await prisma.teamMember.delete({
			where: { id: membership.id },
		});

		const updatedTeam = await prisma.team.findUnique({
			where: { id: teamId },
			include: {
				members: {
					orderBy: [{ role: 'asc' }, { joinedAt: 'asc' }],
					include: { user: { select: USER_PUBLIC_SELECT } },
				},
			},
		});

		return res.status(200).json({
			message: 'Player removed from team roster.',
			rosterCount: updatedTeam.members.length,
			team: updatedTeam,
		});
	} catch (error) {
		console.error('Remove team member error:', error);
		return res.status(500).json({ message: 'Internal server error' });
	}
}