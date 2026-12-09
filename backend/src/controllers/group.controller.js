import { prisma } from '../lib/prisma.js';

export async function createGroup(req, res) {
    try {
        const { name, tournamentId } = req.body;

        // 1. Validate request
        if (!name || !tournamentId) {
            return res.status(400).json({
                message: 'Group name and tournamentId are required.',
            });
        }

        // 2. Validate group name
        const trimmedName = name.trim();

        if (!trimmedName) {
            return res.status(400).json({
                message: 'Group name cannot be empty.',
            });
        }

        // 3. Check if tournament exists
        const tournament = await prisma.tournament.findUnique({
            where: { id: tournamentId },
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

        // 4. Create group
        const group = await prisma.group.create({
            data: {
                name: trimmedName,
                tournamentId,
            },
        });

        // 5. Return response
        return res.status(201).json({
            message: 'Group created successfully.',
            group,
        });

    } catch (error) {
        console.error('CREATE GROUP ERROR:', error);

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



export async function addTeamToGroup(req, res) {
    try {
        const { groupId } = req.params;
        const { teamId } = req.body;

        // 1. Validate request
        if (!teamId) {
            return res.status(400).json({
                message: 'teamId is required.',
            });
        }

        // 2. Find the group and its tournament
        const group = await prisma.group.findUnique({
            where: {
                id: groupId,
            },
            include: {
                tournament: {
                    select: {
                        id: true,
                        bdsId: true,
                        campus: true,
                        format: true,
                    },
                },
            },
        });

        if (!group) {
            return res.status(404).json({
                message: 'Group not found.',
            });
        }

        if (
            req.user.role === 'BDS' &&
            (group.tournament.bdsId !== req.user.id || group.tournament.campus !== req.user.campus)
        ) {
            return res.status(403).json({
                message: 'You are not allowed to manage teams in this tournament group.',
            });
        }

        if (group.tournament.format === 'LIGA') {
            return res.status(400).json({
                message: 'Teams in a League (LIGA) tournament belong directly to the single league and cannot be assigned to groups.',
            });
        }

        // 3. Find the team
        const team = await prisma.team.findUnique({
            where: {
                id: teamId,
            },
        });

        if (!team) {
            return res.status(404).json({
                message: 'Team not found.',
            });
        }

        // 4. Check if both belong to the same tournament
        if (team.tournamentId !== group.tournamentId) {
            return res.status(400).json({
                message: 'Team and group must belong to the same tournament.',
            });
        }

        // 5. Check if team is already assigned
        if (team.groupId) {
            return res.status(409).json({
                message: team.groupId === groupId
                    ? 'Team is already assigned to this group.'
                    : 'Team is already assigned to another group.',
            });
        }

        // 6. Assign team to group atomically
        const result = await prisma.team.updateMany({
            where: {
                id: teamId,
                groupId: null,
                tournamentId: group.tournamentId,
            },
            data: {
                groupId: groupId,
            },
        });

        // Another request might have assigned this team meanwhile
        if (result.count === 0) {
            return res.status(409).json({
                message: 'Team is already assigned to a group.',
            });
        }

        // 7. Retrieve updated team
        const updatedTeam = await prisma.team.findUnique({
            where: {
                id: teamId,
            },
        });

        // 8. Return response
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


