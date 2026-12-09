
import { prisma } from '../lib/prisma.js';
import {
  formatMatchResponse,
  generateRoundRobinFixtures,
} from '../utils/fixtureGenerator.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const MATCH_INCLUDE = {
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
};

function validateUuid(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return UUID_REGEX.test(trimmed) ? trimmed : null;
}

function canManageTournamentMatches(user, tournament) {
  if (!user || !tournament) return false;
  if (user.role === 'SUPER_USER') return true;
  if (user.role === 'BDS') {
    return tournament.bdsId === user.id && tournament.campus === user.campus;
  }
  return false;
}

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

    // 7. Validate format rules & group if provided
    if (tournament.format === 'LIGA') {
      if (stage === 'GROUP') {
        return res.status(400).json({
          message: 'GROUP stage matches are not valid in a League (LIGA) tournament.',
        });
      }
      if (groupId) {
        return res.status(400).json({
          message: 'League (LIGA) matches do not use groups.',
        });
      }
    }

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
      include: MATCH_INCLUDE,
    });

    return res.status(201).json({
      message: 'Match created successfully.',
      match: formatMatchResponse(match),
    });

  } catch (error) {
    console.error('CREATE MATCH ERROR:', error);

    return res.status(500).json({
      message: 'Internal server error.',
    });
  }
}

/**
 * POST /api/tournaments/:tournamentId/matches/generate
 * Generates all required unscheduled fixtures atomically for a League (LIGA) or
 * Group-based (GROUPS) tournament.
 *
 * Body: { leagueLegs?: 1 | 2, regenerate?: boolean }
 * - Protects against duplicate generation (returns 409 if fixtures already exist unless
 *   regenerate === true and no matches have started/finished).
 * - Never assigns dates or times automatically (scheduledAt = null).
 */
export async function generateTournamentFixtures(req, res) {
  try {
    const tournamentId = validateUuid(req.params.tournamentId);
    if (!tournamentId) {
      return res.status(400).json({ message: 'Invalid tournament ID.' });
    }

    const { leagueLegs: requestedLegs, regenerate = false } = req.body || {};

    const tournament = await prisma.tournament.findUnique({
      where: { id: tournamentId },
      select: {
        id: true,
        name: true,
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

    if (!canManageTournamentMatches(req.user, tournament)) {
      return res.status(403).json({
        message: 'You are not authorized to generate fixtures for this tournament.',
      });
    }

    if (tournament.status === 'COMPLETED' || tournament.status === 'CANCELLED') {
      return res.status(400).json({
        message: `Cannot generate fixtures when tournament status is ${tournament.status}.`,
      });
    }

    // Resolve and validate legs (1 = single-leg, 2 = two-leg)
    let resolvedLegs = tournament.leagueLegs === 2 ? 2 : 1;
    if (requestedLegs !== undefined && requestedLegs !== null && requestedLegs !== '') {
      const parsedLegs = Number(requestedLegs);
      if (!Number.isInteger(parsedLegs) || (parsedLegs !== 1 && parsedLegs !== 2)) {
        return res.status(400).json({
          message: 'leagueLegs must be 1 (single-leg) or 2 (two-leg).',
        });
      }
      resolvedLegs = parsedLegs;
    }

    const targetStage = tournament.format === 'LIGA' ? 'LIGA' : 'GROUP';

    // Check existing fixtures for duplicate protection
    const existingMatches = await prisma.match.findMany({
      where: {
        tournamentId: tournament.id,
        stage: targetStage,
      },
      select: {
        id: true,
        status: true,
        _count: {
          select: { events: true },
        },
      },
    });

    if (existingMatches.length > 0 && regenerate !== true) {
      return res.status(409).json({
        message:
          'Fixtures have already been generated for this tournament. Existing matches were preserved.',
        code: 'FIXTURES_ALREADY_EXIST',
        existingMatchCount: existingMatches.length,
      });
    }

    if (existingMatches.length > 0 && regenerate === true) {
      const hasStartedOrFinished = existingMatches.some(
        (m) => m.status === 'LIVE' || m.status === 'FINISHED' || (m._count?.events ?? 0) > 0
      );
      if (hasStartedOrFinished) {
        return res.status(409).json({
          message:
            'Cannot regenerate fixtures because one or more matches are already LIVE, FINISHED, or have recorded events.',
          code: 'MATCHES_IN_PROGRESS',
        });
      }
    }

    // Build fixtures based on format
    const fixturesToCreate = [];

    if (tournament.format === 'LIGA') {
      const teams = await prisma.team.findMany({
        where: { tournamentId: tournament.id },
        orderBy: { createdAt: 'asc' },
        select: { id: true, name: true },
      });

      if (teams.length < 2) {
        return res.status(400).json({
          message: 'At least 2 teams must be registered in the League before generating fixtures.',
        });
      }

      fixturesToCreate.push(
        ...generateRoundRobinFixtures(teams, {
          tournamentId: tournament.id,
          stage: 'LIGA',
          groupId: null,
          legs: resolvedLegs,
        })
      );
    } else if (tournament.format === 'GROUPS') {
      const groups = await prisma.group.findMany({
        where: { tournamentId: tournament.id },
        orderBy: { name: 'asc' },
        include: {
          teams: {
            orderBy: { createdAt: 'asc' },
            select: { id: true, name: true },
          },
        },
      });

      if (groups.length === 0) {
        return res.status(400).json({
          message: 'No groups exist for this tournament. Create groups and assign teams first.',
        });
      }

      const underpopulatedGroups = groups.filter((g) => g.teams.length < 2);
      if (underpopulatedGroups.length > 0) {
        const names = underpopulatedGroups.map((g) => `${g.name} (${g.teams.length})`).join(', ');
        return res.status(400).json({
          message: `Every group needs at least 2 assigned teams before generating group-stage fixtures. Incomplete groups: ${names}.`,
        });
      }

      for (const group of groups) {
        fixturesToCreate.push(
          ...generateRoundRobinFixtures(group.teams, {
            tournamentId: tournament.id,
            stage: 'GROUP',
            groupId: group.id,
            legs: resolvedLegs,
          })
        );
      }
    } else {
      return res.status(400).json({
        message: `Unsupported tournament format: ${tournament.format}.`,
      });
    }

    if (fixturesToCreate.length === 0) {
      return res.status(400).json({
        message: 'No fixtures could be generated from the current tournament teams.',
      });
    }

    // Persist atomically so partial generation can never occur
    const createdMatches = await prisma.$transaction(async (tx) => {
      if (existingMatches.length > 0 && regenerate === true) {
        await tx.match.deleteMany({
          where: {
            tournamentId: tournament.id,
            stage: targetStage,
          },
        });
      }

      if (tournament.leagueLegs !== resolvedLegs) {
        await tx.tournament.update({
          where: { id: tournament.id },
          data: { leagueLegs: resolvedLegs },
        });
      }

      await tx.match.createMany({
        data: fixturesToCreate,
      });

      return tx.match.findMany({
        where: { tournamentId: tournament.id },
        orderBy: [
          { legNumber: 'asc' },
          { roundNumber: 'asc' },
          { scheduledAt: 'asc' },
          { createdAt: 'asc' },
        ],
        include: MATCH_INCLUDE,
      });
    });

    return res.status(201).json({
      message: `${fixturesToCreate.length} ${resolvedLegs === 2 ? 'two-leg' : 'single-leg'} fixture${fixturesToCreate.length === 1 ? '' : 's'} generated successfully (unscheduled).`,
      tournamentId: tournament.id,
      format: tournament.format,
      leagueLegs: resolvedLegs,
      generatedCount: fixturesToCreate.length,
      matches: createdMatches.map(formatMatchResponse),
    });
  } catch (error) {
    console.error('GENERATE FIXTURES ERROR:', error);
    return res.status(500).json({
      message: 'Failed to generate tournament fixtures.',
    });
  }
}

/**
 * PATCH /api/matches/:matchId/schedule
 * Allows BDS (for their tournament) or SUPER_USER to schedule or reschedule a match
 * by setting its explicit date & time.
 *
 * Body: { scheduledAt: string } (valid ISO-8601 date-time string)
 */
export async function scheduleMatch(req, res) {
  try {
    const matchId = validateUuid(req.params.matchId);
    if (!matchId) {
      return res.status(400).json({ message: 'Invalid match ID.' });
    }

    const { scheduledAt } = req.body || {};

    if (scheduledAt === undefined || scheduledAt === null || String(scheduledAt).trim() === '') {
      return res.status(400).json({
        message: 'A valid match date and time (scheduledAt) are required.',
      });
    }

    const parsedDate = new Date(scheduledAt);
    if (Number.isNaN(parsedDate.getTime())) {
      return res.status(400).json({
        message: 'Invalid match date or time format.',
      });
    }

    const year = parsedDate.getUTCFullYear();
    if (year < 2020 || year > 2100) {
      return res.status(400).json({
        message: 'Scheduled year must be between 2020 and 2100.',
      });
    }

    const existing = await prisma.match.findUnique({
      where: { id: matchId },
      include: {
        tournament: {
          select: {
            id: true,
            campus: true,
            bdsId: true,
            format: true,
            status: true,
          },
        },
      },
    });

    if (!existing) {
      return res.status(404).json({ message: 'Match not found.' });
    }

    if (!canManageTournamentMatches(req.user, existing.tournament)) {
      return res.status(403).json({
        message: 'You are not authorized to schedule matches for this tournament.',
      });
    }

    if (['LIVE', 'FINISHED', 'CANCELLED'].includes(existing.status)) {
      return res.status(400).json({
        message: `Cannot schedule or reschedule a match with status ${existing.status}.`,
      });
    }

    const wasAlreadyScheduled = Boolean(existing.scheduledAt);

    const updated = await prisma.match.update({
      where: { id: matchId },
      data: {
        scheduledAt: parsedDate,
        status: 'SCHEDULED',
      },
      include: MATCH_INCLUDE,
    });

    return res.status(200).json({
      message: wasAlreadyScheduled
        ? 'Match rescheduled successfully.'
        : 'Match scheduled successfully.',
      match: formatMatchResponse(updated),
    });
  } catch (error) {
    console.error('SCHEDULE MATCH ERROR:', error);
    return res.status(500).json({
      message: 'Failed to update match schedule.',
    });
  }
}
