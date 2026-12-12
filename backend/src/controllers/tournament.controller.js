import { prisma } from '../lib/prisma.js';
import { formatMatchResponse } from '../utils/fixtureGenerator.js';

const VALID_FORMATS = ['LIGA', 'GROUPS'];
const VALID_DAYS = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'];
const TIME_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const SAFE_PLAYER_SELECT = {
    id: true,
    firstName: true,
    lastName: true,
    intraLogin: true,
    avatarUrl: true,
    campus: true,
};

function validateTournamentIdParam(rawId) {
    if (typeof rawId !== 'string') return null;
    const trimmed = rawId.trim();
    return UUID_REGEX.test(trimmed) ? trimmed : null;
}

async function ensureLeagueGroup(tx, tournamentId) {
    const existingLeagueGroups = await tx.group.findMany({
        where: { tournamentId, name: 'League' },
    });

    let leagueGroup = existingLeagueGroups[0] || null;
    if (!leagueGroup) {
        leagueGroup = await tx.group.create({
            data: { tournamentId, name: 'League' },
        });
    }

    await tx.team.updateMany({
        where: {
            tournamentId,
            OR: [{ groupId: null }, { groupId: { not: leagueGroup.id } }],
        },
        data: { groupId: leagueGroup.id },
    });

    return leagueGroup;
}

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
                status: { in: ['REGISTRATION', 'READY_TO_START', 'ONGOING', 'COMPLETED'] },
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

function canViewTournament(user, tournament) {
    if (!user || !tournament) return false;
    if (user.role === 'SUPER_USER') return true;
    if (user.role === 'BDS') {
        return (
            tournament.bdsId === user.id ||
            (Boolean(user.campus) && tournament.campus === user.campus)
        );
    }
    if (user.role === 'PLAYER') {
        return (
            Boolean(user.campus) &&
            tournament.campus === user.campus &&
            ['REGISTRATION', 'READY_TO_START', 'ONGOING', 'COMPLETED'].includes(tournament.status)
        );
    }
    return false;
}

/**
 * GET /api/tournaments/:tournamentId/groups
 * Lists all groups belonging to a tournament along with their assigned teams and rosters.
 * For LIGA tournaments, returns an empty groups array without fabricating groups.
 */
export async function getTournamentGroups(req, res) {
    try {
        const tournamentId = validateTournamentIdParam(req.params.tournamentId);
        if (!tournamentId) {
            return res.status(400).json({ message: 'Invalid tournament ID.' });
        }

        const tournament = await prisma.tournament.findUnique({
            where: { id: tournamentId },
            select: {
                id: true,
                name: true,
                campus: true,
                format: true,
                status: true,
                bdsId: true,
                groupCount: true,
                minPlayersPerTeam: true,
                maxPlayersPerTeam: true,
            },
        });

        if (!tournament) {
            return res.status(404).json({ message: 'Tournament not found.' });
        }

        if (!canViewTournament(req.user, tournament)) {
            return res.status(403).json({
                message: 'You are not allowed to view groups for this tournament.',
            });
        }

        if (tournament.format === 'LIGA') {
            const leagueGroup = await prisma.$transaction((tx) =>
                ensureLeagueGroup(tx, tournament.id)
            );
            const teams = await prisma.team.findMany({
                where: { tournamentId: tournament.id },
                orderBy: { createdAt: 'asc' },
                include: {
                    members: {
                        orderBy: [{ role: 'asc' }, { joinedAt: 'asc' }],
                        include: { user: { select: SAFE_PLAYER_SELECT } },
                    },
                },
            });
            return res.status(200).json({
                tournamentId: tournament.id,
                format: tournament.format,
                groupCount: 1,
                groups: [{
                    id: leagueGroup.id,
                    name: leagueGroup.name,
                    tournamentId: tournament.id,
                    teams,
                    _count: { teams: teams.length },
                }],
            });
        }

        const groups = await prisma.group.findMany({
            where: { tournamentId: tournament.id },
            orderBy: { name: 'asc' },
            include: {
                _count: {
                    select: {
                        teams: true,
                    },
                },
                teams: {
                    orderBy: { createdAt: 'asc' },
                    include: {
                        members: {
                            orderBy: [
                                { role: 'asc' },
                                { joinedAt: 'asc' },
                            ],
                            select: {
                                id: true,
                                role: true,
                                userId: true,
                                joinedAt: true,
                                user: {
                                    select: SAFE_PLAYER_SELECT,
                                },
                            },
                        },
                    },
                },
            },
        });

        const formattedGroups = groups.map((group) => ({
            id: group.id,
            name: group.name,
            tournamentId: group.tournamentId,
            teamCount: group._count?.teams ?? group.teams.length,
            teams: group.teams.map((team) => ({
                id: team.id,
                name: team.name,
                logoUrl: team.logoUrl,
                tournamentId: team.tournamentId,
                groupId: team.groupId,
                createdAt: team.createdAt,
                rosterCount: team.members.length,
                minPlayersPerTeam: tournament.minPlayersPerTeam,
                maxPlayersPerTeam: tournament.maxPlayersPerTeam,
                isReadyForDraw: team.members.length >= tournament.minPlayersPerTeam,
                members: team.members,
            })),
        }));

        return res.status(200).json({
            tournamentId: tournament.id,
            format: tournament.format,
            groupCount: tournament.groupCount,
            groups: formattedGroups,
        });
    } catch (error) {
        console.error('Get tournament groups error:', error);
        return res.status(500).json({ message: 'Failed to fetch tournament groups.' });
    }
}

/**
 * GET /api/tournaments/:tournamentId/teams
 * Lists all teams belonging to a tournament (single league or group-based) with rosters.
 */
export async function getTournamentTeams(req, res) {
    try {
        const tournamentId = validateTournamentIdParam(req.params.tournamentId);
        if (!tournamentId) {
            return res.status(400).json({ message: 'Invalid tournament ID.' });
        }

        const tournament = await prisma.tournament.findUnique({
            where: { id: tournamentId },
            select: {
                id: true,
                name: true,
                campus: true,
                format: true,
                status: true,
                bdsId: true,
                minPlayersPerTeam: true,
                maxPlayersPerTeam: true,
            },
        });

        if (!tournament) {
            return res.status(404).json({ message: 'Tournament not found.' });
        }

        if (!canViewTournament(req.user, tournament)) {
            return res.status(403).json({
                message: 'You are not allowed to view teams for this tournament.',
            });
        }

        const isLeague = tournament.format === 'LIGA';
        if (isLeague) {
            await prisma.$transaction((tx) => ensureLeagueGroup(tx, tournament.id));
        }

        const teams = await prisma.team.findMany({
            where: { tournamentId: tournament.id },
            orderBy: { createdAt: 'asc' },
            include: {
                group: {
                    select: {
                        id: true,
                        name: true,
                    },
                },
                members: {
                    orderBy: [
                        { role: 'asc' },
                        { joinedAt: 'asc' },
                    ],
                    select: {
                        id: true,
                        role: true,
                        userId: true,
                        joinedAt: true,
                        user: {
                            select: SAFE_PLAYER_SELECT,
                        },
                    },
                },
            },
        });

        const formattedTeams = teams.map((team) => ({
            id: team.id,
            name: team.name,
            logoUrl: team.logoUrl,
            tournamentId: team.tournamentId,
            groupId: team.groupId,
            group: team.group,
            createdAt: team.createdAt,
            rosterCount: team.members.length,
            minPlayersPerTeam: tournament.minPlayersPerTeam,
            maxPlayersPerTeam: tournament.maxPlayersPerTeam,
            isReadyForDraw: team.members.length >= tournament.minPlayersPerTeam,
            members: team.members,
        }));

        return res.status(200).json({
            tournamentId: tournament.id,
            format: tournament.format,
            teams: formattedTeams,
        });
    } catch (error) {
        console.error('Get tournament teams error:', error);
        return res.status(500).json({ message: 'Failed to fetch tournament teams.' });
    }
}

/**
 * GET /api/tournaments/:tournamentId/players
 * Lists confirmed players (TeamMember rows) participating in a specific tournament.
 * Excludes pending invites and unrelated platform users, and deduplicates by user ID.
 */
export async function getTournamentPlayers(req, res) {
    try {
        const tournamentId = validateTournamentIdParam(req.params.tournamentId);
        if (!tournamentId) {
            return res.status(400).json({ message: 'Invalid tournament ID.' });
        }

        const tournament = await prisma.tournament.findUnique({
            where: { id: tournamentId },
            select: {
                id: true,
                campus: true,
                format: true,
                status: true,
                bdsId: true,
            },
        });

        if (!tournament) {
            return res.status(404).json({ message: 'Tournament not found.' });
        }

        if (!canViewTournament(req.user, tournament)) {
            return res.status(403).json({
                message: 'You are not allowed to view players for this tournament.',
            });
        }

        const isLeague = tournament.format === 'LIGA';

        const memberships = await prisma.teamMember.findMany({
            where: { tournamentId: tournament.id },
            orderBy: [
                { team: { name: 'asc' } },
                { role: 'asc' },
                { joinedAt: 'asc' },
            ],
            select: {
                id: true,
                role: true,
                userId: true,
                teamId: true,
                joinedAt: true,
                user: {
                    select: SAFE_PLAYER_SELECT,
                },
                team: {
                    select: {
                        id: true,
                        name: true,
                        groupId: true,
                        group: {
                            select: {
                                id: true,
                                name: true,
                            },
                        },
                    },
                },
            },
        });

        const seenUserIds = new Set();
        const players = [];

        for (const membership of memberships) {
            const playerId = membership.user?.id || membership.userId;
            if (!playerId || seenUserIds.has(playerId)) continue;
            seenUserIds.add(playerId);

            players.push({
                id: playerId,
                memberId: membership.id,
                firstName: membership.user?.firstName || '',
                lastName: membership.user?.lastName || '',
                intraLogin: membership.user?.intraLogin || null,
                avatarUrl: membership.user?.avatarUrl || null,
                campus: membership.user?.campus || null,
                role: membership.role,
                joinedAt: membership.joinedAt,
                teamId: membership.team?.id || membership.teamId,
                teamName: membership.team?.name || '',
                groupId: isLeague ? null : (membership.team?.group?.id || membership.team?.groupId || null),
                groupName: isLeague ? null : (membership.team?.group?.name || null),
            });
        }

        return res.status(200).json({
            tournamentId: tournament.id,
            format: tournament.format,
            players,
        });
    } catch (error) {
        console.error('Get tournament players error:', error);
        return res.status(500).json({ message: 'Failed to fetch tournament players.' });
    }
}

/**
 * GET /api/tournaments/:tournamentId/matches
 * Lists all real matches recorded for a tournament.
 */
export async function getTournamentMatches(req, res) {
    try {
        const tournamentId = validateTournamentIdParam(req.params.tournamentId);
        if (!tournamentId) {
            return res.status(400).json({ message: 'Invalid tournament ID.' });
        }

        const tournament = await prisma.tournament.findUnique({
            where: { id: tournamentId },
            select: {
                id: true,
                campus: true,
                format: true,
                status: true,
                leagueLegs: true,
                groupCount: true,
                bdsId: true,
            },
        });

        if (!tournament) {
            return res.status(404).json({ message: 'Tournament not found.' });
        }

        if (!canViewTournament(req.user, tournament)) {
            return res.status(403).json({
                message: 'You are not allowed to view matches for this tournament.',
            });
        }

        const matches = await prisma.match.findMany({
            where: { tournamentId },
            orderBy: [
                { legNumber: 'asc' },
                { roundNumber: 'asc' },
                { scheduledAt: 'asc' },
                { createdAt: 'asc' },
            ],
            include: {
                homeTeam: {
                    select: {
                        id: true,
                        name: true,
                        logoUrl: true,
                    },
                },
                awayTeam: {
                    select: {
                        id: true,
                        name: true,
                        logoUrl: true,
                    },
                },
                group: {
                    select: {
                        id: true,
                        name: true,
                    },
                },
            },
        });

        return res.status(200).json({
            tournamentId: tournament.id,
            format: tournament.format,
            leagueLegs: tournament.leagueLegs,
            groupCount: tournament.groupCount,
            matches: matches.map(formatMatchResponse),
        });
    } catch (error) {
        console.error('Get tournament matches error:', error);
        return res.status(500).json({ message: 'Failed to fetch tournament matches.' });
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

        if (format === 'LIGA') {
            await prisma.$transaction((tx) => ensureLeagueGroup(tx, tournament.id));
        }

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

function validateLogoUrl(rawLogoUrl) {
	if (rawLogoUrl === undefined || rawLogoUrl === null || rawLogoUrl === '') {
		return { value: null };
	}
	if (typeof rawLogoUrl !== 'string') {
		return { error: 'logoUrl must be a valid HTTPS URL.' };
	}
	const trimmed = rawLogoUrl.trim();
	if (!trimmed) {
		return { value: null };
	}
	if (trimmed.length > 500) {
		return { error: 'logoUrl must not exceed 500 characters.' };
	}
	try {
		const parsed = new URL(trimmed);
		if (parsed.protocol !== 'https:') {
			return { error: 'logoUrl must use the https:// protocol.' };
		}
		return { value: parsed.toString() };
	} catch {
		return { error: 'logoUrl must be a valid https:// URL.' };
	}
}

function getTournamentLockKey(tournamentId) {
	let hash = 0;
	for (let i = 0; i < tournamentId.length; i += 1) {
		hash = (hash * 31 + tournamentId.charCodeAt(i)) | 0;
	}
	return 730000 + Math.abs(hash % 1000000);
}

/**
 * POST /api/tournaments/:tournamentId/teams
 * BDS creates a team inside their tournament and optionally assigns its captain in the same request.
 * Body: { name: string, logoUrl?: string, captainUserId?: string }
 */
export async function createTournamentTeam(req, res) {
	try {
		const tournamentId = validateTournamentIdParam(req.params.tournamentId);
		if (!tournamentId) {
			return res.status(400).json({ message: 'Invalid tournament ID.' });
		}

		const { name, logoUrl = null, captainUserId = null } = req.body || {};

		if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 80) {
			return res.status(400).json({ message: 'Team name must be between 2 and 80 characters.' });
		}

		const logoCheck = validateLogoUrl(logoUrl);
		if (logoCheck.error) {
			return res.status(400).json({ message: logoCheck.error });
		}

		let cleanCaptainId = null;
		if (captainUserId !== null && captainUserId !== undefined && captainUserId !== '') {
			cleanCaptainId = validateTournamentIdParam(captainUserId);
			if (!cleanCaptainId) {
				return res.status(400).json({ message: 'Invalid captainUserId.' });
			}
		}

		const tournament = await prisma.tournament.findUnique({
			where: { id: tournamentId },
		});

		if (!tournament) {
			return res.status(404).json({ message: 'Tournament not found' });
		}

		if (
			req.user.role === 'BDS' &&
			(tournament.bdsId !== req.user.id || tournament.campus !== req.user.campus)
		) {
			return res.status(403).json({ message: 'You can only manage tournaments in your campus' });
		}

		if (!['REGISTRATION'].includes(tournament.status)) {
			return res.status(400).json({ message: 'Cannot add teams once the tournament has started' });
		}

		// Validate captain if provided during team creation
		if (cleanCaptainId) {
			const candidate = await prisma.user.findUnique({ where: { id: cleanCaptainId } });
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
					tournamentId_userId: { tournamentId, userId: cleanCaptainId },
				},
			});
			if (existingMembership) {
				return res.status(409).json({
					message: 'This player is already assigned to a team in this tournament',
				});
			}
		}

		const lockKey = getTournamentLockKey(tournamentId);
		const team = await prisma.$transaction(async (tx) => {
			await tx.$executeRaw`SELECT pg_advisory_xact_lock(${lockKey})`;

			const currentTeamCount = await tx.team.count({ where: { tournamentId } });
			if (currentTeamCount >= tournament.teamCount) {
				throw new Error('TEAM_LIMIT_REACHED');
			}

			let leagueGroupId = null;
			if (tournament.format === 'LIGA') {
				const leagueGroup = await ensureLeagueGroup(tx, tournament.id);
				leagueGroupId = leagueGroup.id;
			}
			const createdTeam = await tx.team.create({
				data: {
					name: name.trim(),
					logoUrl: logoCheck.value,
					tournamentId,
					...(leagueGroupId ? { groupId: leagueGroupId } : {}),
				},
			});

			if (cleanCaptainId) {
				await tx.teamMember.create({
					data: {
						role: 'CAPTAIN',
						tournamentId,
						teamId: createdTeam.id,
						userId: cleanCaptainId,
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
		if (error.message === 'TEAM_LIMIT_REACHED') {
			return res.status(400).json({
				message: 'Maximum team limit reached for this tournament.',
			});
		}
		if (error.code === 'P2002') {
			return res.status(409).json({ message: 'A team with this name already exists in the tournament' });
		}
		console.error('Create team error:', error?.message || error);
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

const ALLOWED_TOURNAMENT_STATUS_TRANSITIONS = {
	REGISTRATION: ['READY_TO_START'],
	READY_TO_START: ['ONGOING'],
	ONGOING: ['COMPLETED'],
	COMPLETED: [],
	CANCELLED: [],
};

const VALID_TOURNAMENT_STATUSES = [
	'REGISTRATION',
	'READY_TO_START',
	'ONGOING',
	'COMPLETED',
	'CANCELLED',
];

const STATUS_TRANSITION_MESSAGES = {
	READY_TO_START: 'Registration is now closed. The tournament is ready to start.',
	ONGOING: 'Tournament started successfully.',
	COMPLETED: 'Tournament marked as completed.',
};

/**
 * PATCH /api/tournaments/:tournamentId/status
 * Transitions a tournament through its lifecycle:
 * REGISTRATION -> READY_TO_START -> ONGOING -> COMPLETED
 * Only SUPER_USER or the tournament's owning campus BDS may update status.
 */
export async function updateTournamentStatus(req, res) {
	try {
		const tournamentId = validateTournamentIdParam(req.params.tournamentId);
		if (!tournamentId) {
			return res.status(400).json({ message: 'Invalid tournament ID.' });
		}

		const nextStatus = typeof req.body?.status === 'string' ? req.body.status.trim().toUpperCase() : '';
		if (!VALID_TOURNAMENT_STATUSES.includes(nextStatus)) {
			return res.status(400).json({
				message: `Invalid tournament status. Expected one of: ${VALID_TOURNAMENT_STATUSES.join(', ')}.`,
			});
		}

		const tournament = await prisma.tournament.findUnique({
			where: { id: tournamentId },
		});

		if (!tournament) {
			return res.status(404).json({ message: 'Tournament not found.' });
		}

		if (req.user.role === 'BDS') {
			if (tournament.bdsId !== req.user.id || tournament.campus !== req.user.campus) {
				return res.status(403).json({
					message: 'You are not authorized to update the status of this tournament.',
				});
			}
		} else if (req.user.role !== 'SUPER_USER') {
			return res.status(403).json({
				message: 'Only BDS or SUPER_USER administrators can update tournament status.',
			});
		}

		if (tournament.status === nextStatus) {
			return res.status(400).json({
				message: `Tournament is already in ${nextStatus} status.`,
			});
		}

		const allowedNext = ALLOWED_TOURNAMENT_STATUS_TRANSITIONS[tournament.status] || [];
		if (!allowedNext.includes(nextStatus)) {
			return res.status(400).json({
				message: `Invalid status transition from ${tournament.status} to ${nextStatus}. Allowed next status: ${
					allowedNext.length > 0 ? allowedNext.join(', ') : 'none'
				}.`,
			});
		}

		const txResult = await prisma.$transaction(async (tx) => {
			const currentTournament = await tx.tournament.findUnique({
				where: { id: tournamentId },
			});

			if (!currentTournament) {
				return { error: { status: 404, body: { message: 'Tournament not found.' } } };
			}

			if (currentTournament.status === nextStatus) {
				return {
					error: {
						status: 400,
						body: { message: `Tournament is already in ${nextStatus} status.` },
					},
				};
			}

			const txAllowedNext = ALLOWED_TOURNAMENT_STATUS_TRANSITIONS[currentTournament.status] || [];
			if (!txAllowedNext.includes(nextStatus)) {
				return {
					error: {
						status: 400,
						body: {
							message: `Invalid status transition from ${currentTournament.status} to ${nextStatus}. Allowed next status: ${
								txAllowedNext.length > 0 ? txAllowedNext.join(', ') : 'none'
							}.`,
						},
					},
				};
			}

			// Enforce exact team count and confirmed roster size before closing registration
			if (currentTournament.status === 'REGISTRATION' && nextStatus === 'READY_TO_START') {
				const teams = await tx.team.findMany({
					where: { tournamentId },
					orderBy: { name: 'asc' },
					select: {
						id: true,
						name: true,
						members: {
							select: { userId: true },
						},
					},
				});

				const expectedTeamCount = currentTournament.teamCount;
				const actualTeamCount = teams.length;
				const teamCountValid = actualTeamCount === expectedTeamCount;

				const minPlayers = Number.isInteger(currentTournament.minPlayersPerTeam)
					? currentTournament.minPlayersPerTeam
					: 5;
				const maxPlayers = Number.isInteger(currentTournament.maxPlayersPerTeam)
					? currentTournament.maxPlayersPerTeam
					: 10;

				const invalidTeams = [];
				for (const team of teams) {
					// Count distinct confirmed TeamMember records only (captain is included once; pending TeamInvites excluded)
					const confirmedPlayerCount = new Set(
						(team.members || []).map((member) => member.userId).filter(Boolean)
					).size;

					if (confirmedPlayerCount < minPlayers || confirmedPlayerCount > maxPlayers) {
						invalidTeams.push({
							teamId: team.id,
							teamName: team.name,
							currentPlayerCount: confirmedPlayerCount,
							minPlayersPerTeam: minPlayers,
							maxPlayersPerTeam: maxPlayers,
							issue: confirmedPlayerCount < minPlayers ? 'TOO_FEW_PLAYERS' : 'TOO_MANY_PLAYERS',
							difference:
								confirmedPlayerCount < minPlayers
									? minPlayers - confirmedPlayerCount
									: confirmedPlayerCount - maxPlayers,
						});
					}
				}

				if (!teamCountValid || invalidTeams.length > 0) {
					let message;
					if (!teamCountValid && invalidTeams.length > 0) {
						message = `Registration cannot be closed: the tournament requires ${expectedTeamCount} teams (currently has ${actualTeamCount}), and ${invalidTeams.length} team${invalidTeams.length === 1 ? '' : 's'} do not meet the ${minPlayers}–${maxPlayers} player roster requirement.`;
					} else if (!teamCountValid) {
						message = `The tournament requires ${expectedTeamCount} teams, but currently has ${actualTeamCount}.`;
					} else {
						message = 'Registration cannot be closed because some teams do not meet the roster requirements.';
					}

					return {
						error: {
							status: 400,
							body: {
								message,
								code: 'REGISTRATION_CLOSE_VALIDATION_FAILED',
								details: {
									expectedTeamCount,
									actualTeamCount,
									teamCountValid,
									minPlayersPerTeam: minPlayers,
									maxPlayersPerTeam: maxPlayers,
									invalidTeams,
								},
							},
						},
					};
				}

				await tx.teamInvite.updateMany({
					where: { tournamentId, status: 'PENDING', marketType: null },
					data: { status: 'EXPIRED' },
				});
			} else if (nextStatus === 'COMPLETED') {
				await tx.teamInvite.updateMany({
					where: { tournamentId, status: 'PENDING' },
					data: { status: 'EXPIRED' },
				});
			}

			const updated = await tx.tournament.update({
				where: { id: tournamentId },
				data: {
					status: nextStatus,
					...(nextStatus === 'COMPLETED'
						? {
								activeMarketType: null,
								marketOpenedAt: null,
								marketClosesAt: null,
							}
						: {}),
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

			return { tournament: updated };
		});

		if (txResult.error) {
			return res.status(txResult.error.status).json(txResult.error.body);
		}

		return res.status(200).json({
			message: STATUS_TRANSITION_MESSAGES[nextStatus] || `Tournament status updated to ${nextStatus}.`,
			tournament: txResult.tournament,
		});
	} catch (error) {
		console.error('Update tournament status error:', error);
		return res.status(500).json({ message: 'Failed to update tournament status.' });
	}
}

