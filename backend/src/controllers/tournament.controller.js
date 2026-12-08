import { prisma } from '../lib/prisma.js';

const VALID_FORMATS = ['LIGA', 'GROUPS'];
const VALID_DAYS = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'];
const TIME_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

function parseIntegerField(value, fieldName, { min = 0, max = Number.MAX_SAFE_INTEGER, defaultValue } = {}) {
    if (value === undefined || value === null || value === '') {
        if (defaultValue !== undefined) {
            return { value: defaultValue };
        }
        return { error: `${fieldName} is required.` };
    }

    const parsed = Number(value);
    if (!Number.isInteger(parsed) || parsed < min || parsed > max) {
        const rangeText = max < Number.MAX_SAFE_INTEGER
            ? `between ${min} and ${max}`
            : `at least ${min}`;
        return { error: `${fieldName} must be an integer ${rangeText}.` };
    }

    return { value: parsed };
}

/**
 * GET /api/tournaments
 * Lists tournaments scoped by the authenticated user's role.
 */
export async function getTournaments(req, res) {
    try {
        let where = {};

        if (req.user.role === 'BDS') {
            where = req.user.campus
                ? { OR: [{ bdsId: req.user.id }, { campus: req.user.campus }] }
                : { bdsId: req.user.id };
        } else if (req.user.role === 'PLAYER') {
            if (!req.user.campus) {
                return res.status(200).json({ tournaments: [] });
            }
            where = {
                campus: req.user.campus,
                status: { in: ['REGISTRATION', 'ONGOING', 'COMPLETED'] },
            };
        }

        const tournaments = await prisma.tournament.findMany({
            where,
            orderBy: { createdAt: 'desc' },
            include: {
                bds: {
                    select: {
                        id: true,
                        firstName: true,
                        lastName: true,
                        email: true,
                        campus: true,
                    },
                },
                _count: {
                    select: {
                        teams: true,
                        matches: true,
                    },
                },
            },
        });

        return res.status(200).json({ tournaments });
    } catch (error) {
        console.error('Get tournaments error:', error);
        return res.status(500).json({
            message: 'Failed to fetch tournaments.',
        });
    }
}

/**
 * POST /api/tournaments
 * SUPER_USER or BDS creates a new tournament.
 */
export async function createTournament(req, res) {
    try {
        // 1. Check authenticated user
        if (!req.user || !req.user.id) {
            return res.status(401).json({
                message: "Authentication required.",
            });
        }

        // 2. Check permissions
        if (!["BDS", "SUPER_USER"].includes(req.user.role)) {
            return res.status(403).json({
                message: "You are not allowed to create tournaments.",
            });
        }

        // 3. Validate JSON body exists
        if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
            return res.status(400).json({
                message: "Tournament data is required in JSON format.",
            });
        }

        const {
            name,
            campus,
            format,
            teamCount,
            minPlayersPerTeam,
            maxPlayersPerTeam,
            leagueLegs,
            groupCount,
            qualifiersCount,
            bracketLegs,
            startDate,
        } = req.body;

        // 3. Validate name, campus, format, startDate
        const trimmedName = typeof name === 'string' ? name.trim() : '';
        if (!trimmedName || trimmedName.length < 2) {
            return res.status(400).json({
                message: "Tournament name is required (at least 2 characters).",
            });
        }

        const resolvedCampus = req.user.role === 'BDS'
            ? (req.user.campus || '').trim()
            : (typeof campus === 'string' && campus.trim() ? campus.trim() : (req.user.campus || '').trim());

        if (!resolvedCampus) {
            return res.status(400).json({
                message: "Tournament campus is required.",
            });
        }

        if (!format || !VALID_FORMATS.includes(format)) {
            return res.status(400).json({
                message: `format must be one of: ${VALID_FORMATS.join(", ")}`,
            });
        }

        if (!startDate) {
            return res.status(400).json({
                message: "startDate is required.",
            });
        }

        const parsedStartDate = new Date(startDate);
        if (Number.isNaN(parsedStartDate.getTime())) {
            return res.status(400).json({
                message: "startDate must be a valid date.",
            });
        }

        // 4. Validate integer parameters safely
        const teamCountResult = parseIntegerField(teamCount, 'teamCount', { min: 2, max: 128 });
        if (teamCountResult.error) {
            return res.status(400).json({ message: teamCountResult.error });
        }

        const minPlayersResult = parseIntegerField(minPlayersPerTeam, 'minPlayersPerTeam', { min: 1, max: 30, defaultValue: 5 });
        if (minPlayersResult.error) {
            return res.status(400).json({ message: minPlayersResult.error });
        }

        const maxPlayersResult = parseIntegerField(maxPlayersPerTeam, 'maxPlayersPerTeam', {
            min: minPlayersResult.value,
            max: 50,
            defaultValue: Math.max(10, minPlayersResult.value),
        });
        if (maxPlayersResult.error) {
            return res.status(400).json({ message: maxPlayersResult.error });
        }

        const leagueLegsResult = parseIntegerField(leagueLegs, 'leagueLegs', { min: 1, max: 2, defaultValue: 1 });
        if (leagueLegsResult.error) {
            return res.status(400).json({ message: leagueLegsResult.error });
        }

        const bracketLegsResult = parseIntegerField(bracketLegs, 'bracketLegs', { min: 1, max: 2, defaultValue: 1 });
        if (bracketLegsResult.error) {
            return res.status(400).json({ message: bracketLegsResult.error });
        }

        let resolvedGroupCount = null;
        let resolvedQualifiersCount = 0;

        if (format === 'GROUPS') {
            const groupCountResult = parseIntegerField(groupCount, 'groupCount', {
                min: 2,
                max: teamCountResult.value,
            });
            if (groupCountResult.error) {
                return res.status(400).json({ message: groupCountResult.error });
            }

            const qualifiersResult = parseIntegerField(qualifiersCount, 'qualifiersCount', {
                min: 1,
                max: teamCountResult.value,
            });
            if (qualifiersResult.error) {
                return res.status(400).json({ message: qualifiersResult.error });
            }

            resolvedGroupCount = groupCountResult.value;
            resolvedQualifiersCount = qualifiersResult.value;
        } else if (qualifiersCount !== undefined && qualifiersCount !== null && qualifiersCount !== '') {
            const qualifiersResult = parseIntegerField(qualifiersCount, 'qualifiersCount', {
                min: 0,
                max: teamCountResult.value,
                defaultValue: 0,
            });
            if (qualifiersResult.error) {
                return res.status(400).json({ message: qualifiersResult.error });
            }
            resolvedQualifiersCount = qualifiersResult.value;
        }

        // 5. Create tournament
        const tournament = await prisma.tournament.create({
            data: {
                name: trimmedName,
                campus: resolvedCampus,
                format,
                status: "REGISTRATION",
                teamCount: teamCountResult.value,
                minPlayersPerTeam: minPlayersResult.value,
                maxPlayersPerTeam: maxPlayersResult.value,
                leagueLegs: leagueLegsResult.value,
                groupCount: resolvedGroupCount,
                qualifiersCount: resolvedQualifiersCount,
                bracketLegs: bracketLegsResult.value,
                startDate: parsedStartDate,
                bds: {
                    connect: {
                        id: req.user.id,
                    },
                },
            },
            include: {
                bds: {
                    select: {
                        id: true,
                        firstName: true,
                        lastName: true,
                        email: true,
                        campus: true,
                    },
                },
                _count: {
                    select: {
                        teams: true,
                        matches: true,
                    },
                },
            },
        });

        return res.status(201).json({
            message: "Tournament created successfully.",
            tournament,
        });

    } catch (error) {
        console.error("Create tournament error:", error);

        return res.status(500).json({
            message: "Failed to create tournament.",
        });
    }
}

/**
 * POST /api/tournaments/:tournamentId/teams
 * BDS creates a team inside their tournament and optionally assigns its captain in the same request.
 * Body: { name: string, logoUrl?: string, captainUserId?: string }
 */
export async function createTournamentTeam(req, res) {
	try {
		console.log('team ---> ', req.params);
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

		if (!['REGISTRATION'].includes(tournament.status)) {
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

		if (![ 'REGISTRATION'].includes(tournament.status)) {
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

