
import { prisma } from '../lib/prisma.js';
import {
  formatMatchResponse,
  generateRoundRobinFixtures,
} from '../utils/fixtureGenerator.js';
import {
  canManageTournamentScope,
  canViewTournamentScope,
  isValidUuid,
} from '../utils/teamAuthorization.js';

const VALID_MATCH_STAGES = [
  'LIGA',
  'GROUP',
  'ROUND_OF_16',
  'QUARTER_FINAL',
  'SEMI_FINAL',
  'PLAYOFF',
  'FINAL',
];
const VALID_EVENT_TYPES = ['GOAL', 'PENALTY_GOAL', 'OWN_GOAL', 'YELLOW_CARD', 'RED_CARD'];
const GOAL_EVENT_TYPES = ['GOAL', 'PENALTY_GOAL', 'OWN_GOAL'];
const ASSIST_ALLOWED_TYPES = ['GOAL', 'PENALTY_GOAL'];

const SAFE_PLAYER_SELECT = {
  id: true,
  firstName: true,
  lastName: true,
  intraLogin: true,
  avatarUrl: true,
  campus: true,
};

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

const MATCH_DETAIL_INCLUDE = {
  tournament: {
    select: {
      id: true,
      name: true,
      campus: true,
      format: true,
      status: true,
      bdsId: true,
    },
  },
  group: {
    select: {
      id: true,
      name: true,
    },
  },
  homeTeam: {
    select: {
      id: true,
      name: true,
      logoUrl: true,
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
  },
  awayTeam: {
    select: {
      id: true,
      name: true,
      logoUrl: true,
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
  },
  events: {
    orderBy: [{ minute: 'asc' }, { createdAt: 'asc' }],
    include: {
      team: {
        select: {
          id: true,
          name: true,
        },
      },
      player: {
        select: SAFE_PLAYER_SELECT,
      },
      assistPlayer: {
        select: SAFE_PLAYER_SELECT,
      },
    },
  },
};

function validateUuid(value) {
  return isValidUuid(value);
}

function canViewTournament(user, tournament) {
  return canViewTournamentScope(user, tournament);
}

function canManageTournamentMatches(user, tournament) {
  return canManageTournamentScope(user, tournament);
}

function sortMatchEventsChronologically(events = []) {
  return [...events].sort((a, b) => {
    const aHasMin = typeof a.minute === 'number';
    const bHasMin = typeof b.minute === 'number';
    if (aHasMin && bHasMin && a.minute !== b.minute) {
      return a.minute - b.minute;
    }
    if (aHasMin !== bHasMin) {
      return aHasMin ? -1 : 1;
    }
    return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
  });
}

function recalculateScoreFromEvents(homeTeamId, awayTeamId, events = []) {
  let homeScore = 0;
  let awayScore = 0;

  for (const ev of events) {
    if (ev.type === 'GOAL' || ev.type === 'PENALTY_GOAL') {
      if (ev.teamId === homeTeamId) homeScore += 1;
      else if (ev.teamId === awayTeamId) awayScore += 1;
    } else if (ev.type === 'OWN_GOAL') {
      // OWN_GOAL records the committing player's teamId; goal counts for the opposing side
      if (ev.teamId === homeTeamId) awayScore += 1;
      else if (ev.teamId === awayTeamId) homeScore += 1;
    }
  }

  return { homeScore, awayScore };
}

function formatDetailedMatch(match) {
  if (!match) return null;
  return formatMatchResponse({
    ...match,
    events: sortMatchEventsChronologically(match.events || []),
  });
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

    // 1. Validate required fields & formats
    if (
      !validateUuid(tournamentId) ||
      !stage ||
      !VALID_MATCH_STAGES.includes(stage) ||
      !roundNumber ||
      !validateUuid(homeTeamId) ||
      !validateUuid(awayTeamId)
    ) {
      return res.status(400).json({
        message: 'Valid tournamentId, stage, roundNumber, homeTeamId, and awayTeamId are required.',
      });
    }

    if (groupId !== undefined && groupId !== null && groupId !== '' && !validateUuid(groupId)) {
      return res.status(400).json({
        message: 'Invalid groupId.',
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

    // 5. Check tournament campus authorization & permissions
    if (!canManageTournamentMatches(req.user, tournament)) {
      return res.status(403).json({
        message: 'You are not authorized to create matches for this tournament.',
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

/**
 * GET /api/matches
 * Lists real matches across all tournaments the authenticated user is allowed to view.
 * Optional query filters: ?tournamentId=<uuid>&status=<SCHEDULED|LIVE|FINISHED|CANCELLED>
 */
export async function getMatches(req, res) {
  try {
    const { tournamentId: rawTournamentId, status: rawStatus } = req.query || {};
    const where = {};

    if (rawTournamentId) {
      const validTid = validateUuid(String(rawTournamentId));
      if (!validTid) {
        return res.status(400).json({ message: 'Invalid tournamentId filter.' });
      }
      where.tournamentId = validTid;
    }

    if (rawStatus) {
      const normalizedStatus = String(rawStatus).trim().toUpperCase();
      if (!['SCHEDULED', 'LIVE', 'FINISHED', 'CANCELLED'].includes(normalizedStatus)) {
        return res.status(400).json({ message: 'Invalid status filter.' });
      }
      where.status = normalizedStatus;
    }

    if (req.user.role === 'BDS') {
      if (!req.user.campus) {
        return res.status(200).json({ matches: [] });
      }
      where.tournament = { campus: req.user.campus };
    } else if (req.user.role === 'PLAYER') {
      if (!req.user.campus) {
        return res.status(200).json({ matches: [] });
      }
      where.tournament = {
        campus: req.user.campus,
        status: { in: ['REGISTRATION', 'READY_TO_START', 'ONGOING', 'COMPLETED'] },
      };
    }

    const matches = await prisma.match.findMany({
      where,
      include: {
        ...MATCH_INCLUDE,
        tournament: {
          select: {
            id: true,
            name: true,
            campus: true,
            format: true,
            status: true,
            bdsId: true,
          },
        },
        _count: {
          select: {
            events: true,
          },
        },
      },
    });

    const statusPriority = { LIVE: 0, SCHEDULED: 1, FINISHED: 2, CANCELLED: 3 };
    const sorted = matches.sort((a, b) => {
      const pa = statusPriority[a.status] ?? 9;
      const pb = statusPriority[b.status] ?? 9;
      if (pa !== pb) return pa - pb;
      if (a.scheduledAt && b.scheduledAt) {
        return new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime();
      }
      if (a.scheduledAt !== b.scheduledAt) {
        return a.scheduledAt ? -1 : 1;
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

    return res.status(200).json({
      matches: sorted.map((m) => ({
        ...formatMatchResponse(m),
        canManage: canManageTournamentMatches(req.user, m.tournament),
      })),
    });
  } catch (error) {
    console.error('GET MATCHES ERROR:', error);
    return res.status(500).json({ message: 'Failed to fetch matches.' });
  }
}

/**
 * GET /api/matches/:matchId
 * Returns full Match Center details: teams with real members, tournament/group,
 * live score, chronological MatchEvents, and `canManage` flag.
 */
export async function getMatchById(req, res) {
  try {
    const matchId = validateUuid(req.params.matchId);
    if (!matchId) {
      return res.status(400).json({ message: 'Invalid match ID.' });
    }

    const match = await prisma.match.findUnique({
      where: { id: matchId },
      include: MATCH_DETAIL_INCLUDE,
    });

    if (!match) {
      return res.status(404).json({ message: 'Match not found.' });
    }

    if (!canViewTournament(req.user, match.tournament)) {
      return res.status(403).json({
        message: 'You are not allowed to view this match.',
      });
    }

    return res.status(200).json({
      match: formatDetailedMatch(match),
      canManage: canManageTournamentMatches(req.user, match.tournament),
    });
  } catch (error) {
    console.error('GET MATCH BY ID ERROR:', error);
    return res.status(500).json({ message: 'Failed to fetch match details.' });
  }
}

/**
 * PATCH /api/matches/:matchId/start
 * Transitions a SCHEDULED match to LIVE so authorized BDS/SUPER_USER can record live events.
 */
export async function startMatch(req, res) {
  try {
    const matchId = validateUuid(req.params.matchId);
    if (!matchId) {
      return res.status(400).json({ message: 'Invalid match ID.' });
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
        message: 'You are not authorized to start this match.',
      });
    }

    if (existing.tournament?.status !== 'ONGOING') {
      return res.status(400).json({
        message: 'Cannot start this match because its tournament is not in progress.',
      });
    }

    if (existing.status === 'LIVE') {
      return res.status(400).json({ message: 'Match is already LIVE.' });
    }
    if (existing.status !== 'SCHEDULED') {
      return res.status(400).json({
        message: `Cannot start a match with status ${existing.status}.`,
      });
    }

    const updated = await prisma.match.update({
      where: { id: matchId },
      data: { status: 'LIVE' },
      include: MATCH_DETAIL_INCLUDE,
    });

    return res.status(200).json({
      message: 'Match started and is now LIVE.',
      match: formatDetailedMatch(updated),
    });
  } catch (error) {
    console.error('START MATCH ERROR:', error);
    return res.status(500).json({ message: 'Failed to start match.' });
  }
}

/**
 * POST /api/matches/:matchId/events
 * Records a live MatchEvent (GOAL, PENALTY_GOAL, OWN_GOAL, YELLOW_CARD, RED_CARD)
 * and atomically recalculates homeScore & awayScore from all persisted goal events.
 */
export async function addMatchEvent(req, res) {
  try {
    const matchId = validateUuid(req.params.matchId);
    if (!matchId) {
      return res.status(400).json({ message: 'Invalid match ID.' });
    }

    const { type, teamId, playerId, assistPlayerId, minute } = req.body || {};

    if (!type || !VALID_EVENT_TYPES.includes(type)) {
      return res.status(400).json({
        message: `Event type must be one of: ${VALID_EVENT_TYPES.join(', ')}.`,
      });
    }

    const validTeamId = validateUuid(teamId);
    if (!validTeamId) {
      return res.status(400).json({ message: 'A valid teamId is required.' });
    }

    const validPlayerId = validateUuid(playerId);
    if (!validPlayerId) {
      return res.status(400).json({ message: 'A valid playerId is required.' });
    }

    let validAssistPlayerId = null;
    if (assistPlayerId !== undefined && assistPlayerId !== null && String(assistPlayerId).trim() !== '') {
      if (!ASSIST_ALLOWED_TYPES.includes(type)) {
        return res.status(400).json({
          message: `Assists can only be recorded for ${ASSIST_ALLOWED_TYPES.join(' or ')} events.`,
        });
      }
      validAssistPlayerId = validateUuid(String(assistPlayerId));
      if (!validAssistPlayerId) {
        return res.status(400).json({ message: 'Invalid assistPlayerId.' });
      }
      if (validAssistPlayerId === validPlayerId) {
        return res.status(400).json({
          message: 'A player cannot assist their own goal.',
        });
      }
    }

    let resolvedMinute = null;
    if (minute !== undefined && minute !== null && String(minute).trim() !== '') {
      const parsedMinute = Number(minute);
      if (!Number.isInteger(parsedMinute) || parsedMinute < 0 || parsedMinute > 150) {
        return res.status(400).json({
          message: 'Match minute must be an integer between 0 and 150.',
        });
      }
      resolvedMinute = parsedMinute;
    }

    const match = await prisma.match.findUnique({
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

    if (!match) {
      return res.status(404).json({ message: 'Match not found.' });
    }

    if (!canManageTournamentMatches(req.user, match.tournament)) {
      return res.status(403).json({
        message: 'You are not authorized to record events for this match.',
      });
    }

    if (match.status !== 'LIVE') {
      return res.status(400).json({
        message: 'Match events can only be recorded while the match status is LIVE.',
      });
    }

    if (validTeamId !== match.homeTeamId && validTeamId !== match.awayTeamId) {
      return res.status(400).json({
        message: 'Selected team is not playing in this match.',
      });
    }

    // Verify player belongs strictly to the selected team in this tournament
    const playerMembership = await prisma.teamMember.findFirst({
      where: {
        tournamentId: match.tournamentId,
        teamId: validTeamId,
        userId: validPlayerId,
      },
    });

    if (!playerMembership) {
      return res.status(400).json({
        message: 'Selected player does not belong to the selected team.',
      });
    }

    if (validAssistPlayerId) {
      const assistMembership = await prisma.teamMember.findFirst({
        where: {
          tournamentId: match.tournamentId,
          teamId: validTeamId,
          userId: validAssistPlayerId,
        },
      });
      if (!assistMembership) {
        return res.status(400).json({
          message: 'Assist provider must belong to the same selected team.',
        });
      }
    }

    const result = await prisma.$transaction(async (tx) => {
      const createdEvent = await tx.matchEvent.create({
        data: {
          matchId: match.id,
          teamId: validTeamId,
          playerId: validPlayerId,
          assistPlayerId: validAssistPlayerId,
          type,
          minute: resolvedMinute,
        },
        include: {
          team: { select: { id: true, name: true } },
          player: { select: SAFE_PLAYER_SELECT },
          assistPlayer: { select: SAFE_PLAYER_SELECT },
        },
      });

      const allEvents = await tx.matchEvent.findMany({
        where: { matchId: match.id },
        select: { type: true, teamId: true },
      });

      const { homeScore, awayScore } = recalculateScoreFromEvents(
        match.homeTeamId,
        match.awayTeamId,
        allEvents
      );

      const matchUpdateData = { homeScore, awayScore };
      if (match.status === 'FINISHED') {
        matchUpdateData.winnerTeamId =
          homeScore > awayScore
            ? match.homeTeamId
            : awayScore > homeScore
              ? match.awayTeamId
              : null;
      }

      const updatedMatch = await tx.match.update({
        where: { id: match.id },
        data: matchUpdateData,
        include: MATCH_DETAIL_INCLUDE,
      });

      return { createdEvent, updatedMatch };
    });

    const eventLabelMap = {
      GOAL: 'Goal recorded.',
      PENALTY_GOAL: 'Penalty goal recorded.',
      OWN_GOAL: 'Own goal recorded.',
      YELLOW_CARD: 'Yellow card recorded.',
      RED_CARD: 'Red card recorded.',
    };

    return res.status(201).json({
      message: eventLabelMap[type] || 'Match event recorded.',
      event: result.createdEvent,
      match: formatDetailedMatch(result.updatedMatch),
    });
  } catch (error) {
    console.error('ADD MATCH EVENT ERROR:', error);
    return res.status(500).json({ message: 'Failed to record match event.' });
  }
}

/**
 * PATCH /api/matches/:matchId/events/:eventId
 * Updates an existing MatchEvent while the match is LIVE or FINISHED, validates team/player/assist
 * membership, and atomically recalculates homeScore, awayScore (and winnerTeamId when FINISHED)
 * from all persisted events without altering match status.
 */
export async function updateMatchEvent(req, res) {
  try {
    const matchId = validateUuid(req.params.matchId);
    if (!matchId) {
      return res.status(400).json({ message: 'Invalid match ID.' });
    }

    const eventId = validateUuid(req.params.eventId);
    if (!eventId) {
      return res.status(400).json({ message: 'Invalid event ID.' });
    }

    const match = await prisma.match.findUnique({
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

    if (!match) {
      return res.status(404).json({ message: 'Match not found.' });
    }

    if (!canManageTournamentMatches(req.user, match.tournament)) {
      return res.status(403).json({
        message: 'You are not authorized to edit events for this match.',
      });
    }

    if (!['LIVE', 'FINISHED'].includes(match.status)) {
      return res.status(400).json({
        message: 'Match events can only be edited when the match status is LIVE or FINISHED.',
      });
    }

    const existingEvent = await prisma.matchEvent.findFirst({
      where: {
        id: eventId,
        matchId: match.id,
      },
    });

    if (!existingEvent) {
      return res.status(404).json({
        message: 'Match event not found in this match.',
      });
    }

    const body = req.body || {};
    const nextType = body.type !== undefined ? body.type : existingEvent.type;
    const nextTeamIdRaw = body.teamId !== undefined ? body.teamId : existingEvent.teamId;
    const nextPlayerIdRaw = body.playerId !== undefined ? body.playerId : existingEvent.playerId;

    if (!nextType || !VALID_EVENT_TYPES.includes(nextType)) {
      return res.status(400).json({
        message: `Event type must be one of: ${VALID_EVENT_TYPES.join(', ')}.`,
      });
    }

    const validTeamId = validateUuid(nextTeamIdRaw);
    if (!validTeamId) {
      return res.status(400).json({ message: 'A valid teamId is required.' });
    }

    if (validTeamId !== match.homeTeamId && validTeamId !== match.awayTeamId) {
      return res.status(400).json({
        message: 'Selected team is not playing in this match.',
      });
    }

    const validPlayerId = validateUuid(nextPlayerIdRaw);
    if (!validPlayerId) {
      return res.status(400).json({ message: 'A valid playerId is required.' });
    }

    let validAssistPlayerId = null;
    const rawAssist =
      body.assistPlayerId !== undefined ? body.assistPlayerId : existingEvent.assistPlayerId;

    if (rawAssist !== undefined && rawAssist !== null && String(rawAssist).trim() !== '') {
      if (!ASSIST_ALLOWED_TYPES.includes(nextType)) {
        // Automatically clear assist if switching a goal to OWN_GOAL or a card without explicit invalid assist
        if (body.assistPlayerId !== undefined && body.assistPlayerId !== null && String(body.assistPlayerId).trim() !== '') {
          return res.status(400).json({
            message: `Assists can only be recorded for ${ASSIST_ALLOWED_TYPES.join(' or ')} events.`,
          });
        }
        validAssistPlayerId = null;
      } else {
        validAssistPlayerId = validateUuid(String(rawAssist));
        if (!validAssistPlayerId) {
          return res.status(400).json({ message: 'Invalid assistPlayerId.' });
        }
        if (validAssistPlayerId === validPlayerId) {
          return res.status(400).json({
            message: 'A player cannot assist their own goal.',
          });
        }
      }
    }

    let resolvedMinute = existingEvent.minute;
    if (body.minute !== undefined) {
      if (body.minute === null || String(body.minute).trim() === '') {
        resolvedMinute = null;
      } else {
        const parsedMinute = Number(body.minute);
        if (!Number.isInteger(parsedMinute) || parsedMinute < 0 || parsedMinute > 150) {
          return res.status(400).json({
            message: 'Match minute must be an integer between 0 and 150.',
          });
        }
        resolvedMinute = parsedMinute;
      }
    }

    // Verify selected player strictly belongs to the selected team in this tournament
    const playerMembership = await prisma.teamMember.findFirst({
      where: {
        tournamentId: match.tournamentId,
        teamId: validTeamId,
        userId: validPlayerId,
      },
    });

    if (!playerMembership) {
      return res.status(400).json({
        message: 'Selected player does not belong to the selected team.',
      });
    }

    if (validAssistPlayerId) {
      const assistMembership = await prisma.teamMember.findFirst({
        where: {
          tournamentId: match.tournamentId,
          teamId: validTeamId,
          userId: validAssistPlayerId,
        },
      });
      if (!assistMembership) {
        return res.status(400).json({
          message: 'Assist provider must belong to the same selected team.',
        });
      }
    }

    const result = await prisma.$transaction(async (tx) => {
      const updatedEvent = await tx.matchEvent.update({
        where: { id: existingEvent.id },
        data: {
          teamId: validTeamId,
          playerId: validPlayerId,
          assistPlayerId: validAssistPlayerId,
          type: nextType,
          minute: resolvedMinute,
        },
        include: {
          team: { select: { id: true, name: true } },
          player: { select: SAFE_PLAYER_SELECT },
          assistPlayer: { select: SAFE_PLAYER_SELECT },
        },
      });

      const allEvents = await tx.matchEvent.findMany({
        where: { matchId: match.id },
        select: { type: true, teamId: true },
      });

      const { homeScore, awayScore } = recalculateScoreFromEvents(
        match.homeTeamId,
        match.awayTeamId,
        allEvents
      );

      const matchUpdateData = { homeScore, awayScore };
      if (match.status === 'FINISHED') {
        matchUpdateData.winnerTeamId =
          homeScore > awayScore
            ? match.homeTeamId
            : awayScore > homeScore
              ? match.awayTeamId
              : null;
      }

      const updatedMatch = await tx.match.update({
        where: { id: match.id },
        data: matchUpdateData,
        include: MATCH_DETAIL_INCLUDE,
      });

      return { updatedEvent, updatedMatch };
    });

    const updateLabelMap = {
      GOAL: 'Goal updated.',
      PENALTY_GOAL: 'Penalty goal updated.',
      OWN_GOAL: 'Own goal updated.',
      YELLOW_CARD: 'Yellow card updated.',
      RED_CARD: 'Red card updated.',
    };

    return res.status(200).json({
      message: updateLabelMap[nextType] || 'Match event updated.',
      event: result.updatedEvent,
      match: formatDetailedMatch(result.updatedMatch),
    });
  } catch (error) {
    console.error('UPDATE MATCH EVENT ERROR:', error);
    return res.status(500).json({ message: 'Failed to update match event.' });
  }
}

/**
 * DELETE /api/matches/:matchId/events/:eventId
 * Deletes a single persisted MatchEvent while the match is LIVE or FINISHED and atomically
 * recalculates homeScore, awayScore (and winnerTeamId when FINISHED) from remaining events.
 */
export async function deleteMatchEvent(req, res) {
  try {
    const matchId = validateUuid(req.params.matchId);
    if (!matchId) {
      return res.status(400).json({ message: 'Invalid match ID.' });
    }

    const eventId = validateUuid(req.params.eventId);
    if (!eventId) {
      return res.status(400).json({ message: 'Invalid event ID.' });
    }

    const match = await prisma.match.findUnique({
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

    if (!match) {
      return res.status(404).json({ message: 'Match not found.' });
    }

    if (!canManageTournamentMatches(req.user, match.tournament)) {
      return res.status(403).json({
        message: 'You are not authorized to delete events for this match.',
      });
    }

    if (!['LIVE', 'FINISHED'].includes(match.status)) {
      return res.status(400).json({
        message: 'Match events can only be deleted when the match status is LIVE or FINISHED.',
      });
    }

    const existingEvent = await prisma.matchEvent.findFirst({
      where: {
        id: eventId,
        matchId: match.id,
      },
    });

    if (!existingEvent) {
      return res.status(404).json({
        message: 'Match event not found in this match.',
      });
    }

    const updatedMatch = await prisma.$transaction(async (tx) => {
      await tx.matchEvent.delete({
        where: { id: existingEvent.id },
      });

      const remainingEvents = await tx.matchEvent.findMany({
        where: { matchId: match.id },
        select: { type: true, teamId: true },
      });

      const { homeScore, awayScore } = recalculateScoreFromEvents(
        match.homeTeamId,
        match.awayTeamId,
        remainingEvents
      );

      const matchUpdateData = { homeScore, awayScore };
      if (match.status === 'FINISHED') {
        matchUpdateData.winnerTeamId =
          homeScore > awayScore
            ? match.homeTeamId
            : awayScore > homeScore
              ? match.awayTeamId
              : null;
      }

      return tx.match.update({
        where: { id: match.id },
        data: matchUpdateData,
        include: MATCH_DETAIL_INCLUDE,
      });
    });

    return res.status(200).json({
      message: 'Match event deleted.',
      deletedEventId: existingEvent.id,
      match: formatDetailedMatch(updatedMatch),
    });
  } catch (error) {
    console.error('DELETE MATCH EVENT ERROR:', error);
    return res.status(500).json({ message: 'Failed to delete match event.' });
  }
}

/**
 * PATCH /api/matches/:matchId/finish
 * Transitions a LIVE match to FINISHED, recalculating final score from persisted goal events,
 * setting winnerTeamId (or null for draw), and locking further live event entry.
 */
export async function finishMatch(req, res) {
  try {
    const matchId = validateUuid(req.params.matchId);
    if (!matchId) {
      return res.status(400).json({ message: 'Invalid match ID.' });
    }

    const match = await prisma.match.findUnique({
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

    if (!match) {
      return res.status(404).json({ message: 'Match not found.' });
    }

    if (!canManageTournamentMatches(req.user, match.tournament)) {
      return res.status(403).json({
        message: 'You are not authorized to finish this match.',
      });
    }

    if (match.status === 'FINISHED') {
      return res.status(400).json({ message: 'Match is already FINISHED.' });
    }
    if (match.status !== 'LIVE') {
      return res.status(400).json({
        message: 'Only a LIVE match can be finished.',
      });
    }

    const updatedMatch = await prisma.$transaction(async (tx) => {
      const allEvents = await tx.matchEvent.findMany({
        where: { matchId: match.id },
        select: { type: true, teamId: true },
      });

      const { homeScore, awayScore } = recalculateScoreFromEvents(
        match.homeTeamId,
        match.awayTeamId,
        allEvents
      );

      let winnerTeamId = null;
      if (homeScore > awayScore) winnerTeamId = match.homeTeamId;
      else if (awayScore > homeScore) winnerTeamId = match.awayTeamId;

      return tx.match.update({
        where: { id: match.id },
        data: {
          status: 'FINISHED',
          homeScore,
          awayScore,
          winnerTeamId,
        },
        include: MATCH_DETAIL_INCLUDE,
      });
    });

    return res.status(200).json({
      message: 'Match finished and final result saved.',
      match: formatDetailedMatch(updatedMatch),
    });
  } catch (error) {
    console.error('FINISH MATCH ERROR:', error);
    return res.status(500).json({ message: 'Failed to finish match.' });
  }
}

const KNOCKOUT_NEXT_STAGE = {
  ROUND_OF_16: 'QUARTER_FINAL',
  QUARTER_FINAL: 'SEMI_FINAL',
  SEMI_FINAL: 'FINAL',
};

const KNOCKOUT_STAGE_LABELS = {
  ROUND_OF_16: 'Round of 16',
  QUARTER_FINAL: 'Quarter-finals',
  SEMI_FINAL: 'Semi-finals',
  PLAYOFF: 'Third-Place Match',
  FINAL: 'Final',
};

const PROPAGATION_STAGE_SET = new Set(['ROUND_OF_16', 'QUARTER_FINAL', 'SEMI_FINAL']);

class ResultValidationError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function validateGoalEventsPayload(rawGoalEvents, match) {
  if (!Array.isArray(rawGoalEvents)) {
    throw new ResultValidationError(400, 'goalEvents must be an array.');
  }

  const normalized = [];
  const playerIdsToVerify = [];

  for (let i = 0; i < rawGoalEvents.length; i += 1) {
    const item = rawGoalEvents[i] || {};
    const type = item.type;
    if (!type || !GOAL_EVENT_TYPES.includes(type)) {
      throw new ResultValidationError(
        400,
        `Goal event #${i + 1}: type must be one of ${GOAL_EVENT_TYPES.join(', ')}.`
      );
    }

    const validTeamId = validateUuid(item.teamId);
    if (!validTeamId || (validTeamId !== match.homeTeamId && validTeamId !== match.awayTeamId)) {
      throw new ResultValidationError(
        400,
        `Goal event #${i + 1}: scoring team must be one of the two match clubs.`
      );
    }

    const validPlayerId = validateUuid(item.playerId);
    if (!validPlayerId) {
      throw new ResultValidationError(400, `Goal event #${i + 1}: valid scorer playerId is required.`);
    }

    let validAssistId = null;
    if (
      item.assistPlayerId !== undefined &&
      item.assistPlayerId !== null &&
      String(item.assistPlayerId).trim() !== ''
    ) {
      if (!ASSIST_ALLOWED_TYPES.includes(type)) {
        throw new ResultValidationError(
          400,
          `Goal event #${i + 1}: assists can only be recorded for GOAL or PENALTY_GOAL.`
        );
      }
      validAssistId = validateUuid(String(item.assistPlayerId));
      if (!validAssistId) {
        throw new ResultValidationError(400, `Goal event #${i + 1}: invalid assistPlayerId.`);
      }
      if (validAssistId === validPlayerId) {
        throw new ResultValidationError(
          400,
          `Goal event #${i + 1}: scorer and assister cannot be the same player.`
        );
      }
    }

    let resolvedMinute = null;
    if (item.minute !== undefined && item.minute !== null && String(item.minute).trim() !== '') {
      const parsedMin = Number(item.minute);
      if (!Number.isInteger(parsedMin) || parsedMin < 0 || parsedMin > 150) {
        throw new ResultValidationError(
          400,
          `Goal event #${i + 1}: match minute must be an integer between 0 and 150.`
        );
      }
      resolvedMinute = parsedMin;
    }

    const validEventId = item.id && validateUuid(String(item.id)) ? String(item.id) : null;
    playerIdsToVerify.push({ teamId: validTeamId, playerId: validPlayerId, index: i, role: 'scorer' });
    if (validAssistId) {
      playerIdsToVerify.push({ teamId: validTeamId, playerId: validAssistId, index: i, role: 'assister' });
    }

    normalized.push({
      id: validEventId,
      type,
      teamId: validTeamId,
      playerId: validPlayerId,
      assistPlayerId: validAssistId,
      minute: resolvedMinute,
    });
  }

  // Verify all scorers and assisters belong to their credited team in this tournament
  if (playerIdsToVerify.length > 0) {
    const uniquePlayerIds = [...new Set(playerIdsToVerify.map((p) => p.playerId))];
    const memberships = await prisma.teamMember.findMany({
      where: {
        tournamentId: match.tournamentId,
        teamId: { in: [match.homeTeamId, match.awayTeamId] },
        userId: { in: uniquePlayerIds },
      },
      select: { teamId: true, userId: true },
    });
    const memberSet = new Set(memberships.map((m) => `${m.teamId}:${m.userId}`));

    for (const check of playerIdsToVerify) {
      if (!memberSet.has(`${check.teamId}:${check.playerId}`)) {
        throw new ResultValidationError(
          400,
          `Goal event #${check.index + 1}: ${check.role} must be an active member of the credited team.`
        );
      }
    }
  }

  return normalized;
}

async function applyKnockoutPropagation(tx, editedMatch, { oldWinnerId, newWinnerId }) {
  if (!PROPAGATION_STAGE_SET.has(editedMatch.stage) || oldWinnerId === newWinnerId) {
    return {
      updatedDownstreamMatches: [],
      blockedDownstreamMatches: [],
      propagationWarning: null,
    };
  }

  const allKnockoutMatches = await tx.match.findMany({
    where: {
      tournamentId: editedMatch.tournamentId,
      stage: { in: ['ROUND_OF_16', 'QUARTER_FINAL', 'SEMI_FINAL', 'PLAYOFF', 'FINAL'] },
    },
    include: MATCH_INCLUDE,
    orderBy: [{ roundNumber: 'asc' }, { createdAt: 'asc' }],
  });

  const oldLoserId = oldWinnerId
    ? oldWinnerId === editedMatch.homeTeamId
      ? editedMatch.awayTeamId
      : editedMatch.homeTeamId
    : null;
  const newLoserId = newWinnerId
    ? newWinnerId === editedMatch.homeTeamId
      ? editedMatch.awayTeamId
      : editedMatch.homeTeamId
    : null;

  const queue = [];
  if (oldWinnerId && KNOCKOUT_NEXT_STAGE[editedMatch.stage]) {
    queue.push({
      targetStage: KNOCKOUT_NEXT_STAGE[editedMatch.stage],
      oldTeamId: oldWinnerId,
      newTeamId: newWinnerId,
    });
  }
  if (editedMatch.stage === 'SEMI_FINAL' && oldLoserId) {
    queue.push({
      targetStage: 'PLAYOFF',
      oldTeamId: oldLoserId,
      newTeamId: newLoserId,
    });
  }

  const plannedUpdates = [];
  const blockedMatches = [];
  const seenBlockedIds = new Set();
  const seenUpdateIds = new Set();

  while (queue.length > 0) {
    const edge = queue.shift();
    const candidates = allKnockoutMatches.filter(
      (m) =>
        m.stage === edge.targetStage &&
        (m.homeTeamId === edge.oldTeamId || m.awayTeamId === edge.oldTeamId)
    );

    for (const candidate of candidates) {
      if (candidate.status === 'LIVE' || candidate.status === 'FINISHED') {
        if (!seenBlockedIds.has(candidate.id)) {
          seenBlockedIds.add(candidate.id);
          blockedMatches.push(candidate);
        }
        continue;
      }

      if (candidate.status !== 'SCHEDULED') {
        continue;
      }

      if (!edge.newTeamId) {
        throw new ResultValidationError(
          400,
          `Cannot set a knockout draw because downstream fixture (${KNOCKOUT_STAGE_LABELS[candidate.stage] || candidate.stage}) already references the advancing team.`
        );
      }

      const slotField = candidate.homeTeamId === edge.oldTeamId ? 'homeTeamId' : 'awayTeamId';
      const otherTeamId = slotField === 'homeTeamId' ? candidate.awayTeamId : candidate.homeTeamId;
      if (edge.newTeamId === otherTeamId) {
        throw new ResultValidationError(
          409,
          `Cannot assign the same club twice in downstream fixture (${KNOCKOUT_STAGE_LABELS[candidate.stage] || candidate.stage}).`
        );
      }

      if (!seenUpdateIds.has(candidate.id)) {
        seenUpdateIds.add(candidate.id);
        plannedUpdates.push({
          match: candidate,
          slotField,
          oldTeamId: edge.oldTeamId,
          newTeamId: edge.newTeamId,
        });

        const nextHop = candidate.stage !== 'PLAYOFF' ? KNOCKOUT_NEXT_STAGE[candidate.stage] : null;
        if (nextHop) {
          queue.push({
            targetStage: nextHop,
            oldTeamId: edge.oldTeamId,
            newTeamId: edge.newTeamId,
          });
        }
      }
    }
  }

  // Stop automatic propagation cleanly if any affected downstream match is LIVE or FINISHED
  if (blockedMatches.length > 0) {
    const formattedBlocked = blockedMatches.map((m) => ({
      id: m.id,
      stage: m.stage,
      stageLabel: KNOCKOUT_STAGE_LABELS[m.stage] || m.stage,
      status: m.status,
      homeTeam: m.homeTeam,
      awayTeam: m.awayTeam,
    }));
    const descList = formattedBlocked
      .map(
        (m) =>
          `${m.stageLabel} (${m.homeTeam?.name || 'Home'} vs ${m.awayTeam?.name || 'Away'} · ${m.status})`
      )
      .join(', ');
    return {
      updatedDownstreamMatches: [],
      blockedDownstreamMatches: formattedBlocked,
      propagationWarning: `Match result updated, but automatic bracket propagation stopped because downstream fixture(s) are already active or completed and require administrative review: ${descList}.`,
    };
  }

  const updatedDownstreamMatches = [];
  for (const plan of plannedUpdates) {
    const saved = await tx.match.update({
      where: { id: plan.match.id },
      data: { [plan.slotField]: plan.newTeamId },
      include: MATCH_INCLUDE,
    });
    updatedDownstreamMatches.push({
      id: saved.id,
      stage: saved.stage,
      stageLabel: KNOCKOUT_STAGE_LABELS[saved.stage] || saved.stage,
      status: saved.status,
      homeTeam: saved.homeTeam,
      awayTeam: saved.awayTeam,
    });
  }

  return {
    updatedDownstreamMatches,
    blockedDownstreamMatches: [],
    propagationWarning: null,
  };
}

/**
 * PATCH /api/matches/:matchId/result
 * Allows SUPER_USER or the tournament's owning campus BDS to update homeScore, awayScore,
 * and optional goal events (GOAL, PENALTY_GOAL, OWN_GOAL) on a FINISHED match while keeping
 * status FINISHED, preserving all YELLOW_CARD and RED_CARD events, and propagating
 * knockout qualification changes transactionally across unstarted downstream fixtures.
 */
export async function updateFinishedMatchResult(req, res) {
  try {
    const matchId = validateUuid(req.params.matchId);
    if (!matchId) {
      return res.status(400).json({ message: 'Invalid match ID.' });
    }

    const {
      homeScore: rawHomeScore,
      awayScore: rawAwayScore,
      goalEvents: rawGoalEvents,
    } = req.body || {};

    if (
      rawHomeScore === undefined ||
      rawHomeScore === null ||
      rawHomeScore === '' ||
      rawAwayScore === undefined ||
      rawAwayScore === null ||
      rawAwayScore === ''
    ) {
      return res.status(400).json({
        message: 'Both homeScore and awayScore are required integers.',
      });
    }

    const homeScore = Number(rawHomeScore);
    const awayScore = Number(rawAwayScore);
    if (
      !Number.isInteger(homeScore) ||
      homeScore < 0 ||
      homeScore > 99 ||
      !Number.isInteger(awayScore) ||
      awayScore < 0 ||
      awayScore > 99
    ) {
      return res.status(400).json({
        message: 'Scores must be valid non-negative integers between 0 and 99.',
      });
    }

    const match = await prisma.match.findUnique({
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

    if (!match) {
      return res.status(404).json({ message: 'Match not found.' });
    }

    if (!canManageTournamentMatches(req.user, match.tournament)) {
      return res.status(403).json({
        message: 'You are not authorized to edit the result of this match.',
      });
    }

    if (match.status !== 'FINISHED') {
      return res.status(400).json({
        message: 'Only FINISHED matches can have their final result edited directly.',
      });
    }

    let normalizedGoalEvents = null;
    if (rawGoalEvents !== undefined) {
      normalizedGoalEvents = await validateGoalEventsPayload(rawGoalEvents, match);
      const { homeScore: eventHome, awayScore: eventAway } = recalculateScoreFromEvents(
        match.homeTeamId,
        match.awayTeamId,
        normalizedGoalEvents
      );
      if (homeScore < eventHome || awayScore < eventAway) {
        return res.status(400).json({
          message: `Final score (${homeScore}–${awayScore}) cannot be lower than recorded goal events (${eventHome}–${eventAway}).`,
        });
      }
    }

    const oldWinnerId =
      match.winnerTeamId ||
      (match.homeScore > match.awayScore
        ? match.homeTeamId
        : match.awayScore > match.homeScore
          ? match.awayTeamId
          : null);

    let newWinnerId = null;
    if (homeScore > awayScore) newWinnerId = match.homeTeamId;
    else if (awayScore > homeScore) newWinnerId = match.awayTeamId;

    const txResult = await prisma.$transaction(async (tx) => {
      if (normalizedGoalEvents !== null) {
        const existingGoals = await tx.matchEvent.findMany({
          where: { matchId: match.id, type: { in: GOAL_EVENT_TYPES } },
          select: { id: true },
        });
        const existingGoalIds = new Set(existingGoals.map((g) => g.id));
        const keptGoalIds = new Set(
          normalizedGoalEvents.map((g) => g.id).filter((id) => id && existingGoalIds.has(id))
        );

        const toDeleteIds = [...existingGoalIds].filter((id) => !keptGoalIds.has(id));
        if (toDeleteIds.length > 0) {
          await tx.matchEvent.deleteMany({
            where: { id: { in: toDeleteIds }, matchId: match.id },
          });
        }

        for (const item of normalizedGoalEvents) {
          if (item.id && existingGoalIds.has(item.id)) {
            await tx.matchEvent.update({
              where: { id: item.id },
              data: {
                type: item.type,
                teamId: item.teamId,
                playerId: item.playerId,
                assistPlayerId: item.assistPlayerId,
                minute: item.minute,
              },
            });
          } else {
            await tx.matchEvent.create({
              data: {
                matchId: match.id,
                type: item.type,
                teamId: item.teamId,
                playerId: item.playerId,
                assistPlayerId: item.assistPlayerId,
                minute: item.minute,
              },
            });
          }
        }
      }

      const propagation = await applyKnockoutPropagation(tx, match, {
        oldWinnerId,
        newWinnerId,
      });

      const updatedMatch = await tx.match.update({
        where: { id: match.id },
        data: {
          homeScore,
          awayScore,
          winnerTeamId: newWinnerId,
        },
        include: MATCH_DETAIL_INCLUDE,
      });

      return {
        updatedMatch,
        ...propagation,
      };
    });

    return res.status(200).json({
      message: txResult.propagationWarning || 'Finished match result updated.',
      match: formatDetailedMatch(txResult.updatedMatch),
      updatedDownstreamMatches: txResult.updatedDownstreamMatches,
      blockedDownstreamMatches: txResult.blockedDownstreamMatches,
      propagationWarning: txResult.propagationWarning,
    });
  } catch (error) {
    if (error instanceof ResultValidationError) {
      return res.status(error.status).json({ message: error.message });
    }
    console.error('UPDATE FINISHED RESULT ERROR:', error);
    return res.status(500).json({ message: 'Failed to update finished match result.' });
  }
}

function buildStandingsRows(teamList, finishedMatchList) {
  const rowsByTeamId = new Map();
  let order = 0;

  function ensureRow(teamId, fallback = null) {
    if (!rowsByTeamId.has(teamId)) {
      rowsByTeamId.set(teamId, {
        teamId,
        teamName: fallback?.name || 'Club',
        logoUrl: fallback?.logoUrl || null,
        groupId: fallback?.groupId || null,
        order: order++,
        played: 0,
        wins: 0,
        draws: 0,
        losses: 0,
        goalsFor: 0,
        goalsAgainst: 0,
        goalDifference: 0,
        points: 0,
      });
    }
    return rowsByTeamId.get(teamId);
  }

  for (const team of teamList) {
    ensureRow(team.id, team);
  }

  for (const match of finishedMatchList) {
    if (match.status !== 'FINISHED') continue;
    const home = rowsByTeamId.get(match.homeTeamId);
    const away = rowsByTeamId.get(match.awayTeamId);
    if (!home || !away) continue;

    const hs = Number(match.homeScore ?? 0);
    const as = Number(match.awayScore ?? 0);

    home.played += 1;
    away.played += 1;
    home.goalsFor += hs;
    home.goalsAgainst += as;
    away.goalsFor += as;
    away.goalsAgainst += hs;

    if (hs > as) {
      home.wins += 1;
      home.points += 3;
      away.losses += 1;
    } else if (hs < as) {
      away.wins += 1;
      away.points += 3;
      home.losses += 1;
    } else {
      home.draws += 1;
      away.draws += 1;
      home.points += 1;
      away.points += 1;
    }

    home.goalDifference = home.goalsFor - home.goalsAgainst;
    away.goalDifference = away.goalsFor - away.goalsAgainst;
  }

  const rows = Array.from(rowsByTeamId.values());
  const anyPlayed = rows.some((r) => r.played > 0);
  if (!anyPlayed) {
    return rows.sort((a, b) => a.order - b.order);
  }

  return rows.sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.goalDifference !== a.goalDifference) return b.goalDifference - a.goalDifference;
    if (b.goalsFor !== a.goalsFor) return b.goalsFor - a.goalsFor;
    return a.teamName.localeCompare(b.teamName);
  });
}

/**
 * GET /api/tournaments/:tournamentId/statistics
 * Computes real tournament overview metrics, completed-match team standings,
 * and player statistics (goals, assists, yellow cards, red cards) strictly from
 * persisted Match and MatchEvent rows.
 */
export async function getTournamentStatistics(req, res) {
  try {
    const tournamentId = validateUuid(req.params.tournamentId);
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
      },
    });

    if (!tournament) {
      return res.status(404).json({ message: 'Tournament not found.' });
    }

    if (!canViewTournament(req.user, tournament)) {
      return res.status(403).json({
        message: 'You are not allowed to view statistics for this tournament.',
      });
    }

    const [teams, groups, matches, events, memberships] = await Promise.all([
      prisma.team.findMany({
        where: { tournamentId },
        orderBy: { createdAt: 'asc' },
        select: { id: true, name: true, logoUrl: true, groupId: true },
      }),
      tournament.format === 'GROUPS'
        ? prisma.group.findMany({
            where: { tournamentId },
            orderBy: { name: 'asc' },
            select: { id: true, name: true },
          })
        : Promise.resolve([]),
      prisma.match.findMany({
        where: { tournamentId },
        select: {
          id: true,
          stage: true,
          status: true,
          groupId: true,
          homeTeamId: true,
          awayTeamId: true,
          homeScore: true,
          awayScore: true,
        },
      }),
      prisma.matchEvent.findMany({
        where: { match: { tournamentId } },
        include: {
          player: { select: SAFE_PLAYER_SELECT },
          assistPlayer: { select: SAFE_PLAYER_SELECT },
          team: { select: { id: true, name: true } },
          match: { select: { id: true, status: true } },
        },
      }),
      prisma.teamMember.findMany({
        where: { tournamentId },
        include: {
          user: { select: SAFE_PLAYER_SELECT },
          team: { select: { id: true, name: true } },
        },
      }),
    ]);

    const overview = {
      totalMatches: matches.length,
      scheduledMatches: 0,
      liveMatches: 0,
      finishedMatches: 0,
      cancelledMatches: 0,
      totalGoals: 0,
      finishedGoals: 0,
    };

    for (const m of matches) {
      if (m.status === 'SCHEDULED') overview.scheduledMatches += 1;
      else if (m.status === 'LIVE') {
        overview.liveMatches += 1;
        overview.totalGoals += (m.homeScore ?? 0) + (m.awayScore ?? 0);
      } else if (m.status === 'FINISHED') {
        overview.finishedMatches += 1;
        const g = (m.homeScore ?? 0) + (m.awayScore ?? 0);
        overview.totalGoals += g;
        overview.finishedGoals += g;
      } else if (m.status === 'CANCELLED') {
        overview.cancelledMatches += 1;
      }
    }

    // Team standings: strictly FINISHED matches only (LIVE matches excluded)
    const finishedMatches = matches.filter((m) => m.status === 'FINISHED');
    const teamStats =
      tournament.format === 'LIGA'
        ? buildStandingsRows(teams, finishedMatches)
        : buildStandingsRows(teams, finishedMatches);

    const groupStandings =
      tournament.format === 'GROUPS'
        ? groups.map((group) => {
            const gTeams = teams.filter((t) => t.groupId === group.id);
            const gTeamIds = new Set(gTeams.map((t) => t.id));
            const gMatches = finishedMatches.filter(
              (m) =>
                m.stage === 'GROUP' &&
                m.groupId === group.id &&
                gTeamIds.has(m.homeTeamId) &&
                gTeamIds.has(m.awayTeamId)
            );
            return {
              groupId: group.id,
              groupName: group.name,
              standings: buildStandingsRows(gTeams, gMatches),
            };
          })
        : [];

    // Aggregate player statistics from persisted MatchEvent rows (LIVE & FINISHED matches)
    const playerMap = new Map();
    function ensurePlayerStat(userObj, teamObj, memberRole = null) {
      if (!userObj?.id) return null;
      if (!playerMap.has(userObj.id)) {
        playerMap.set(userObj.id, {
          playerId: userObj.id,
          firstName: userObj.firstName || '',
          lastName: userObj.lastName || '',
          intraLogin: userObj.intraLogin || null,
          avatarUrl: userObj.avatarUrl || null,
          teamId: teamObj?.id || null,
          teamName: teamObj?.name || '',
          role: memberRole,
          goals: 0,
          ownGoals: 0,
          assists: 0,
          yellowCards: 0,
          redCards: 0,
        });
      }
      return playerMap.get(userObj.id);
    }

    for (const member of memberships) {
      ensurePlayerStat(member.user, member.team, member.role);
    }

    for (const ev of events) {
      if (ev.match?.status === 'CANCELLED') continue;
      const actor = ensurePlayerStat(ev.player, ev.team);
      if (actor) {
        if (ev.type === 'GOAL' || ev.type === 'PENALTY_GOAL') {
          actor.goals += 1;
        } else if (ev.type === 'OWN_GOAL') {
          actor.ownGoals += 1;
        } else if (ev.type === 'YELLOW_CARD') {
          actor.yellowCards += 1;
        } else if (ev.type === 'RED_CARD') {
          actor.redCards += 1;
        }
      }

      if (ev.assistPlayerId && ev.assistPlayer && ASSIST_ALLOWED_TYPES.includes(ev.type)) {
        const assister = ensurePlayerStat(ev.assistPlayer, ev.team);
        if (assister) {
          assister.assists += 1;
        }
      }
    }

    const playerStats = Array.from(playerMap.values()).sort((a, b) => {
      if (b.goals !== a.goals) return b.goals - a.goals;
      if (b.assists !== a.assists) return b.assists - a.assists;
      const nameA = `${a.firstName} ${a.lastName}`.trim();
      const nameB = `${b.firstName} ${b.lastName}`.trim();
      return nameA.localeCompare(nameB);
    });

    const topScorers = playerStats
      .filter((p) => p.goals > 0)
      .sort((a, b) => {
        if (b.goals !== a.goals) return b.goals - a.goals;
        if (b.assists !== a.assists) return b.assists - a.assists;
        return `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`);
      });

    const topAssists = playerStats
      .filter((p) => p.assists > 0)
      .sort((a, b) => {
        if (b.assists !== a.assists) return b.assists - a.assists;
        if (b.goals !== a.goals) return b.goals - a.goals;
        return `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`);
      });

    return res.status(200).json({
      tournamentId: tournament.id,
      format: tournament.format,
      overview,
      teamStats,
      groupStandings,
      playerStats,
      topScorers,
      topAssists,
    });
  } catch (error) {
    console.error('GET TOURNAMENT STATISTICS ERROR:', error);
    return res.status(500).json({ message: 'Failed to load tournament statistics.' });
  }
}

const KNOCKOUT_STAGE_DEPTH = {
  ROUND_OF_16: 1,
  QUARTER_FINAL: 2,
  SEMI_FINAL: 3,
  PLAYOFF: 4,
  FINAL: 4,
};

function resolveEffectiveMatchWinnerId(match) {
  if (!match) return null;
  if (match.winnerTeamId) return match.winnerTeamId;
  if (match.status === 'FINISHED') {
    if (Number(match.homeScore) > Number(match.awayScore)) return match.homeTeamId;
    if (Number(match.awayScore) > Number(match.homeScore)) return match.awayTeamId;
  }
  return null;
}

/**
 * Computes MatchEvent counts and any downstream knockout fixtures invalidated if `match` is deleted.
 */
async function analyzeMatchDeletionImpact(db, match) {
  const eventsCount = await db.matchEvent.count({ where: { matchId: match.id } });

  if (!PROPAGATION_STAGE_SET.has(match.stage)) {
    return {
      eventsCount,
      hasDownstreamImpact: false,
      hasLiveOrFinishedDownstream: false,
      downstreamMatches: [],
    };
  }

  const allKnockoutMatches = await db.match.findMany({
    where: {
      tournamentId: match.tournamentId,
      stage: { in: ['ROUND_OF_16', 'QUARTER_FINAL', 'SEMI_FINAL', 'PLAYOFF', 'FINAL'] },
      id: { not: match.id },
    },
    include: {
      ...MATCH_INCLUDE,
      _count: { select: { events: true } },
    },
    orderBy: [{ roundNumber: 'asc' }, { createdAt: 'asc' }],
  });

  const queue = [];
  const winnerId = resolveEffectiveMatchWinnerId(match);
  const loserId = winnerId
    ? winnerId === match.homeTeamId
      ? match.awayTeamId
      : match.homeTeamId
    : null;

  const seedTeamIds = winnerId ? [winnerId] : [match.homeTeamId, match.awayTeamId].filter(Boolean);
  if (KNOCKOUT_NEXT_STAGE[match.stage]) {
    for (const teamId of seedTeamIds) {
      queue.push({ targetStage: KNOCKOUT_NEXT_STAGE[match.stage], teamId });
    }
  }
  if (match.stage === 'SEMI_FINAL') {
    const thirdPlaceSeedIds = loserId ? [loserId] : [match.homeTeamId, match.awayTeamId].filter(Boolean);
    for (const teamId of thirdPlaceSeedIds) {
      queue.push({ targetStage: 'PLAYOFF', teamId });
    }
  }

  const affectedMap = new Map();
  const visitedEdges = new Set();

  while (queue.length > 0) {
    const edge = queue.shift();
    const edgeKey = `${edge.targetStage}:${edge.teamId}`;
    if (visitedEdges.has(edgeKey)) continue;
    visitedEdges.add(edgeKey);

    for (const cand of allKnockoutMatches) {
      if (cand.stage !== edge.targetStage) continue;
      if (cand.homeTeamId !== edge.teamId && cand.awayTeamId !== edge.teamId) continue;

      if (!affectedMap.has(cand.id)) {
        affectedMap.set(cand.id, cand);

        const nextStage = cand.stage !== 'PLAYOFF' ? KNOCKOUT_NEXT_STAGE[cand.stage] : null;
        if (nextStage) {
          const candWinner = resolveEffectiveMatchWinnerId(cand);
          const nextTeams = candWinner ? [candWinner] : [cand.homeTeamId, cand.awayTeamId].filter(Boolean);
          for (const tId of nextTeams) {
            queue.push({ targetStage: nextStage, teamId: tId });
          }
        }
        if (cand.stage === 'SEMI_FINAL') {
          const candWinner = resolveEffectiveMatchWinnerId(cand);
          const candLoser = candWinner
            ? candWinner === cand.homeTeamId
              ? cand.awayTeamId
              : cand.homeTeamId
            : null;
          const thirdTeams = candLoser ? [candLoser] : [cand.homeTeamId, cand.awayTeamId].filter(Boolean);
          for (const tId of thirdTeams) {
            queue.push({ targetStage: 'PLAYOFF', teamId: tId });
          }
        }
      }
    }
  }

  const downstreamMatches = Array.from(affectedMap.values())
    .sort((a, b) => (KNOCKOUT_STAGE_DEPTH[b.stage] || 0) - (KNOCKOUT_STAGE_DEPTH[a.stage] || 0))
    .map((m) => ({
      id: m.id,
      stage: m.stage,
      stageLabel: KNOCKOUT_STAGE_LABELS[m.stage] || m.stage,
      status: m.status,
      homeTeam: m.homeTeam,
      awayTeam: m.awayTeam,
      homeScore: m.homeScore,
      awayScore: m.awayScore,
      scheduledAt: m.scheduledAt,
      eventsCount: m._count?.events ?? 0,
    }));

  return {
    eventsCount,
    hasDownstreamImpact: downstreamMatches.length > 0,
    hasLiveOrFinishedDownstream: downstreamMatches.some(
      (m) => m.status === 'LIVE' || m.status === 'FINISHED'
    ),
    downstreamMatches,
  };
}

/**
 * GET /api/matches/:matchId/delete-preview
 * Returns match metadata, recorded event count, and any affected downstream knockout matches
 * so BDS / SUPER_USER see exact deletion consequences before confirming.
 */
export async function getMatchDeletePreview(req, res) {
  try {
    const matchId = validateUuid(req.params.matchId);
    if (!matchId) {
      return res.status(400).json({ message: 'Invalid match ID.' });
    }

    const match = await prisma.match.findUnique({
      where: { id: matchId },
      include: {
        ...MATCH_INCLUDE,
        tournament: {
          select: {
            id: true,
            name: true,
            campus: true,
            bdsId: true,
            format: true,
            status: true,
          },
        },
      },
    });

    if (!match) {
      return res.status(404).json({ message: 'Match not found.' });
    }

    if (!canManageTournamentMatches(req.user, match.tournament)) {
      return res.status(403).json({
        message: 'You are not authorized to delete this match.',
      });
    }

    const impact = await analyzeMatchDeletionImpact(prisma, match);

    return res.status(200).json({
      match: formatMatchResponse(match),
      impact,
    });
  } catch (error) {
    console.error('MATCH DELETE PREVIEW ERROR:', error);
    return res.status(500).json({ message: 'Failed to inspect match deletion impact.' });
  }
}

/**
 * DELETE /api/matches/:matchId
 * Permanently deletes a match and its recorded MatchEvent rows inside a database transaction.
 * Restricted strictly to SUPER_USER or owning campus BDS.
 * If deleting a knockout match invalidates downstream bracket matches (especially LIVE/FINISHED),
 * requires explicit confirmCascade=true confirmation (returning 409 otherwise so no downstream data
 * is ever silently destroyed). Never deletes teams, players, groups, or the tournament.
 */
export async function deleteMatch(req, res) {
  try {
    const matchId = validateUuid(req.params.matchId);
    if (!matchId) {
      return res.status(400).json({ message: 'Invalid match ID.' });
    }

    const rawConfirmCascade =
      req.query?.confirmCascade === 'true' ||
      req.query?.confirmCascade === true ||
      req.body?.confirmCascade === true;

    const match = await prisma.match.findUnique({
      where: { id: matchId },
      include: {
        ...MATCH_INCLUDE,
        tournament: {
          select: {
            id: true,
            name: true,
            campus: true,
            bdsId: true,
            format: true,
            status: true,
          },
        },
      },
    });

    if (!match) {
      return res.status(404).json({ message: 'Match not found.' });
    }

    if (!canManageTournamentMatches(req.user, match.tournament)) {
      return res.status(403).json({
        message: 'You are not authorized to delete this match.',
      });
    }

    const txResult = await prisma.$transaction(async (tx) => {
      const impact = await analyzeMatchDeletionImpact(tx, match);

      if (impact.hasDownstreamImpact && !rawConfirmCascade) {
        return {
          requiresConfirmation: true,
          impact,
        };
      }

      const downstreamIds = impact.downstreamMatches.map((m) => m.id);
      if (downstreamIds.length > 0) {
        await tx.matchEvent.deleteMany({
          where: { matchId: { in: downstreamIds } },
        });
        // Delete deepest downstream stages before earlier ones
        for (const dsMatch of impact.downstreamMatches) {
          await tx.match.delete({ where: { id: dsMatch.id } });
        }
      }

      await tx.matchEvent.deleteMany({
        where: { matchId: match.id },
      });

      await tx.match.delete({
        where: { id: match.id },
      });

      return {
        requiresConfirmation: false,
        deletedMatchId: match.id,
        deletedDownstreamIds: downstreamIds,
        impact,
      };
    });

    if (txResult.requiresConfirmation) {
      const summaryNames = txResult.impact.downstreamMatches
        .map(
          (m) =>
            `${m.stageLabel} (${m.homeTeam?.name || 'Home'} vs ${m.awayTeam?.name || 'Away'} · ${m.status})`
        )
        .join(', ');
      return res.status(409).json({
        code: 'KNOCKOUT_IMPACT_CONFIRMATION_REQUIRED',
        message: txResult.impact.hasLiveOrFinishedDownstream
          ? `Deleting this match will also invalidate and remove active or completed downstream knockout fixture(s): ${summaryNames}. Confirm deletion to proceed.`
          : `Deleting this match affects downstream knockout bracket fixture(s): ${summaryNames}. Confirm deletion to clean up affected bracket fixtures.`,
        impact: txResult.impact,
      });
    }

    const downstreamRemovedCount = txResult.deletedDownstreamIds.length;
    return res.status(200).json({
      message:
        downstreamRemovedCount > 0
          ? `Match deleted along with ${downstreamRemovedCount} affected downstream knockout fixture${downstreamRemovedCount === 1 ? '' : 's'}.`
          : 'Match deleted successfully.',
      deletedMatchId: txResult.deletedMatchId,
      deletedDownstreamIds: txResult.deletedDownstreamIds,
    });
  } catch (error) {
    console.error('DELETE MATCH ERROR:', error);
    return res.status(500).json({ message: 'Failed to delete match.' });
  }
}
