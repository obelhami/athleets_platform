import { prisma } from '../lib/prisma.js';

const VALID_FORMATS = ['LIGA', 'GROUPS_BRACKETS', 'LIGA_BRACKETS'];
const VALID_DAYS = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'];
const TIME_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

/**
 * POST /api/tournaments
 * BDS creates a new tournament scoped to their own campus.
 */
export async function createTournament(req, res) {
	try {
		const {
			name,
			format,
			teamCount,
			minPlayersPerTeam = 5,
			maxPlayersPerTeam = 10,
			leagueLegs = 1,
			groupCount = null,
			qualifiersCount = null,
			bracketLegs = null,
			startDate,
			playDays,
			dailyStartTime,
			dailyEndTime,
			matchDurationMinutes = 40,
			breakBetweenMinutes = 10,
		} = req.body;

		// 1. Validate core required fields
		if (!name || !format || !teamCount || !startDate || !Array.isArray(playDays) || playDays.length === 0) {
			return res.status(400).json({
				message: 'name, format, teamCount, startDate, and playDays are required',
			});
		}

		if (!VALID_FORMATS.includes(format)) {
			return res.status(400).json({ message: `format must be one of: ${VALID_FORMATS.join(', ')}` });
		}

		const parsedTeamCount = Number(teamCount);
		if (!Number.isInteger(parsedTeamCount) || parsedTeamCount < 2) {
			return res.status(400).json({ message: 'teamCount must be an integer of at least 2' });
		}

		if (![1, 2].includes(Number(leagueLegs))) {
			return res.status(400).json({ message: 'leagueLegs must be 1 or 2' });
		}

		// 2. Format-specific validations
		if (format === 'GROUPS_BRACKETS') {
			const parsedGroups = Number(groupCount);
			const parsedQualifiers = Number(qualifiersCount);
			if (!parsedGroups || parsedGroups < 2 || parsedTeamCount % parsedGroups !== 0) {
				return res.status(400).json({
					message: 'GROUPS_BRACKETS requires groupCount >= 2 that divides teamCount evenly',
				});
			}
			if (!parsedQualifiers || parsedQualifiers < 2 || (parsedQualifiers & (parsedQualifiers - 1)) !== 0) {
				return res.status(400).json({
					message: 'qualifiersCount must be a power of 2 (e.g., 4, 8, 16)',
				});
			}
			if (![1, 2].includes(Number(bracketLegs))) {
				return res.status(400).json({ message: 'bracketLegs must be 1 or 2' });
			}
		}

		if (format === 'LIGA_BRACKETS') {
			const parsedQualifiers = Number(qualifiersCount);
			if (
				!parsedQualifiers ||
				parsedQualifiers < 2 ||
				parsedQualifiers > parsedTeamCount ||
				(parsedQualifiers & (parsedQualifiers - 1)) !== 0
			) {
				return res.status(400).json({
					message: 'LIGA_BRACKETS requires qualifiersCount to be a power of 2 <= teamCount',
				});
			}
			if (![1, 2].includes(Number(bracketLegs))) {
				return res.status(400).json({ message: 'bracketLegs must be 1 or 2' });
			}
		}

		// 3. Schedule & time-slot validations
		const normalizedDays = [...new Set(playDays.map((d) => String(d).trim().toUpperCase()))];
		if (!normalizedDays.every((d) => VALID_DAYS.includes(d))) {
			return res.status(400).json({ message: 'playDays contains an invalid weekday name' });
		}

		if (!TIME_REGEX.test(dailyStartTime) || !TIME_REGEX.test(dailyEndTime) || dailyStartTime >= dailyEndTime) {
			return res.status(400).json({
				message: 'dailyStartTime and dailyEndTime must be valid HH:mm strings with start < end',
			});
		}

		const parsedStartDate = new Date(startDate);
		if (Number.isNaN(parsedStartDate.getTime())) {
			return res.status(400).json({ message: 'Invalid startDate' });
		}

		// 4. Create tournament bound to the authenticated BDS and their campus
		const tournament = await prisma.tournament.create({
			data: {
				name: name.trim(),
				campus: req.user.campus,
				format,
				status: 'DRAFT',
				teamCount: parsedTeamCount,
				minPlayersPerTeam: Number(minPlayersPerTeam),
				maxPlayersPerTeam: Number(maxPlayersPerTeam),
				leagueLegs: Number(leagueLegs),
				groupCount: format === 'GROUPS_BRACKETS' ? Number(groupCount) : null,
				qualifiersCount: format === 'LIGA' ? null : Number(qualifiersCount),
				bracketLegs: format === 'LIGA' ? null : Number(bracketLegs),
				startDate: parsedStartDate,
				playDays: normalizedDays,
				dailyStartTime,
				dailyEndTime,
				matchDurationMinutes: Number(matchDurationMinutes),
				breakBetweenMinutes: Number(breakBetweenMinutes),
				bdsId: req.user.id,
			},
		});

		return res.status(201).json({
			message: 'Tournament created successfully',
			tournament,
		});
	} catch (error) {
		console.error('Create tournament error:', error);
		return res.status(500).json({ message: 'Internal server error' });
	}
}

/**
 * POST /api/tournaments/:tournamentId/teams
 * BDS creates a team inside their tournament and optionally assigns its captain in the same request.
 * Body: { name: string, logoUrl?: string, captainUserId?: string }
 */
export async function createTournamentTeam(req, res) {
	try {
		const { tournamentId } = req.params;
		const { name, logoUrl = null, captainUserId = null } = req.body;

		if (!name || !name.trim()) {
			return res.status(400).json({ message: 'Team name is required' });
		}

		const tournament = await prisma.tournament.findUnique({
			where: { id: tournamentId },
			include: { _count: { select: { teams: true } } },
		});

		if (!tournament) {
			return res.status(404).json({ message: 'Tournament not found' });
		}

		if (tournament.bdsId !== req.user.id || tournament.campus !== req.user.campus) {
			return res.status(403).json({ message: 'You can only manage tournaments in your campus' });
		}

		if (!['DRAFT', 'REGISTRATION'].includes(tournament.status)) {
			return res.status(400).json({ message: 'Cannot add teams once the tournament has started' });
		}

		if (tournament._count.teams >= tournament.teamCount) {
			return res.status(400).json({
				message: `Maximum team limit (${tournament.teamCount}) reached for this tournament`,
			});
		}

		// Validate captain if provided during team creation
		if (captainUserId) {
			const candidate = await prisma.user.findUnique({ where: { id: captainUserId } });
			if (!candidate || candidate.role !== 'PLAYER' || candidate.status !== 'ACTIVE') {
				return res.status(404).json({ message: 'Captain candidate not found or inactive' });
			}
			if (candidate.campus !== tournament.campus) {
				return res.status(403).json({
					message: `Captain must belong to campus ${tournament.campus}`,
				});
			}

			const existingMembership = await prisma.teamMember.findUnique({
				where: {
					tournamentId_userId: { tournamentId, userId: captainUserId },
				},
			});
			if (existingMembership) {
				return res.status(409).json({
					message: 'This player is already assigned to a team in this tournament',
				});
			}
		}

		const team = await prisma.$transaction(async (tx) => {
			const createdTeam = await tx.team.create({
				data: {
					name: name.trim(),
					logoUrl,
					tournamentId,
				},
			});

			if (captainUserId) {
				await tx.teamMember.create({
					data: {
						role: 'CAPTAIN',
						tournamentId,
						teamId: createdTeam.id,
						userId: captainUserId,
					},
				});
			}

			return tx.team.findUnique({
				where: { id: createdTeam.id },
				include: {
					members: {
						include: {
							user: {
								select: {
									id: true,
									firstName: true,
									lastName: true,
									intraLogin: true,
									email: true,
									avatarUrl: true,
								},
							},
						},
					},
				},
			});
		});

		return res.status(201).json({
			message: 'Team created successfully',
			team,
		});
	} catch (error) {
		if (error.code === 'P2002') {
			return res.status(409).json({ message: 'A team with this name already exists in the tournament' });
		}
		console.error('Create team error:', error);
		return res.status(500).json({ message: 'Internal server error' });
	}
}

/**
 * PUT /api/tournaments/:tournamentId/teams/:teamId/captain
 * BDS assigns or replaces the captain of a specific team in their tournament.
 * Body: { userId: string }
 */
export async function assignTeamCaptain(req, res) {
	try {
		const { tournamentId, teamId } = req.params;
		const { userId } = req.body;

		if (!userId) {
			return res.status(400).json({ message: 'userId is required' });
		}

		// 1. Verify tournament ownership and status
		const tournament = await prisma.tournament.findUnique({
			where: { id: tournamentId },
		});

		if (!tournament) {
			return res.status(404).json({ message: 'Tournament not found' });
		}

		if (tournament.bdsId !== req.user.id || tournament.campus !== req.user.campus) {
			return res.status(403).json({ message: 'You can only manage tournaments in your campus' });
		}

		if (!['DRAFT', 'REGISTRATION'].includes(tournament.status)) {
			return res.status(400).json({ message: 'Cannot change captain once the tournament is ongoing' });
		}

		// 2. Verify team belongs to this tournament
		const team = await prisma.team.findFirst({
			where: { id: teamId, tournamentId },
		});

		if (!team) {
			return res.status(404).json({ message: 'Team not found in this tournament' });
		}

		// 3. Verify target player belongs to the same campus
		const player = await prisma.user.findUnique({ where: { id: userId } });

		if (!player || player.role !== 'PLAYER' || player.status !== 'ACTIVE') {
			return res.status(404).json({ message: 'Player not found or inactive' });
		}

		if (player.campus !== tournament.campus) {
			return res.status(403).json({
				message: `Player must belong to campus ${tournament.campus}`,
			});
		}

		// 4. Ensure player isn't already on a DIFFERENT team in this tournament
		const existingMembership = await prisma.teamMember.findUnique({
			where: {
				tournamentId_userId: { tournamentId, userId },
			},
		});

		if (existingMembership && existingMembership.teamId !== teamId) {
			return res.status(409).json({
				message: 'This player is already registered on another team in this tournament',
			});
		}

		// 5. Atomically demote any previous captain on this team and promote/add the new captain
		const updatedTeam = await prisma.$transaction(async (tx) => {
			await tx.teamMember.updateMany({
				where: { teamId, role: 'CAPTAIN' },
				data: { role: 'PLAYER' },
			});

			if (existingMembership) {
				await tx.teamMember.update({
					where: { id: existingMembership.id },
					data: { role: 'CAPTAIN' },
				});
			} else {
				const currentRosterCount = await tx.teamMember.count({ where: { teamId } });
				if (currentRosterCount >= tournament.maxPlayersPerTeam) {
					throw new Error('TEAM_FULL');
				}

				await tx.teamMember.create({
					data: {
						role: 'CAPTAIN',
						tournamentId,
						teamId,
						userId,
					},
				});
			}

			return tx.team.findUnique({
				where: { id: teamId },
				include: {
					members: {
						include: {
							user: {
								select: {
									id: true,
									firstName: true,
									lastName: true,
									intraLogin: true,
									email: true,
									avatarUrl: true,
								},
							},
						},
					},
				},
			});
		});

		return res.status(200).json({
			message: 'Team captain assigned successfully',
			team: updatedTeam,
		});
	} catch (error) {
		if (error.message === 'TEAM_FULL') {
			return res.status(400).json({ message: 'Team roster is already at maximum capacity' });
		}
		console.error('Assign captain error:', error);
		return res.status(500).json({ message: 'Internal server error' });
	}
}