import { prisma } from '../lib/prisma.js';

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

	if (!['DRAFT', 'REGISTRATION'].includes(tournament.status)) {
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

/**
 * GET /api/tournaments/:tournamentId/teams/:teamId/members
 * View the current roster and capacity status of a team.
 */
export async function getTeamRoster(req, res) {
	try {
		const { tournamentId, teamId } = req.params;

		const team = await prisma.team.findFirst({
			where: { id: teamId, tournamentId },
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
		const { userId, intraLogin } = req.body;

		if (!userId && !intraLogin) {
			return res.status(400).json({
				message: 'Provide either userId or intraLogin of the player to add.',
			});
		}

		// 1. Verify captain permissions and tournament state
		const check = await verifyCaptainAndTournament(tournamentId, teamId, req.user.id);
		if (check.error) {
			return res.status(check.error.status).json({ message: check.error.message });
		}
		const { tournament } = check;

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

		// 3. Atomically validate capacity & uniqueness before adding
		const updatedTeam = await prisma.$transaction(async (tx) => {
			const currentCount = await tx.teamMember.count({
				where: { teamId },
			});

			if (currentCount >= tournament.maxPlayersPerTeam) {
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

			await tx.teamMember.create({
				data: {
					role: 'PLAYER',
					tournamentId,
					teamId,
					userId: targetPlayer.id,
				},
			});

			return tx.team.findUnique({
				where: { id: teamId },
				include: {
					members: {
						orderBy: [{ role: 'asc' }, { joinedAt: 'asc' }],
						include: { user: { select: USER_PUBLIC_SELECT } },
					},
				},
			});
		});

		return res.status(201).json({
			message: 'Player added to team roster.',
			rosterCount: updatedTeam.members.length,
			maxPlayersPerTeam: tournament.maxPlayersPerTeam,
			team: updatedTeam,
		});
	} catch (error) {
		if (error.message === 'TEAM_FULL') {
			return res.status(400).json({ message: 'Team roster has reached maximum player capacity.' });
		}
		if (error.message === 'ALREADY_ON_THIS_TEAM') {
			return res.status(409).json({ message: 'Player is already on your team.' });
		}
		if (error.message === 'ALREADY_ON_ANOTHER_TEAM') {
			return res.status(409).json({
				message: 'Player is already registered on another team in this tournament.',
			});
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

		// 1. Verify captain permissions and tournament state
		const check = await verifyCaptainAndTournament(tournamentId, teamId, req.user.id);
		if (check.error) {
			return res.status(check.error.status).json({ message: check.error.message });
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