
import { prisma } from '../lib/prisma.js';

export async function createMatch(req, res) {
  try {
    const {
      tournamentId,
      stage,
      roundNumber,
      homeTeamId,
      awayTeamId,
      groupId,
      scheduledAt,
    } = req.body;

    // 1. Validate required fields
    if (
      !tournamentId ||
      !stage ||
      !roundNumber ||
      !homeTeamId ||
      !awayTeamId
    ) {
      return res.status(400).json({
        message: 'Tournament, stage, round, home team and away team are required.',
      });
    }

    // 2. Validate round number
    if (!Number.isInteger(roundNumber) || roundNumber < 1) {
      return res.status(400).json({
        message: 'Round number must be a positive integer.',
      });
    }

    // 3. Teams must be different
    if (homeTeamId === awayTeamId) {
      return res.status(400).json({
        message: 'A team cannot play against itself.',
      });
    }

    // 4. Check tournament
    const tournament = await prisma.tournament.findUnique({
      where: { id: tournamentId },
    });

    if (!tournament) {
      return res.status(404).json({
        message: 'Tournament not found.',
      });
    }

    // 5. Check tournament ownership and permissions
    if (
      req.user.role === 'BDS' &&
      tournament.bdsId !== req.user.id
    ) {
      return res.status(403).json({
        message: 'You cannot create matches for this tournament.',
      });
    }

    if (!['BDS', 'SUPER_USER'].includes(req.user.role)) {
      return res.status(403).json({
        message: 'You are not authorized to create matches.',
      });
    }

    // 6. Check both teams
    const teams = await prisma.team.findMany({
      where: {
        id: {
          in: [homeTeamId, awayTeamId],
        },
        tournamentId,
      },
    });

    if (teams.length !== 2) {
      return res.status(400).json({
        message: 'Both teams must belong to this tournament.',
      });
    }

    // 7. Check group if provided
    if (groupId) {
      const group = await prisma.group.findFirst({
        where: {
          id: groupId,
          tournamentId,
        },
      });

      if (!group) {
        return res.status(400).json({
          message: 'Group does not belong to this tournament.',
        });
      }
    }

    // 8. Validate scheduled date
    let matchDate = null;

    if (scheduledAt !== undefined && scheduledAt !== null) {
      matchDate = new Date(scheduledAt);

      if (Number.isNaN(matchDate.getTime())) {
        return res.status(400).json({
          message: 'Invalid scheduled date.',
        });
      }
    }

    // 9. Create match
    const match = await prisma.match.create({
      data: {
        stage,
        roundNumber,
        homeTeamId,
        awayTeamId,
        tournamentId,
        groupId: groupId || null,
        scheduledAt: matchDate,

        // Initial match values
        homeScore: 0,
        awayScore: 0,
        status: 'SCHEDULED',
        winnerTeamId: null,
      },
      include: {
        homeTeam: true,
        awayTeam: true,
        group: true,
      },
    });

    return res.status(201).json({
      message: 'Match created successfully.',
      match,
    });

  } catch (error) {
    console.error('CREATE MATCH ERROR:', error);

    return res.status(500).json({
      message: 'Internal server error.',
    });
  }
}
