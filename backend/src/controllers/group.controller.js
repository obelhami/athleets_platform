import { prisma } from '../lib/prisma.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isValidUuid(val) {
    return typeof val === 'string' && UUID_REGEX.test(val.trim());
}

export async function createGroup(req, res) {
    try {
        const { name, tournamentId } = req.body || {};

        // 1. Validate request types and format
        if (typeof name !== 'string' || !isValidUuid(tournamentId)) {
            return res.status(400).json({
                message: 'A valid group name and tournamentId are required.',
            });
        }

        // 2. Validate group name
        const trimmedName = name.trim();

        if (!trimmedName || trimmedName.length > 60) {
            return res.status(400).json({
                message: 'Group name must be between 1 and 60 characters.',
            });
        }

        const cleanTournamentId = tournamentId.trim();

        // 3. Check if tournament exists
        const tournament = await prisma.tournament.findUnique({
            where: { id: cleanTournamentId },
        });

        if (!tournament) {
            return res.status(404).json({
                message: 'Tournament not found.',
            });
        }

        if (
            req.user.role === 'BDS' &&
            (tournament.bdsId !== req.user.id || tournament.campus !== req.user.campus)
        ) {
            return res.status(403).json({
                message: 'You are not allowed to manage groups for this tournament.',
            });
        }

        if (tournament.format === 'LIGA') {
            return res.status(400).json({
                message: 'Groups are not used in League (LIGA) tournaments. All teams belong directly to the single league.',
            });
        }

        if (tournament.status !== 'REGISTRATION') {
            return res.status(400).json({
                message: 'Groups can only be created while tournament registration is open.',
            });
        }

        // 4. Create group atomically while enforcing tournament.groupCount limit
        const group = await prisma.$transaction(async (tx) => {
            if (Number.isInteger(tournament.groupCount) && tournament.groupCount > 0) {
                const existingCount = await tx.group.count({
                    where: { tournamentId: cleanTournamentId },
                });
                if (existingCount >= tournament.groupCount) {
                    throw new Error('GROUP_LIMIT_REACHED');
                }
            }

            return tx.group.create({
                data: {
                    name: trimmedName,
                    tournamentId: cleanTournamentId,
                },
            });
        });

        // 5. Return response
        return res.status(201).json({
            message: 'Group created successfully.',
            group,
        });

    } catch (error) {
        if (error.message === 'GROUP_LIMIT_REACHED') {
            return res.status(400).json({
                message: 'Maximum configured group count has already been reached for this tournament.',
            });
        }

        console.error('CREATE GROUP ERROR:', error?.message || error);

        // Unique constraint violation
        if (error.code === 'P2002') {
            return res.status(409).json({
                message: 'A group with this name already exists in this tournament.',
            });
        }

        return res.status(500).json({
            message: 'Internal server error.',
        });
    }
}



/**
 * Validates group existence, organizer authorization, non-LIGA format,
 * team existence, and matching tournament membership.
 */
async function validateGroupAndTeamAccess(groupId, teamId, user) {
    const cleanGroupId = typeof groupId === 'string' ? groupId.trim() : '';
    const cleanTeamId = typeof teamId === 'string' ? teamId.trim() : '';

    if (!isValidUuid(cleanGroupId) || !isValidUuid(cleanTeamId)) {
        return {
            error: {
                status: 400,
                message: 'Valid groupId and teamId are required.',
            },
        };
    }

    const group = await prisma.group.findUnique({
        where: {
            id: cleanGroupId,
        },
        include: {
            tournament: {
                select: {
                    id: true,
                    bdsId: true,
                    campus: true,
                    format: true,
                    status: true,
                },
            },
        },
    });

    if (!group) {
        return {
            error: {
                status: 404,
                message: 'Group not found.',
            },
        };
    }

    if (
        user.role === 'BDS' &&
        (group.tournament.bdsId !== user.id || group.tournament.campus !== user.campus)
    ) {
        return {
            error: {
                status: 403,
                message: 'You are not allowed to manage teams in this tournament group.',
            },
        };
    }

    if (group.tournament.format === 'LIGA') {
        return {
            error: {
                status: 400,
                message: 'Teams in a League (LIGA) tournament belong directly to the single league and cannot be assigned to groups.',
            },
        };
    }

    if (!['REGISTRATION', 'READY_TO_START'].includes(group.tournament.status)) {
        return {
            error: {
                status: 400,
                message: 'Group assignments cannot be modified once the tournament is in progress or completed.',
            },
        };
    }

    const team = await prisma.team.findUnique({
        where: {
            id: cleanTeamId,
        },
    });

    if (!team) {
        return {
            error: {
                status: 404,
                message: 'Team not found.',
            },
        };
    }

    if (team.tournamentId !== group.tournamentId) {
        return {
            error: {
                status: 400,
                message: 'Team and group must belong to the same tournament.',
            },
        };
    }

    return { group, team, cleanGroupId, cleanTeamId };
}

export async function addTeamToGroup(req, res) {
    try {
        const { groupId } = req.params;
        const { teamId } = req.body || {};

        // 1. Validate request
        if (!teamId) {
            return res.status(400).json({
                message: 'teamId is required.',
            });
        }

        // 2. Validate group, permissions, format, and team
        const check = await validateGroupAndTeamAccess(groupId, teamId, req.user);
        if (check.error) {
            return res.status(check.error.status).json({
                message: check.error.message,
            });
        }
        const { group, team, cleanGroupId, cleanTeamId } = check;

        // 3. Check if team is already assigned
        if (team.groupId) {
            return res.status(409).json({
                message: team.groupId === cleanGroupId
                    ? 'Team is already assigned to this group.'
                    : 'Team is already assigned to another group.',
            });
        }

        // 4. Assign team to group atomically
        const result = await prisma.team.updateMany({
            where: {
                id: cleanTeamId,
                groupId: null,
                tournamentId: group.tournamentId,
            },
            data: {
                groupId: cleanGroupId,
            },
        });

        // Another request might have assigned this team meanwhile
        if (result.count === 0) {
            return res.status(409).json({
                message: 'Team is already assigned to a group.',
            });
        }

        // 5. Retrieve updated team
        const updatedTeam = await prisma.team.findUnique({
            where: {
                id: cleanTeamId,
            },
        });

        // 6. Return response
        return res.status(200).json({
            message: 'Team added to group successfully.',
            team: updatedTeam,
        });

    } catch (error) {
        console.error('ADD TEAM TO GROUP ERROR:', error);

        return res.status(500).json({
            message: 'Internal server error.',
        });
    }
}

/**
 * DELETE /api/groups/:groupId/teams/:teamId
 * Removes a team's assignment from a group (sets groupId = null) without deleting
 * the team, its players/memberships, or any match records.
 */
export async function removeTeamFromGroup(req, res) {
    try {
        const { groupId, teamId } = req.params;

        // 1. Validate group, permissions, format, and team
        const check = await validateGroupAndTeamAccess(groupId, teamId, req.user);
        if (check.error) {
            return res.status(check.error.status).json({
                message: check.error.message,
            });
        }
        const { group, team, cleanGroupId, cleanTeamId } = check;

        // 2. Ensure team is currently assigned to this specific group
        if (!team.groupId) {
            return res.status(409).json({
                message: 'Team is not currently assigned to any group.',
            });
        }

        if (team.groupId !== cleanGroupId) {
            return res.status(409).json({
                message: 'Team is assigned to another group.',
            });
        }

        // 3. Clear only groupId atomically (preserves team, members, tournament, and matches)
        const result = await prisma.team.updateMany({
            where: {
                id: cleanTeamId,
                groupId: cleanGroupId,
                tournamentId: group.tournamentId,
            },
            data: {
                groupId: null,
            },
        });

        if (result.count === 0) {
            return res.status(409).json({
                message: 'Team is no longer assigned to this group.',
            });
        }

        // 4. Retrieve updated team record
        const updatedTeam = await prisma.team.findUnique({
            where: {
                id: cleanTeamId,
            },
        });

        return res.status(200).json({
            message: 'Team removed from group successfully.',
            team: updatedTeam,
        });
    } catch (error) {
        console.error('REMOVE TEAM FROM GROUP ERROR:', error);

        return res.status(500).json({
            message: 'Internal server error.',
        });
    }
}


