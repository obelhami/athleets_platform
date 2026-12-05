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