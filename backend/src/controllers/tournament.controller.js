import { prisma } from '../lib/prisma.js';
import { formatMatchResponse } from '../utils/fixtureGenerator.js';
import {
    ALLOWED_CAMPUSES,
    PUBLIC_TOURNAMENT_STATUSES,
    canManageTournamentScope,
    canViewTournamentScope,
    isValidUuid,
} from '../utils/teamAuthorization.js';

const VALID_FORMATS = ['LIGA', 'GROUPS'];
const VALID_DAYS = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'];
const TIME_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

const SAFE_PLAYER_SELECT = {
    id: true,
    firstName: true,
    lastName: true,
    intraLogin: true,
    avatarUrl: true,
    campus: true,
};

function validateTournamentIdParam(rawId) {
    return isValidUuid(rawId);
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
            if (!req.user.campus) {
                return res.status(200).json({ tournaments: [] });
            }
            where = { campus: req.user.campus };
        } else if (req.user.role === 'PLAYER') {
            if (!req.user.campus) {
                return res.status(200).json({ tournaments: [] });
            }
            where = {
                campus: req.user.campus,
                status: { in: ['REGISTRATION', 'READY_TO_START', 'ONGOING', 'COMPLETED'] },
            };
        }

        const isPlayer = req.user.role === 'PLAYER';
        const tournaments = await prisma.tournament.findMany({
            where,
            orderBy: { createdAt: 'desc' },
            include: {
                bds: {
                    select: {
                        id: true,
                        firstName: true,
                        lastName: true,
                        ...(isPlayer ? {} : { email: true }),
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

function canManageCampusTournament(user, tournament) {
    return canManageTournamentScope(user, tournament);
}

function canViewTournament(user, tournament) {
    return canViewTournamentScope(user, tournament);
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
                        logoUrl: true,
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
                teamLogoUrl: membership.team?.logoUrl || null,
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
        if (!trimmedName || trimmedName.length < 2 || trimmedName.length > 100) {
            return res.status(400).json({
                message: "Tournament name must be between 2 and 100 characters.",
            });
        }

        if (
            req.user.role === 'BDS' &&
            typeof campus === 'string' &&
            campus.trim() &&
            campus.trim() !== (req.user.campus || '').trim()
        ) {
            return res.status(403).json({
                message: "BDS accounts can only create tournaments for their assigned campus.",
            });
        }

        const resolvedCampus = req.user.role === 'BDS'
            ? (req.user.campus || '').trim()
            : (typeof campus === 'string' && campus.trim() ? campus.trim() : (req.user.campus || '').trim());

        if (!resolvedCampus || !ALLOWED_CAMPUSES.has(resolvedCampus)) {
            return res.status(400).json({
                message: "Please select a valid 1337 campus.",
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

const CURATED_TEAM_LOGO_PATH_REGEX = /^\/team-logos\/[a-z0-9-]+\.svg$/;

function validateLogoUrl(rawLogoUrl) {
	if (rawLogoUrl === undefined || rawLogoUrl === null || rawLogoUrl === '') {
		return { value: null };
	}
	if (typeof rawLogoUrl !== 'string') {
		return { error: 'logoUrl must be a valid club logo asset or HTTPS URL.' };
	}
	const trimmed = rawLogoUrl.trim();
	if (!trimmed) {
		return { value: null };
	}
	if (trimmed.length > 500) {
		return { error: 'logoUrl must not exceed 500 characters.' };
	}
	if (CURATED_TEAM_LOGO_PATH_REGEX.test(trimmed)) {
		return { value: trimmed };
	}
	try {
		const parsed = new URL(trimmed);
		if (parsed.protocol !== 'https:') {
			return { error: 'logoUrl must use a library crest or the https:// protocol.' };
		}
		return { value: parsed.toString() };
	} catch {
		return { error: 'logoUrl must be a valid club crest or https:// URL.' };
	}
}

class LogoTakenError extends Error {
	constructor(owner) {
		const ownerLabel = owner?.name
			? `"${owner.name}"${owner.tournament?.name ? ` (${owner.tournament.name})` : ''}`
			: 'another team';
		super(`This club logo is already taken by ${ownerLabel}. Please select a different crest.`);
		this.code = 'LOGO_ALREADY_TAKEN';
		this.takenBy = owner
			? {
				teamId: owner.id,
				teamName: owner.name,
				tournamentId: owner.tournamentId,
				tournamentName: owner.tournament?.name || '',
			}
			: null;
	}
}

function getLogoLockKey(tournamentId, logoUrl) {
	const keyStr = `${tournamentId}:${logoUrl}`;
	let hash = 0;
	for (let i = 0; i < keyStr.length; i += 1) {
		hash = (hash * 33 + keyStr.charCodeAt(i)) | 0;
	}
	return 8400000 + Math.abs(hash % 1000000);
}

async function assertLogoAvailableOrLock(tx, tournamentId, logoUrl, excludeTeamId = null) {
	if (!logoUrl) return;
	await tx.$executeRaw`SELECT pg_advisory_xact_lock(${getLogoLockKey(tournamentId, logoUrl)})`;
	const existing = await tx.team.findFirst({
		where: {
			tournamentId,
			logoUrl,
			...(excludeTeamId ? { id: { not: excludeTeamId } } : {}),
		},
		select: {
			id: true,
			name: true,
			tournamentId: true,
			tournament: { select: { name: true } },
		},
	});
	if (existing) {
		throw new LogoTakenError(existing);
	}
}

/**
 * GET /api/tournaments/logos/availability?tournamentId=<uuid>
 * Returns reserved club logos scoped strictly to the requested tournament.
 */
export async function getTeamLogoAvailability(req, res) {
	try {
		const rawTournamentId = req.query?.tournamentId;
		let where = { logoUrl: { not: null } };

		if (rawTournamentId) {
			const cleanTournamentId = validateTournamentIdParam(String(rawTournamentId));
			if (!cleanTournamentId) {
				return res.status(400).json({ message: 'Invalid tournamentId filter.' });
			}

			const tournament = await prisma.tournament.findUnique({
				where: { id: cleanTournamentId },
				select: { id: true, campus: true, status: true, bdsId: true },
			});
			if (!tournament) {
				return res.status(404).json({ message: 'Tournament not found.' });
			}
			if (!canViewTournament(req.user, tournament)) {
				return res.status(403).json({
					message: 'You are not allowed to view logo availability for this tournament.',
				});
			}
			where = { tournamentId: cleanTournamentId, logoUrl: { not: null } };
		} else if (req.user.role === 'BDS') {
			if (!req.user.campus) {
				return res.status(200).json({ takenLogos: [] });
			}
			where = {
				logoUrl: { not: null },
				tournament: { campus: req.user.campus },
			};
		} else if (req.user.role === 'PLAYER') {
			if (!req.user.campus) {
				return res.status(200).json({ takenLogos: [] });
			}
			where = {
				logoUrl: { not: null },
				tournament: {
					campus: req.user.campus,
					status: { in: PUBLIC_TOURNAMENT_STATUSES },
				},
			};
		}

		const teams = await prisma.team.findMany({
			where,
			orderBy: { createdAt: 'asc' },
			select: {
				id: true,
				name: true,
				logoUrl: true,
				tournamentId: true,
				tournament: {
					select: {
						name: true,
					},
				},
			},
		});

		return res.status(200).json({
			takenLogos: teams.map((t) => ({
				logoUrl: t.logoUrl,
				teamId: t.id,
				teamName: t.name,
				tournamentId: t.tournamentId,
				tournamentName: t.tournament?.name || '',
			})),
		});
	} catch (error) {
		console.error('Get team logo availability error:', error);
		return res.status(500).json({ message: 'Failed to load club logo availability.' });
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

		if (!canManageCampusTournament(req.user, tournament)) {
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

			if (logoCheck.value) {
				await assertLogoAvailableOrLock(tx, tournamentId, logoCheck.value);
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
		if (error instanceof LogoTakenError) {
			return res.status(409).json({
				code: error.code,
				message: error.message,
				...(error.takenBy ? { takenBy: error.takenBy } : {}),
			});
		}
		if (error.message === 'TEAM_LIMIT_REACHED') {
			return res.status(400).json({
				message: 'Maximum team limit reached for this tournament.',
			});
		}
		if (error.code === 'P2002') {
			if (req.body?.logoUrl) {
				const trimmedLogo = String(req.body.logoUrl).trim();
				const owner = trimmedLogo
					? await prisma.team.findFirst({
						where: { tournamentId: req.params.tournamentId, logoUrl: trimmedLogo },
						select: { id: true, name: true, tournamentId: true, tournament: { select: { name: true } } },
					}).catch(() => null)
					: null;
				if (owner) {
					const errPayload = new LogoTakenError(owner);
					return res.status(409).json({
						code: errPayload.code,
						message: errPayload.message,
						takenBy: errPayload.takenBy,
					});
				}
			}
			return res.status(409).json({ message: 'A team with this name already exists in the tournament' });
		}
		console.error('Create team error:', error?.message || error);
		return res.status(500).json({ message: 'Internal server error' });
	}
}

/**
 * PATCH /api/tournaments/:tournamentId/teams/:teamId
 * SUPER_USER or owning campus BDS updates a team's name and/or logoUrl across any non-cancelled tournament status.
 * Body: { name?: string, logoUrl?: string | null }
 */
export async function updateTournamentTeam(req, res) {
	try {
		const tournamentId = validateTournamentIdParam(req.params.tournamentId);
		const teamId = validateTournamentIdParam(req.params.teamId);
		if (!tournamentId || !teamId) {
			return res.status(400).json({ message: 'Invalid tournament or team ID.' });
		}

		const { name, logoUrl } = req.body || {};
		const updateData = {};

		if (name !== undefined) {
			if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 80) {
				return res.status(400).json({ message: 'Team name must be between 2 and 80 characters.' });
			}
			updateData.name = name.trim();
		}

		if (logoUrl !== undefined) {
			const logoCheck = validateLogoUrl(logoUrl);
			if (logoCheck.error) {
				return res.status(400).json({ message: logoCheck.error });
			}
			updateData.logoUrl = logoCheck.value;
		}

		if (Object.keys(updateData).length === 0) {
			return res.status(400).json({ message: 'Provide a team name or logoUrl to update.' });
		}

		const tournament = await prisma.tournament.findUnique({
			where: { id: tournamentId },
			select: {
				id: true,
				campus: true,
				bdsId: true,
				status: true,
				minPlayersPerTeam: true,
				maxPlayersPerTeam: true,
			},
		});

		if (!tournament) {
			return res.status(404).json({ message: 'Tournament not found.' });
		}

		if (!canManageCampusTournament(req.user, tournament)) {
			return res.status(403).json({ message: 'You can only manage teams in your own campus tournament.' });
		}

		if (tournament.status === 'CANCELLED') {
			return res.status(400).json({ message: 'Cannot modify teams in a cancelled tournament.' });
		}

		const existingTeam = await prisma.team.findFirst({
			where: { id: teamId, tournamentId },
			select: { id: true },
		});

		if (!existingTeam) {
			return res.status(404).json({ message: 'Team not found in this tournament.' });
		}

		const updatedTeam = await prisma.$transaction(async (tx) => {
			if (updateData.logoUrl) {
				await assertLogoAvailableOrLock(tx, tournamentId, updateData.logoUrl, teamId);
			}

			return tx.team.update({
				where: { id: teamId },
				data: updateData,
				include: {
					group: {
						select: {
							id: true,
							name: true,
						},
					},
					members: {
						orderBy: [{ role: 'asc' }, { joinedAt: 'asc' }],
						select: {
							id: true,
							role: true,
							userId: true,
							joinedAt: true,
							user: { select: SAFE_PLAYER_SELECT },
						},
					},
				},
			});
		});

		return res.status(200).json({
			message: 'Team updated successfully.',
			team: {
				...updatedTeam,
				rosterCount: updatedTeam.members.length,
				minPlayersPerTeam: tournament.minPlayersPerTeam,
				maxPlayersPerTeam: tournament.maxPlayersPerTeam,
				isReadyForDraw: updatedTeam.members.length >= tournament.minPlayersPerTeam,
			},
		});
	} catch (error) {
		if (error instanceof LogoTakenError) {
			return res.status(409).json({
				code: error.code,
				message: error.message,
				...(error.takenBy ? { takenBy: error.takenBy } : {}),
			});
		}
		if (error.code === 'P2002') {
			const candidateLogo = req.body?.logoUrl ? String(req.body.logoUrl).trim() : '';
			if (candidateLogo) {
				const owner = await prisma.team.findFirst({
					where: { tournamentId: req.params.tournamentId, logoUrl: candidateLogo, id: { not: req.params.teamId } },
					select: { id: true, name: true, tournamentId: true, tournament: { select: { name: true } } },
				}).catch(() => null);
				if (owner) {
					const errPayload = new LogoTakenError(owner);
					return res.status(409).json({
						code: errPayload.code,
						message: errPayload.message,
						takenBy: errPayload.takenBy,
					});
				}
			}
			return res.status(409).json({ message: 'A team with this name already exists in the tournament.' });
		}
		console.error('Update team error:', error?.message || error);
		return res.status(500).json({ message: 'Internal server error.' });
	}
}

const TEAM_KNOCKOUT_NEXT_STAGE = {
	ROUND_OF_16: 'QUARTER_FINAL',
	QUARTER_FINAL: 'SEMI_FINAL',
	SEMI_FINAL: 'FINAL',
};

const TEAM_KNOCKOUT_DEPTH = {
	ROUND_OF_16: 1,
	QUARTER_FINAL: 2,
	SEMI_FINAL: 3,
	PLAYOFF: 4,
	FINAL: 4,
};

const TEAM_STAGE_LABELS = {
	LIGA: 'League',
	GROUP: 'Group Stage',
	ROUND_OF_16: 'Round of 16',
	QUARTER_FINAL: 'Quarter-finals',
	SEMI_FINAL: 'Semi-finals',
	PLAYOFF: 'Third-Place Match',
	FINAL: 'Final',
};

function resolveKnockoutMatchWinner(match) {
	if (!match) return null;
	if (match.winnerTeamId) return match.winnerTeamId;
	if (match.status === 'FINISHED') {
		if (Number(match.homeScore) > Number(match.awayScore)) return match.homeTeamId;
		if (Number(match.awayScore) > Number(match.homeScore)) return match.awayTeamId;
	}
	return null;
}

async function analyzeTeamDeletionImpact(db, tournament, team) {
	const directMatches = await db.match.findMany({
		where: {
			tournamentId: tournament.id,
			OR: [
				{ homeTeamId: team.id },
				{ awayTeamId: team.id },
				{ winnerTeamId: team.id },
			],
		},
		include: {
			homeTeam: { select: { id: true, name: true } },
			awayTeam: { select: { id: true, name: true } },
			group: { select: { id: true, name: true } },
			_count: { select: { events: true } },
		},
		orderBy: [{ roundNumber: 'asc' }, { createdAt: 'asc' }],
	});

	const directMatchIds = new Set(directMatches.map((m) => m.id));
	const allKnockoutMatches = await db.match.findMany({
		where: {
			tournamentId: tournament.id,
			stage: { in: ['ROUND_OF_16', 'QUARTER_FINAL', 'SEMI_FINAL', 'PLAYOFF', 'FINAL'] },
		},
		include: {
			homeTeam: { select: { id: true, name: true } },
			awayTeam: { select: { id: true, name: true } },
			_count: { select: { events: true } },
		},
		orderBy: [{ roundNumber: 'asc' }, { createdAt: 'asc' }],
	});

	const queue = [];
	for (const m of directMatches) {
		const nextStage = m.stage !== 'PLAYOFF' ? TEAM_KNOCKOUT_NEXT_STAGE[m.stage] : null;
		if (!nextStage && m.stage !== 'SEMI_FINAL') continue;
		const winnerId = resolveKnockoutMatchWinner(m);
		const candidateTeams = winnerId ? [winnerId] : [m.homeTeamId, m.awayTeamId].filter(Boolean);
		if (nextStage) {
			for (const tid of candidateTeams) {
				queue.push({ targetStage: nextStage, teamId: tid });
			}
		}
		if (m.stage === 'SEMI_FINAL') {
			const loserId = winnerId
				? winnerId === m.homeTeamId
					? m.awayTeamId
					: m.homeTeamId
				: null;
			const thirdCandidates = loserId ? [loserId] : [m.homeTeamId, m.awayTeamId].filter(Boolean);
			for (const tid of thirdCandidates) {
				queue.push({ targetStage: 'PLAYOFF', teamId: tid });
			}
		}
	}

	const downstreamMap = new Map();
	const visitedEdges = new Set();
	while (queue.length > 0) {
		const edge = queue.shift();
		const edgeKey = `${edge.targetStage}:${edge.teamId}`;
		if (visitedEdges.has(edgeKey)) continue;
		visitedEdges.add(edgeKey);

		for (const cand of allKnockoutMatches) {
			if (cand.stage !== edge.targetStage) continue;
			if (cand.homeTeamId !== edge.teamId && cand.awayTeamId !== edge.teamId) continue;
			if (!directMatchIds.has(cand.id) && !downstreamMap.has(cand.id)) {
				downstreamMap.set(cand.id, cand);
			}
			const nextStage = cand.stage !== 'PLAYOFF' ? TEAM_KNOCKOUT_NEXT_STAGE[cand.stage] : null;
			if (nextStage) {
				const cw = resolveKnockoutMatchWinner(cand);
				for (const tid of cw ? [cw] : [cand.homeTeamId, cand.awayTeamId].filter(Boolean)) {
					queue.push({ targetStage: nextStage, teamId: tid });
				}
			}
			if (cand.stage === 'SEMI_FINAL') {
				const cw = resolveKnockoutMatchWinner(cand);
				const cl = cw ? (cw === cand.homeTeamId ? cand.awayTeamId : cand.homeTeamId) : null;
				for (const tid of cl ? [cl] : [cand.homeTeamId, cand.awayTeamId].filter(Boolean)) {
					queue.push({ targetStage: 'PLAYOFF', teamId: tid });
				}
			}
		}
	}

	const downstreamKnockoutMatches = Array.from(downstreamMap.values()).sort(
		(a, b) => (TEAM_KNOCKOUT_DEPTH[b.stage] || 0) - (TEAM_KNOCKOUT_DEPTH[a.stage] || 0)
	);

	const rosterCount = await db.teamMember.count({ where: { teamId: team.id } });
	const pendingInvitesCount = await db.teamInvite.count({
		where: { teamId: team.id, status: 'PENDING' },
	});

	const formatSummary = (m) => ({
		id: m.id,
		stage: m.stage,
		stageLabel: TEAM_STAGE_LABELS[m.stage] || m.stage,
		status: m.status,
		homeTeam: m.homeTeam,
		awayTeam: m.awayTeam,
		homeScore: m.homeScore,
		awayScore: m.awayScore,
		eventsCount: m._count?.events ?? 0,
	});

	const formattedDirect = directMatches.map(formatSummary);
	const formattedDownstream = downstreamKnockoutMatches.map(formatSummary);
	const allAffected = [...formattedDirect, ...formattedDownstream];
	const liveOrFinishedMatchesCount = allAffected.filter(
		(m) => m.status === 'LIVE' || m.status === 'FINISHED'
	).length;
	const eventsCount = allAffected.reduce((sum, m) => sum + (m.eventsCount || 0), 0);

	return {
		rosterCount,
		pendingInvitesCount,
		groupName: team.group?.name || null,
		matchesCount: formattedDirect.length,
		downstreamCount: formattedDownstream.length,
		liveOrFinishedMatchesCount,
		eventsCount,
		hasMatchImpact: formattedDirect.length > 0 || formattedDownstream.length > 0,
		hasLiveOrFinishedImpact: liveOrFinishedMatchesCount > 0,
		directMatches: formattedDirect,
		downstreamKnockoutMatches: formattedDownstream,
	};
}

/**
 * GET /api/tournaments/:tournamentId/teams/:teamId/delete-preview
 * Returns exact roster, invite, match, event, and knockout bracket impact before removing a team.
 */
export async function getTeamDeletePreview(req, res) {
	try {
		const tournamentId = validateTournamentIdParam(req.params.tournamentId);
		const teamId = validateTournamentIdParam(req.params.teamId);
		if (!tournamentId || !teamId) {
			return res.status(400).json({ message: 'Invalid tournament or team ID.' });
		}

		const tournament = await prisma.tournament.findUnique({
			where: { id: tournamentId },
			select: {
				id: true,
				name: true,
				campus: true,
				bdsId: true,
				format: true,
				status: true,
			},
		});

		if (!tournament) {
			return res.status(404).json({ message: 'Tournament not found.' });
		}

		if (!canManageCampusTournament(req.user, tournament)) {
			return res.status(403).json({
				message: 'You are not authorized to remove teams from this tournament.',
			});
		}

		const team = await prisma.team.findFirst({
			where: { id: teamId, tournamentId },
			select: {
				id: true,
				name: true,
				logoUrl: true,
				group: { select: { id: true, name: true } },
			},
		});

		if (!team) {
			return res.status(404).json({ message: 'Team not found in this tournament.' });
		}

		const impact = await analyzeTeamDeletionImpact(prisma, tournament, team);

		return res.status(200).json({
			tournament: {
				id: tournament.id,
				name: tournament.name,
				status: tournament.status,
				format: tournament.format,
			},
			team,
			impact,
		});
	} catch (error) {
		console.error('Team delete preview error:', error);
		return res.status(500).json({ message: 'Failed to inspect team removal impact.' });
	}
}

/**
 * DELETE /api/tournaments/:tournamentId/teams/:teamId
 * SUPER_USER or any BDS belonging to the tournament's campus removes a team safely inside a transaction.
 */
export async function deleteTournamentTeam(req, res) {
	try {
		const tournamentId = validateTournamentIdParam(req.params.tournamentId);
		const teamId = validateTournamentIdParam(req.params.teamId);
		if (!tournamentId || !teamId) {
			return res.status(400).json({ message: 'Invalid tournament or team ID.' });
		}

		const confirmCascade =
			req.query?.confirmCascade === 'true' ||
			req.query?.confirmCascade === true ||
			req.body?.confirmCascade === true;

		const tournament = await prisma.tournament.findUnique({
			where: { id: tournamentId },
			select: {
				id: true,
				name: true,
				campus: true,
				bdsId: true,
				format: true,
				status: true,
			},
		});

		if (!tournament) {
			return res.status(404).json({ message: 'Tournament not found.' });
		}

		if (!canManageCampusTournament(req.user, tournament)) {
			return res.status(403).json({ message: 'You can only manage teams in your own campus tournament.' });
		}

		const team = await prisma.team.findFirst({
			where: { id: teamId, tournamentId },
			select: {
				id: true,
				name: true,
				logoUrl: true,
				group: { select: { id: true, name: true } },
			},
		});

		if (!team) {
			return res.status(404).json({ message: 'Team not found in this tournament.' });
		}

		const txResult = await prisma.$transaction(async (tx) => {
			const impact = await analyzeTeamDeletionImpact(tx, tournament, team);

			if (impact.hasMatchImpact && !confirmCascade) {
				return { requiresConfirmation: true, impact };
			}

			const downstreamIds = impact.downstreamKnockoutMatches.map((m) => m.id);
			const directIds = impact.directMatches.map((m) => m.id);
			const allMatchIds = [...downstreamIds, ...directIds];

			if (allMatchIds.length > 0) {
				await tx.matchEvent.deleteMany({
					where: { matchId: { in: allMatchIds } },
				});
			}
			for (const id of downstreamIds) {
				await tx.match.delete({ where: { id } });
			}
			if (directIds.length > 0) {
				await tx.match.deleteMany({
					where: { id: { in: directIds } },
				});
			}

			await tx.team.delete({ where: { id: teamId } });

			return {
				requiresConfirmation: false,
				removedMatchesCount: allMatchIds.length,
				impact,
			};
		});

		if (txResult.requiresConfirmation) {
			return res.status(409).json({
				code: 'TEAM_DELETE_IMPACT_CONFIRMATION_REQUIRED',
				message: txResult.impact.hasLiveOrFinishedImpact
					? `Removing "${team.name}" affects ${txResult.impact.liveOrFinishedMatchesCount} active or finished match(es). Confirm removal to safely clean up affected fixtures and preserve tournament integrity.`
					: `Removing "${team.name}" affects ${txResult.impact.matchesCount + txResult.impact.downstreamCount} scheduled fixture(s). Confirm removal to clean up those fixtures.`,
				impact: txResult.impact,
			});
		}

		return res.status(200).json({
			message:
				txResult.removedMatchesCount > 0
					? `Team "${team.name}" removed along with ${txResult.removedMatchesCount} affected fixture${txResult.removedMatchesCount === 1 ? '' : 's'}.`
					: `Team "${team.name}" removed successfully.`,
			deletedTeamId: team.id,
			releasedLogoUrl: team.logoUrl || null,
			removedMatchesCount: txResult.removedMatchesCount,
		});
	} catch (error) {
		console.error('Delete team error:', error);
		return res.status(500).json({ message: 'Failed to delete team.' });
	}
}

/**
 * PUT /api/tournaments/:tournamentId/teams/:teamId/captain
 * SUPER_USER or owning campus BDS assigns or replaces the captain of a team
 * across any non-cancelled tournament status using an eligible existing member of that team.
 * Body: { userId: string }
 */
export async function assignTeamCaptain(req, res) {
	try {
		const { tournamentId, teamId } = req.params;
		const { userId } = req.body || {};

		const cleanUserId = validateTournamentIdParam(userId);
		if (!cleanUserId) {
			return res.status(400).json({ message: 'A valid userId is required' });
		}

		// 1. Verify tournament existence, ownership/campus scope, and non-cancelled status
		const tournament = await prisma.tournament.findUnique({
			where: { id: tournamentId },
		});

		if (!tournament) {
			return res.status(404).json({ message: 'Tournament not found' });
		}

		if (!canManageCampusTournament(req.user, tournament)) {
			return res.status(403).json({ message: 'You can only manage tournaments in your campus' });
		}

		if (tournament.status === 'CANCELLED') {
			return res.status(400).json({
				message: 'Cannot change captain for a cancelled tournament.',
			});
		}

		// 2. Verify team belongs to this tournament
		const team = await prisma.team.findFirst({
			where: { id: teamId, tournamentId },
		});

		if (!team) {
			return res.status(404).json({ message: 'Team not found in this tournament' });
		}

		// 3. Verify target player is an active PLAYER on the tournament campus
		const player = await prisma.user.findUnique({ where: { id: cleanUserId } });

		if (!player || player.role !== 'PLAYER' || player.status !== 'ACTIVE') {
			return res.status(404).json({ message: 'Player not found or inactive' });
		}

		if (player.campus !== tournament.campus) {
			return res.status(403).json({
				message: `Player must belong to campus ${tournament.campus}`,
			});
		}

		// 4. Require target player to be an existing member of THIS team
		const existingMembership = await prisma.teamMember.findUnique({
			where: {
				tournamentId_userId: { tournamentId, userId: cleanUserId },
			},
		});

		if (existingMembership && existingMembership.teamId !== teamId) {
			return res.status(409).json({
				message: 'This player is already registered on another team in this tournament',
			});
		}

		if (!existingMembership) {
			return res.status(400).json({
				message: 'Only existing active members of this team can be assigned as captain.',
			});
		}

		// 5. Atomically demote any previous captain on this team and promote the selected member
		const updatedTeam = await prisma.$transaction(async (tx) => {
			await tx.teamMember.updateMany({
				where: { teamId, role: 'CAPTAIN' },
				data: { role: 'PLAYER' },
			});

			await tx.teamMember.update({
				where: { id: existingMembership.id },
				data: { role: 'CAPTAIN' },
			});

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
									campus: true,
								},
							},
						},
					},
				},
			});
		});

		return res.status(200).json({
			message: 'Team captain updated successfully.',
			team: updatedTeam,
		});
	} catch (error) {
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

		if (!canManageCampusTournament(req.user, tournament)) {
			return res.status(403).json({
				message: 'You are not authorized to update the status of this tournament.',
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

/**
 * PATCH /api/tournaments/:tournamentId
 * Allows SUPER_USER or any BDS in the tournament's campus to edit tournament details.
 */
export async function updateTournament(req, res) {
	try {
		const tournamentId = validateTournamentIdParam(req.params.tournamentId);
		if (!tournamentId) {
			return res.status(400).json({ message: 'Invalid tournament ID.' });
		}

		const tournament = await prisma.tournament.findUnique({ where: { id: tournamentId } });
		if (!tournament) {
			return res.status(404).json({ message: 'Tournament not found.' });
		}

		if (!canManageCampusTournament(req.user, tournament)) {
			return res.status(403).json({
				message: 'You are not authorized to edit this tournament.',
			});
		}

		const { name, startDate, minPlayersPerTeam, maxPlayersPerTeam } = req.body || {};
		const updateData = {};

		if (name !== undefined) {
			const cleanName = typeof name === 'string' ? name.trim() : '';
			if (!cleanName || cleanName.length < 2 || cleanName.length > 100) {
				return res.status(400).json({
					message: 'Tournament name must be between 2 and 100 characters.',
				});
			}
			updateData.name = cleanName;
		}

		if (startDate !== undefined) {
			const parsed = new Date(startDate);
			if (Number.isNaN(parsed.getTime())) {
				return res.status(400).json({ message: 'startDate must be a valid date.' });
			}
			updateData.startDate = parsed;
		}

		if (minPlayersPerTeam !== undefined || maxPlayersPerTeam !== undefined) {
			if (tournament.status !== 'REGISTRATION') {
				return res.status(400).json({
					message: 'Squad limits can only be changed while registration is open.',
				});
			}
			const nextMin = minPlayersPerTeam !== undefined ? Number(minPlayersPerTeam) : tournament.minPlayersPerTeam;
			const nextMax = maxPlayersPerTeam !== undefined ? Number(maxPlayersPerTeam) : tournament.maxPlayersPerTeam;
			if (!Number.isInteger(nextMin) || !Number.isInteger(nextMax) || nextMin < 1 || nextMax < nextMin || nextMax > 50) {
				return res.status(400).json({ message: 'Invalid min/max players per team configuration.' });
			}
			updateData.minPlayersPerTeam = nextMin;
			updateData.maxPlayersPerTeam = nextMax;
		}

		if (Object.keys(updateData).length === 0) {
			return res.status(400).json({ message: 'No editable tournament fields provided.' });
		}

		const updated = await prisma.tournament.update({
			where: { id: tournamentId },
			data: updateData,
		});

		return res.status(200).json({
			message: 'Tournament updated successfully.',
			tournament: updated,
		});
	} catch (error) {
		if (error.code === 'P2002') {
			return res.status(409).json({ message: 'A tournament with this name already exists.' });
		}
		console.error('Update tournament error:', error);
		return res.status(500).json({ message: 'Failed to update tournament.' });
	}
}

/**
 * DELETE /api/tournaments/:tournamentId
 * Allows SUPER_USER or any BDS belonging to the tournament's campus to safely delete a tournament.
 */
export async function deleteTournament(req, res) {
	try {
		const tournamentId = validateTournamentIdParam(req.params.tournamentId);
		if (!tournamentId) {
			return res.status(400).json({ message: 'Invalid tournament ID.' });
		}

		const confirmCascade =
			req.query?.confirmCascade === 'true' ||
			req.query?.confirmCascade === true ||
			req.body?.confirmCascade === true;

		const tournament = await prisma.tournament.findUnique({
			where: { id: tournamentId },
			select: {
				id: true,
				name: true,
				campus: true,
				status: true,
				_count: { select: { teams: true, matches: true } },
			},
		});

		if (!tournament) {
			return res.status(404).json({ message: 'Tournament not found.' });
		}

		if (!canManageCampusTournament(req.user, tournament)) {
			return res.status(403).json({
				message: 'You are not authorized to delete this tournament.',
			});
		}

		const teamsCount = tournament._count?.teams ?? 0;
		const matchesCount = tournament._count?.matches ?? 0;
		if ((teamsCount > 0 || matchesCount > 0) && !confirmCascade) {
			return res.status(409).json({
				code: 'TOURNAMENT_DELETE_CONFIRMATION_REQUIRED',
				message: `Tournament "${tournament.name}" contains ${teamsCount} club(s) and ${matchesCount} match(es). Confirm deletion to permanently remove it.`,
				impact: { teamsCount, matchesCount },
			});
		}

		await prisma.$transaction(async (tx) => {
			await tx.matchEvent.deleteMany({ where: { match: { tournamentId } } });
			await tx.match.deleteMany({ where: { tournamentId } });
			await tx.tournament.delete({ where: { id: tournamentId } });
		});

		return res.status(200).json({
			message: `Tournament "${tournament.name}" deleted successfully.`,
			deletedTournamentId: tournamentId,
		});
	} catch (error) {
		console.error('Delete tournament error:', error);
		return res.status(500).json({ message: 'Failed to delete tournament.' });
	}
}

