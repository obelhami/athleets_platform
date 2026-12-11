import {
  computeStandings,
  filterGroupMatches,
  isCompletedScoredMatch,
  resolveGroupTeams,
} from './leagueStandings.js';
import { getMatchDisplayStatus } from './matchSchedule.js';

export const KNOCKOUT_ROUNDS = [
  {
    stage: 'ROUND_OF_32',
    label: 'Round of 32',
    shortLabel: 'Round of 32',
    code: 'R32',
    accent: 'from-[#213448] to-[#547792]',
    persistable: false, // Backend Prisma MatchStage enum does not include ROUND_OF_32
  },
  {
    stage: 'ROUND_OF_16',
    label: 'Round of 16',
    shortLabel: 'Round of 16',
    code: 'R16',
    accent: 'from-[#213448] to-[#547792]',
    persistable: true,
  },
  {
    stage: 'QUARTER_FINAL',
    label: 'Quarter-finals',
    shortLabel: 'Quarter-finals',
    code: 'QF',
    accent: 'from-[#213448] to-[#547792]',
    persistable: true,
  },
  {
    stage: 'SEMI_FINAL',
    label: 'Semi-finals',
    shortLabel: 'Semi-finals',
    code: 'SF',
    accent: 'from-[#1a2c40] to-[#547792]',
    persistable: true,
  },
  {
    stage: 'FINAL',
    label: 'Final',
    shortLabel: 'Final',
    code: 'FINAL',
    accent: 'from-[#152436] via-[#213448] to-[#547792]',
    isFinal: true,
    persistable: true,
  },
];

export const THIRD_PLACE_META = {
  stage: 'PLAYOFF',
  label: 'Third-Place Match',
  shortLabel: 'Third Place',
  code: '3RD',
  accent: 'from-[#6f3e19] via-[#8f5b34] to-[#b57a4c]',
  isThirdPlace: true,
  persistable: true,
};

export const KNOCKOUT_STAGE_SET = new Set(KNOCKOUT_ROUNDS.map((r) => r.stage));
export const PERSISTABLE_KNOCKOUT_STAGE_SET = new Set(
  KNOCKOUT_ROUNDS.filter((r) => r.persistable).map((r) => r.stage)
);

const ROUND_META_BY_STAGE = Object.fromEntries(KNOCKOUT_ROUNDS.map((r) => [r.stage, r]));

const STAGES_BY_BRACKET_SIZE = {
  2: ['FINAL'],
  4: ['SEMI_FINAL', 'FINAL'],
  8: ['QUARTER_FINAL', 'SEMI_FINAL', 'FINAL'],
  16: ['ROUND_OF_16', 'QUARTER_FINAL', 'SEMI_FINAL', 'FINAL'],
  32: ['ROUND_OF_32', 'ROUND_OF_16', 'QUARTER_FINAL', 'SEMI_FINAL', 'FINAL'],
};

export function formatOrdinalRank(rank) {
  const n = Number(rank);
  if (n === 1) return '1st';
  if (n === 2) return '2nd';
  if (n === 3) return '3rd';
  return `${n}th`;
}

export function getKnockoutStageLabel(stage) {
  if (ROUND_META_BY_STAGE[stage]) return ROUND_META_BY_STAGE[stage].label;
  if (stage === 'PLAYOFF') return 'Third-Place Match';
  return (stage || 'Knockout').replace(/_/g, ' ');
}

export function makeTeamPairKey(teamAId, teamBId) {
  if (!teamAId || !teamBId) return '';
  return [teamAId, teamBId].sort().join('::');
}

export function sortKnockoutMatches(matchList = []) {
  return [...matchList].sort((a, b) => {
    const aHasSlot = typeof a.bracketSlot === 'number';
    const bHasSlot = typeof b.bracketSlot === 'number';
    if (aHasSlot && bHasSlot && a.bracketSlot !== b.bracketSlot) {
      return a.bracketSlot - b.bracketSlot;
    }
    if (aHasSlot !== bHasSlot) return aHasSlot ? -1 : 1;

    const roundDiff = (a.roundNumber || 0) - (b.roundNumber || 0);
    if (roundDiff !== 0) return roundDiff;

    const legDiff = (a.legNumber || 1) - (b.legNumber || 1);
    if (legDiff !== 0) return legDiff;

    const aTime = a.scheduledAt ? Date.parse(a.scheduledAt) : Number.MAX_SAFE_INTEGER;
    const bTime = b.scheduledAt ? Date.parse(b.scheduledAt) : Number.MAX_SAFE_INTEGER;
    if (aTime !== bTime) return aTime - bTime;

    return Date.parse(a.createdAt || 0) - Date.parse(b.createdAt || 0);
  });
}

export function countPersistedKnockoutMatches(matches = []) {
  if (!Array.isArray(matches)) return 0;
  return matches.filter(
    (m) => m && (KNOCKOUT_STAGE_SET.has(m.stage) || m.stage === 'PLAYOFF')
  ).length;
}

export function resolveMatchWinnerId(match) {
  if (!match || match.status !== 'FINISHED') return null;
  if (match.winnerTeamId) return match.winnerTeamId;
  if (typeof match.homeScore === 'number' && typeof match.awayScore === 'number') {
    if (match.homeScore > match.awayScore) return match.homeTeamId || match.homeTeam?.id || null;
    if (match.awayScore > match.homeScore) return match.awayTeamId || match.awayTeam?.id || null;
  }
  return null;
}

export function resolveMatchWinnerTeam(match) {
  const winnerId = resolveMatchWinnerId(match);
  if (!winnerId) return null;
  if (match.homeTeam?.id === winnerId || match.homeTeamId === winnerId) {
    return {
      id: winnerId,
      name: match.homeTeam?.name || 'Home Club',
      logoUrl: match.homeTeam?.logoUrl || null,
    };
  }
  if (match.awayTeam?.id === winnerId || match.awayTeamId === winnerId) {
    return {
      id: winnerId,
      name: match.awayTeam?.name || 'Away Club',
      logoUrl: match.awayTeam?.logoUrl || null,
    };
  }
  return null;
}

export function resolveMatchLoserTeam(match) {
  const winnerId = resolveMatchWinnerId(match);
  if (!winnerId) return null;
  if (match.homeTeam?.id === winnerId || match.homeTeamId === winnerId) {
    const loserId = match.awayTeam?.id || match.awayTeamId;
    if (!loserId) return null;
    return {
      id: loserId,
      name: match.awayTeam?.name || 'Away Club',
      logoUrl: match.awayTeam?.logoUrl || null,
    };
  }
  if (match.awayTeam?.id === winnerId || match.awayTeamId === winnerId) {
    const loserId = match.homeTeam?.id || match.homeTeamId;
    if (!loserId) return null;
    return {
      id: loserId,
      name: match.homeTeam?.name || 'Home Club',
      logoUrl: match.homeTeam?.logoUrl || null,
    };
  }
  return null;
}

/**
 * Resolves persisted backend knockout matches grouped by stage.
 */
export function extractPersistedKnockoutData(matches = []) {
  const safeMatches = Array.isArray(matches) ? matches : [];
  const byStage = new Map();

  for (const m of safeMatches) {
    if (!m?.stage) continue;
    if (!byStage.has(m.stage)) byStage.set(m.stage, []);
    byStage.get(m.stage).push(m);
  }

  const rounds = [];
  for (const meta of KNOCKOUT_ROUNDS) {
    const stageMatches = byStage.get(meta.stage) || [];
    if (stageMatches.length > 0) {
      const sorted = sortKnockoutMatches(stageMatches);
      rounds.push({
        ...meta,
        matches: sorted,
        hasLive: sorted.some((m) => getMatchDisplayStatus(m) === 'LIVE'),
        finishedCount: sorted.filter((m) => getMatchDisplayStatus(m) === 'FINISHED').length,
      });
    }
  }

  const playoffMatches = sortKnockoutMatches(byStage.get('PLAYOFF') || []);
  const allKnockoutMatches = [...rounds.flatMap((r) => r.matches), ...playoffMatches];

  // Champion ONLY when a real FINISHED FINAL match has a confirmed winner
  const finalRound = rounds.find((r) => r.stage === 'FINAL');
  let championSummary = null;
  if (finalRound && finalRound.matches.length > 0) {
    const finishedFinals = finalRound.matches.filter(
      (m) => getMatchDisplayStatus(m) === 'FINISHED'
    );
    const decisiveFinal =
      finishedFinals.length === 1
        ? finishedFinals[0]
        : finishedFinals[finishedFinals.length - 1] || null;
    if (decisiveFinal && finishedFinals.length === finalRound.matches.length) {
      const winnerTeam = resolveMatchWinnerTeam(decisiveFinal);
      if (winnerTeam) {
        const opponentName =
          decisiveFinal.homeTeam?.id === winnerTeam.id ||
          decisiveFinal.homeTeamId === winnerTeam.id
            ? decisiveFinal.awayTeam?.name || 'Finalist'
            : decisiveFinal.homeTeam?.name || 'Finalist';
        championSummary = {
          team: winnerTeam,
          match: decisiveFinal,
          opponentName,
          scoreText:
            decisiveFinal.homeScore !== null && decisiveFinal.awayScore !== null
              ? `${decisiveFinal.homeScore} – ${decisiveFinal.awayScore}`
              : null,
        };
      }
    }
  }

  let live = 0;
  let finished = 0;
  let upcoming = 0;
  for (const m of allKnockoutMatches) {
    const status = getMatchDisplayStatus(m);
    if (status === 'LIVE') live += 1;
    else if (status === 'FINISHED') finished += 1;
    else if (status === 'SCHEDULED' || status === 'UNSCHEDULED') upcoming += 1;
  }

  return {
    hasPersistedKnockout: rounds.length > 0 || playoffMatches.length > 0,
    byStage,
    populatedRounds: rounds,
    playoffMatches,
    knockoutMatches: allKnockoutMatches,
    championSummary,
    stats: {
      total: allKnockoutMatches.length,
      live,
      finished,
      upcoming,
    },
  };
}

/**
 * Evaluates Group Stage completion strictly from real persisted GROUP-stage matches
 * and real group rosters/standings. Knockout matches and CANCELLED matches are excluded.
 */
export function evaluateGroupStage(tournament, groups = [], teams = [], matches = []) {
  const isGroupsFormat = tournament?.format === 'GROUPS';
  const sortedGroups = [...(Array.isArray(groups) ? groups : [])].sort((a, b) =>
    (a?.name || '').localeCompare(b?.name || '', undefined, { numeric: true })
  );
  const safeMatches = Array.isArray(matches) ? matches : [];

  const activeGroupStageMatches = safeMatches.filter(
    (m) => m && m.stage === 'GROUP' && m.status !== 'CANCELLED'
  );

  const expectedGroupCount = Number(tournament?.groupCount || 0);
  let totalMatches = 0;
  let completedMatches = 0;
  let liveMatches = 0;
  let scheduledMatches = 0;

  const groupBreakdowns = sortedGroups.map((group) => {
    const groupTeams = resolveGroupTeams(group, teams);
    const groupMatches = filterGroupMatches(group.id, safeMatches).filter(
      (m) => m.status !== 'CANCELLED'
    );
    const finished = groupMatches.filter(isCompletedScoredMatch);
    const live = groupMatches.filter((m) => m.status === 'LIVE');
    const scheduled = groupMatches.filter((m) => m.status === 'SCHEDULED');

    const rows = computeStandings(groupTeams, groupMatches, {
      includeMatchTeamsAsFallback: false,
    });

    const minRequiredMatches =
      groupTeams.length >= 2 ? (groupTeams.length * (groupTeams.length - 1)) / 2 : 0;

    const hasAllRequiredFixtures =
      groupTeams.length >= 2 && groupMatches.length >= minRequiredMatches;
    const isGroupComplete =
      hasAllRequiredFixtures &&
      finished.length === groupMatches.length &&
      live.length === 0 &&
      scheduled.length === 0;

    totalMatches += groupMatches.length;
    completedMatches += finished.length;
    liveMatches += live.length;
    scheduledMatches += scheduled.length;

    return {
      group,
      teamCount: groupTeams.length,
      totalMatches: groupMatches.length,
      minRequiredMatches,
      completedMatches: finished.length,
      liveMatches: live.length,
      scheduledMatches: scheduled.length,
      hasCompletedMatches: finished.length > 0,
      hasAllRequiredFixtures,
      isGroupComplete,
      rows,
    };
  });

  const anyUnfinishedGroupStageMatch = activeGroupStageMatches.some(
    (m) => !isCompletedScoredMatch(m)
  );
  const overallLiveCount = activeGroupStageMatches.filter((m) => m.status === 'LIVE').length;
  const overallScheduledCount = activeGroupStageMatches.filter(
    (m) => m.status === 'SCHEDULED'
  ).length;

  const allExpectedGroupsExist =
    groupBreakdowns.length > 0 &&
    (expectedGroupCount <= 0 || groupBreakdowns.length >= expectedGroupCount);

  const isCompleted =
    isGroupsFormat &&
    allExpectedGroupsExist &&
    activeGroupStageMatches.length > 0 &&
    !anyUnfinishedGroupStageMatch &&
    overallLiveCount === 0 &&
    overallScheduledCount === 0 &&
    groupBreakdowns.every((g) => g.isGroupComplete);

  return {
    isGroupsFormat,
    groupBreakdowns,
    totalGroupMatches: Math.max(totalMatches, activeGroupStageMatches.length),
    completedGroupMatches: completedMatches,
    liveGroupMatches: Math.max(liveMatches, overallLiveCount),
    scheduledGroupMatches: Math.max(scheduledMatches, overallScheduledCount),
    progressPct:
      totalMatches > 0 ? Math.min(100, Math.round((completedMatches / totalMatches) * 100)) : 0,
    isCompleted,
  };
}

/**
 * Resolves the configured per-group qualifiers strictly from tournament.qualifiersCount.
 * Never silently assumes a default (e.g., 2) when qualifiersCount is missing or invalid.
 */
export function resolveQualificationConfig(tournament, groupBreakdowns = []) {
  const raw = tournament?.qualifiersCount;
  if (raw === null || raw === undefined || raw === '') {
    return {
      valid: false,
      status: 'MISSING_CONFIG',
      perGroup: 0,
      totalQualifiers: 0,
      reason:
        'Qualification configuration (qualifiersCount) is unavailable on this tournament, so advancing teams cannot be assumed automatically.',
    };
  }

  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < 1) {
    return {
      valid: false,
      status: 'MISSING_CONFIG',
      perGroup: 0,
      totalQualifiers: 0,
      reason:
        'Qualification configuration (qualifiersCount) is not set to a positive integer, so advancing teams cannot be calculated.',
    };
  }

  if (groupBreakdowns.length === 0) {
    return {
      valid: false,
      status: 'NO_GROUPS',
      perGroup: 0,
      totalQualifiers: 0,
      reason: 'No groups exist yet for this tournament.',
    };
  }

  const minGroupSize = Math.min(...groupBreakdowns.map((g) => g.teamCount));
  if (minGroupSize < 2) {
    return {
      valid: false,
      status: 'INSUFFICIENT_TEAMS',
      perGroup: 0,
      totalQualifiers: 0,
      reason: 'Each group must contain at least 2 clubs to calculate knockout qualification.',
    };
  }

  // Standard platform convention: qualifiersCount = qualifiers per group (e.g., 2 per group of 4)
  if (parsed < minGroupSize) {
    return {
      valid: true,
      status: 'PER_GROUP',
      perGroup: parsed,
      totalQualifiers: parsed * groupBreakdowns.length,
      configuredValue: parsed,
      reason: '',
    };
  }

  // Unambiguous total-qualifiers case evenly divisible by group count
  const groupCount = groupBreakdowns.length;
  if (parsed % groupCount === 0) {
    const derivedPerGroup = parsed / groupCount;
    if (derivedPerGroup >= 1 && derivedPerGroup < minGroupSize) {
      return {
        valid: true,
        status: 'TOTAL_DIVIDED',
        perGroup: derivedPerGroup,
        totalQualifiers: parsed,
        configuredValue: parsed,
        reason: '',
      };
    }
  }

  return {
    valid: false,
    status: 'INVALID_CONFIG',
    perGroup: 0,
    totalQualifiers: 0,
    configuredValue: parsed,
    reason: `Configured qualifiers (${parsed}) cannot be mapped cleanly to ${groupCount} group${groupCount === 1 ? '' : 's'} with ${minGroupSize} clubs in the smallest group.`,
  };
}

function nextPowerOfTwo(n) {
  if (n <= 2) return 2;
  if (n <= 4) return 4;
  if (n <= 8) return 8;
  if (n <= 16) return 16;
  if (n <= 32) return 32;
  return null;
}

/**
 * Deterministic cross-group pairing for the initial knockout round.
 *
 * - For 4 groups × 2 qualifiers (8 teams):
 *   QF1: Group A 1st vs Group B 2nd
 *   QF2: Group B 1st vs Group A 2nd
 *   QF3: Group C 1st vs Group D 2nd
 *   QF4: Group D 1st vs Group C 2nd
 * - For 2 groups × 2 qualifiers (4 teams):
 *   SF1: Group A 1st vs Group B 2nd
 *   SF2: Group B 1st vs Group A 2nd
 * - For 8 groups × 2 qualifiers (16 teams) & 16 groups × 2 (32 teams):
 *   Adjacent-group cross pairings (A1 vs B2, B1 vs A2, C1 vs D2, D1 vs C2, ...).
 * - For non-power-of-2 qualified counts (e.g., 6 or 12):
 *   Calculates legitimate BYEs for top-ranked seeds so zero fictional teams are created.
 */
function buildInitialRoundSlots(groupBreakdowns, qualifiersPerGroup) {
  const G = groupBreakdowns.length;
  const qualifiedByGroup = groupBreakdowns.map((gb, groupIdx) =>
    gb.rows.slice(0, qualifiersPerGroup).map((row, rankIdx) => ({
      teamId: row.teamId,
      team: row.team || { id: row.teamId, name: 'Club', logoUrl: null },
      groupId: gb.group.id,
      groupName: gb.group.name,
      groupIndex: groupIdx,
      groupRank: rankIdx + 1,
      seedLabel: `${gb.group.name} · ${formatOrdinalRank(rankIdx + 1)}`,
      points: row.points,
      goalDifference: row.goalDifference,
      goalsFor: row.goalsFor,
      played: row.played,
    }))
  );

  // Deduplicate safety guard (never duplicate teams)
  const seenTeamIds = new Set();
  const flatQualified = [];
  for (const list of qualifiedByGroup) {
    for (const q of list) {
      if (!q.teamId || seenTeamIds.has(q.teamId)) continue;
      seenTeamIds.add(q.teamId);
      flatQualified.push(q);
    }
  }

  const N = flatQualified.length;
  const bracketSize = nextPowerOfTwo(N);
  if (N < 2 || !bracketSize) {
    return { qualifiedTeams: flatQualified, bracketSize: 0, slots: [] };
  }

  const byeCount = bracketSize - N;

  // Exact power-of-2 with K = 2 and even number of groups (2, 4, 8, 16 groups -> 4, 8, 16, 32 teams)
  if (byeCount === 0 && qualifiersPerGroup === 2 && G >= 2 && G % 2 === 0 && N === G * 2) {
    const slots = [];
    for (let i = 0; i < G; i += 2) {
      const grpA = qualifiedByGroup[i];
      const grpB = qualifiedByGroup[i + 1];
      slots.push({ home: grpA[0], away: grpB[1], isBye: false });
      slots.push({ home: grpB[0], away: grpA[1], isBye: false });
    }
    return { qualifiedTeams: flatQualified, bracketSize, slots };
  }

  // Exact power-of-2 with K = 1 (every team from a distinct group)
  if (byeCount === 0 && qualifiersPerGroup === 1 && N === G) {
    const slots = [];
    for (let i = 0; i < G; i += 2) {
      slots.push({
        home: qualifiedByGroup[i][0],
        away: qualifiedByGroup[i + 1][0],
        isBye: false,
      });
    }
    return { qualifiedTeams: flatQualified, bracketSize, slots };
  }

  // General deterministic cross-group seeding (supports 4x4=16, 8x4=32, and non-power-of-2 with BYEs)
  const seeded = [...flatQualified].sort((a, b) => {
    if (a.groupRank !== b.groupRank) return a.groupRank - b.groupRank;
    if (b.points !== a.points) return b.points - a.points;
    if (b.goalDifference !== a.goalDifference) return b.goalDifference - a.goalDifference;
    if (b.goalsFor !== a.goalsFor) return b.goalsFor - a.goalsFor;
    return (a.team?.name || '').localeCompare(b.team?.name || '');
  });

  const byeTeams = seeded.slice(0, byeCount);
  const playingTeams = seeded.slice(byeCount);
  const halfPlay = playingTeams.length / 2;
  const highSeeds = playingTeams.slice(0, halfPlay);
  const lowSeeds = playingTeams.slice(halfPlay).reverse();

  let bestLowSeeds = lowSeeds;
  if (G > 1 && halfPlay > 1) {
    let minClashes = Infinity;
    for (let shift = 0; shift < halfPlay; shift += 1) {
      const rotated = lowSeeds.map((_, idx) => lowSeeds[(idx + shift) % halfPlay]);
      let clashes = 0;
      for (let i = 0; i < halfPlay; i += 1) {
        if (highSeeds[i].groupId === rotated[i].groupId) clashes += 1;
      }
      if (clashes < minClashes) {
        minClashes = clashes;
        bestLowSeeds = rotated;
        if (clashes === 0) break;
      }
    }
  }

  const slots = [];
  for (const byeTeam of byeTeams) {
    slots.push({ home: byeTeam, away: null, isBye: true });
  }
  for (let i = 0; i < halfPlay; i += 1) {
    slots.push({ home: highSeeds[i], away: bestLowSeeds[i], isBye: false });
  }

  return { qualifiedTeams: flatQualified, bracketSize, slots };
}

function qualifierFromTeam(teamObj, qualifierByTeamId) {
  if (!teamObj?.id) return null;
  if (qualifierByTeamId.has(teamObj.id)) {
    return qualifierByTeamId.get(teamObj.id);
  }
  return {
    teamId: teamObj.id,
    team: { id: teamObj.id, name: teamObj.name || 'Club', logoUrl: teamObj.logoUrl || null },
    groupName: null,
    groupRank: null,
    seedLabel: 'Advancing Club',
  };
}

/**
 * Matches a persisted backend match for a given stage & expected team pair (if one exists),
 * falling back to unmatched persisted matches in slot order so manually created knockout
 * fixtures are always respected and never overwritten or duplicated.
 */
function claimPersistedMatch(stageMatches, usedMatchIds, homeId, awayId) {
  const pairKey = homeId && awayId ? makeTeamPairKey(homeId, awayId) : '';
  if (pairKey) {
    const exact = stageMatches.find(
      (m) => !usedMatchIds.has(m.id) && makeTeamPairKey(m.homeTeamId, m.awayTeamId) === pairKey
    );
    if (exact) {
      usedMatchIds.add(exact.id);
      return exact;
    }
  }
  return null;
}

/**
 * Builds the unified FIFA World Cup single-elimination bracket combining:
 * 1. Real persisted knockout matches from the backend (always prioritized).
 * 2. Automatic progression of confirmed winners from FINISHED matches into downstream rounds.
 * 3. Deterministic cross-group pairings from completed Group Stage standings.
 * 4. Exact list of missing persistable fixtures (`pendingFixturesToCreate`) that an authorized
 *    organizer can auto-create via existing POST /api/matches without duplicating any fixture.
 */
export function resolveTournamentKnockoutState(tournament, groups = [], teams = [], matches = []) {
  const persisted = extractPersistedKnockoutData(matches);
  const groupStage = evaluateGroupStage(tournament, groups, teams, matches);
  const qualificationConfig = resolveQualificationConfig(tournament, groupStage.groupBreakdowns);

  const canProjectFromGroups = groupStage.isCompleted && qualificationConfig.valid;
  const initialBuild = canProjectFromGroups
    ? buildInitialRoundSlots(groupStage.groupBreakdowns, qualificationConfig.perGroup)
    : { qualifiedTeams: [], bracketSize: 0, slots: [] };

  const qualifiedTeams = initialBuild.qualifiedTeams;
  const qualifierByTeamId = new Map(qualifiedTeams.map((q) => [q.teamId, q]));

  // Determine stage progression list
  let stageList = null;
  let unsupportedSizeReason = '';

  if (canProjectFromGroups) {
    stageList = STAGES_BY_BRACKET_SIZE[initialBuild.bracketSize] || null;
    if (!stageList) {
      unsupportedSizeReason = `Knockout brackets support up to 32 qualified clubs (currently ${qualifiedTeams.length} qualified clubs).`;
    }
  } else if (persisted.hasPersistedKnockout && persisted.populatedRounds.length > 0) {
    // Backend already has knockout matches even without full completed group stage:
    // display from the earliest persisted knockout stage through FINAL!
    const earliestStage = persisted.populatedRounds[0].stage;
    const startIdx = KNOCKOUT_ROUNDS.findIndex((r) => r.stage === earliestStage);
    if (startIdx >= 0) {
      stageList = KNOCKOUT_ROUNDS.slice(startIdx).map((r) => r.stage);
    }
  }

  if (!stageList || stageList.length === 0) {
    const mode = persisted.hasPersistedKnockout ? 'PERSISTED' : 'WAITING';
    const thirdPlaceMatches = (persisted.playoffMatches || []).map((m, idx) => ({
      ...m,
      bracketSlot: idx + 1,
      isProjected: false,
      isThirdPlace: true,
    }));
    return {
      mode,
      persisted,
      groupStage,
      qualificationConfig,
      projected: {
        ready: false,
        qualifiedTeams,
        rounds: [],
        unsupportedSizeReason,
      },
      unifiedRounds: persisted.populatedRounds,
      thirdPlace: {
        ...THIRD_PLACE_META,
        hasMatch: thirdPlaceMatches.length > 0,
        matches: thirdPlaceMatches,
        isProjected: false,
        hasLive: thirdPlaceMatches.some((m) => getMatchDisplayStatus(m) === 'LIVE'),
        finishedCount: thirdPlaceMatches.filter((m) => getMatchDisplayStatus(m) === 'FINISHED').length,
      },
      awaitingSemiFinals: false,
      pendingFixturesToCreate: [],
      hasUnpersistableRounds: false,
      shouldAutoDisplayOnOverview: persisted.hasPersistedKnockout,
      tabBadge: persisted.hasPersistedKnockout ? persisted.stats.total : null,
    };
  }

  // Build unified round-by-round bracket tree with automatic winner progression
  const unifiedRounds = [];
  const pendingFixturesToCreate = [];
  const usedPersistedMatchIds = new Set();

  // Track existing (stage, teamPair) across ALL persisted matches for strict duplicate prevention
  const existingStagePairKeys = new Set();
  for (const m of persisted.knockoutMatches) {
    const key = makeTeamPairKey(m.homeTeamId, m.awayTeamId);
    if (m.stage && key) {
      existingStagePairKeys.add(`${m.stage}::${key}`);
    }
  }

  let prevRoundSlots = [];
  let prevRoundMeta = null;

  stageList.forEach((stage, roundIdx) => {
    const meta = ROUND_META_BY_STAGE[stage];
    const stagePersisted = sortKnockoutMatches(persisted.byStage.get(stage) || []);
    const isFirstRound = roundIdx === 0;
    const roundNumber = roundIdx + 1;

    // Neither Final nor Third-Place Match appears or generates before both Semi-finals finish
    // (unless real persisted FINAL matches already exist from the backend).
    if (
      stage === 'FINAL' &&
      prevRoundMeta?.stage === 'SEMI_FINAL' &&
      stagePersisted.length === 0
    ) {
      const bothSemiFinalsDecided =
        prevRoundSlots.length === 2 &&
        prevRoundSlots.every(
          (s) =>
            !s.isProjected &&
            s.advancingQualifier?.teamId &&
            s.eliminatedQualifier?.teamId &&
            s.advancingQualifier.teamId !== s.eliminatedQualifier.teamId
        );
      if (!bothSemiFinalsDecided) {
        return;
      }
    }

    let slotDefs = [];

    if (isFirstRound && canProjectFromGroups && initialBuild.slots.length > 0) {
      // Round 1 from completed Group Stage standings
      slotDefs = initialBuild.slots.map((slot, idx) => {
        if (slot.isBye) {
          return {
            slotNumber: idx + 1,
            isBye: true,
            homeQualifier: slot.home,
            awayQualifier: null,
            homePlaceholder: null,
            awayPlaceholder: 'BYE — Advances Automatically',
            persistedMatch: null,
          };
        }
        const matched = claimPersistedMatch(
          stagePersisted,
          usedPersistedMatchIds,
          slot.home.teamId,
          slot.away.teamId
        );
        return {
          slotNumber: idx + 1,
          isBye: false,
          homeQualifier: slot.home,
          awayQualifier: slot.away,
          homePlaceholder: null,
          awayPlaceholder: null,
          persistedMatch: matched,
        };
      });

      // Include any extra persisted matches in this stage that didn't match standard pairings
      for (const extra of stagePersisted) {
        if (!usedPersistedMatchIds.has(extra.id)) {
          usedPersistedMatchIds.add(extra.id);
          slotDefs.push({
            slotNumber: slotDefs.length + 1,
            isBye: false,
            homeQualifier: qualifierFromTeam(extra.homeTeam, qualifierByTeamId),
            awayQualifier: qualifierFromTeam(extra.awayTeam, qualifierByTeamId),
            homePlaceholder: null,
            awayPlaceholder: null,
            persistedMatch: extra,
          });
        }
      }
    } else if (isFirstRound) {
      // Round 1 directly from persisted backend matches (group stage not completed in frontend)
      slotDefs = stagePersisted.map((m, idx) => {
        usedPersistedMatchIds.add(m.id);
        return {
          slotNumber: idx + 1,
          isBye: false,
          homeQualifier: qualifierFromTeam(m.homeTeam, qualifierByTeamId),
          awayQualifier: qualifierFromTeam(m.awayTeam, qualifierByTeamId),
          homePlaceholder: null,
          awayPlaceholder: null,
          persistedMatch: m,
        };
      });
    } else {
      // Downstream round (roundIdx > 0): pair adjacent feeder slots from previous round
      const expectedSlotCount = Math.max(1, Math.ceil(prevRoundSlots.length / 2));
      for (let i = 0; i < expectedSlotCount; i += 1) {
        const feedA = prevRoundSlots[i * 2] || null;
        const feedB = prevRoundSlots[i * 2 + 1] || null;

        const winnerA = feedA?.advancingQualifier || null;
        const winnerB = feedB?.advancingQualifier || null;

        const feedCode = prevRoundMeta?.code || 'Match';
        const homePlaceholder = winnerA
          ? null
          : feedA
            ? `Winner ${feedCode} #${feedA.bracketSlot}`
            : 'TBD';
        const awayPlaceholder = winnerB
          ? null
          : feedB
            ? `Winner ${feedCode} #${feedB.bracketSlot}`
            : 'TBD';

        let matched = null;
        if (winnerA && winnerB) {
          matched = claimPersistedMatch(
            stagePersisted,
            usedPersistedMatchIds,
            winnerA.teamId,
            winnerB.teamId
          );
        }
        // Fallback: if backend already has a persisted match at this slot index even if feeders weren't linked
        if (!matched && !canProjectFromGroups && stagePersisted[i] && !usedPersistedMatchIds.has(stagePersisted[i].id)) {
          matched = stagePersisted[i];
          usedPersistedMatchIds.add(matched.id);
        }

        slotDefs.push({
          slotNumber: i + 1,
          isBye: false,
          homeQualifier:
            matched?.homeTeam
              ? qualifierFromTeam(matched.homeTeam, qualifierByTeamId)
              : winnerA,
          awayQualifier:
            matched?.awayTeam
              ? qualifierFromTeam(matched.awayTeam, qualifierByTeamId)
              : winnerB,
          homePlaceholder: matched ? null : homePlaceholder,
          awayPlaceholder: matched ? null : awayPlaceholder,
          persistedMatch: matched,
        });
      }

      // Append any remaining unmatched persisted matches in this stage
      for (const extra of stagePersisted) {
        if (!usedPersistedMatchIds.has(extra.id)) {
          usedPersistedMatchIds.add(extra.id);
          slotDefs.push({
            slotNumber: slotDefs.length + 1,
            isBye: false,
            homeQualifier: qualifierFromTeam(extra.homeTeam, qualifierByTeamId),
            awayQualifier: qualifierFromTeam(extra.awayTeam, qualifierByTeamId),
            homePlaceholder: null,
            awayPlaceholder: null,
            persistedMatch: extra,
          });
        }
      }
    }

    // Build final renderable slot objects & detect ready-to-persist fixtures
    const builtSlots = slotDefs.map((def) => {
      if (def.persistedMatch) {
        const winnerTeam = resolveMatchWinnerTeam(def.persistedMatch);
        const loserTeam = resolveMatchLoserTeam(def.persistedMatch);
        return {
          ...def.persistedMatch,
          bracketSlot: def.slotNumber,
          isProjected: false,
          isBye: false,
          advancingQualifier: winnerTeam
            ? qualifierFromTeam(winnerTeam, qualifierByTeamId)
            : null,
          eliminatedQualifier: loserTeam
            ? qualifierFromTeam(loserTeam, qualifierByTeamId)
            : null,
        };
      }

      // Legitimate BYE slot advances its real qualified team directly to the next round
      if (def.isBye && def.homeQualifier) {
        return {
          id: `bye-${stage}-${def.slotNumber}`,
          stage,
          bracketSlot: def.slotNumber,
          isProjected: true,
          isBye: true,
          homeQualifier: def.homeQualifier,
          awayQualifier: null,
          homeTeam: def.homeQualifier.team,
          awayTeam: null,
          homePlaceholder: null,
          awayPlaceholder: 'BYE · Advances',
          advancingQualifier: def.homeQualifier,
          eliminatedQualifier: null,
        };
      }

      // Check if both teams are confirmed AND stage is persistable via POST /api/matches
      if (
        meta.persistable &&
        def.homeQualifier?.teamId &&
        def.awayQualifier?.teamId &&
        def.homeQualifier.teamId !== def.awayQualifier.teamId
      ) {
        const pairKey = makeTeamPairKey(def.homeQualifier.teamId, def.awayQualifier.teamId);
        const stagePairKey = `${stage}::${pairKey}`;
        if (!existingStagePairKeys.has(stagePairKey)) {
          existingStagePairKeys.add(stagePairKey);
          pendingFixturesToCreate.push({
            stage,
            roundNumber,
            homeTeamId: def.homeQualifier.teamId,
            awayTeamId: def.awayQualifier.teamId,
            homeTeamName: def.homeQualifier.team?.name || 'Home Club',
            awayTeamName: def.awayQualifier.team?.name || 'Away Club',
            dedupeKey: `${tournament?.id || ''}:${stagePairKey}`,
          });
        }
      }

      return {
        id: `projected-${stage}-${def.slotNumber}`,
        stage,
        bracketSlot: def.slotNumber,
        isProjected: true,
        isBye: false,
        homeQualifier: def.homeQualifier,
        awayQualifier: def.awayQualifier,
        homeTeam: def.homeQualifier?.team || null,
        awayTeam: def.awayQualifier?.team || null,
        homePlaceholder: def.homePlaceholder,
        awayPlaceholder: def.awayPlaceholder,
        // NEVER advance from an unplayed or unfinished match
        advancingQualifier: null,
        eliminatedQualifier: null,
      };
    });

    const persistedCountInRound = builtSlots.filter((s) => !s.isProjected).length;
    const finishedCountInRound = builtSlots.filter(
      (s) => !s.isProjected && getMatchDisplayStatus(s) === 'FINISHED'
    ).length;

    unifiedRounds.push({
      ...meta,
      matches: builtSlots,
      persistedCount: persistedCountInRound,
      finishedCount: finishedCountInRound,
      isProjectedRound: persistedCountInRound === 0,
      hasLive: builtSlots.some((s) => !s.isProjected && getMatchDisplayStatus(s) === 'LIVE'),
    });

    prevRoundSlots = builtSlots;
    prevRoundMeta = meta;
  });

  // Resolve Official Third-Place Match (PLAYOFF) strictly after both Semi-finals finish
  const sfRound = unifiedRounds.find((r) => r.stage === 'SEMI_FINAL') || null;
  const sfSlots = sfRound?.matches || [];
  const bothSemiFinalsFinished =
    sfSlots.length === 2 &&
    sfSlots.every(
      (s) =>
        !s.isProjected &&
        s.advancingQualifier?.teamId &&
        s.eliminatedQualifier?.teamId &&
        s.advancingQualifier.teamId !== s.eliminatedQualifier.teamId
    );
  const sfLoserA = bothSemiFinalsFinished ? sfSlots[0].eliminatedQualifier : null;
  const sfLoserB = bothSemiFinalsFinished ? sfSlots[1].eliminatedQualifier : null;
  const hasDistinctSfLosers = Boolean(
    sfLoserA?.teamId && sfLoserB?.teamId && sfLoserA.teamId !== sfLoserB.teamId
  );

  const existingPlayoffs = persisted.playoffMatches || [];
  let thirdPlaceMatches = [];
  if (existingPlayoffs.length > 0) {
    thirdPlaceMatches = existingPlayoffs.map((m, idx) => ({
      ...m,
      bracketSlot: idx + 1,
      isProjected: false,
      isBye: false,
      isThirdPlace: true,
    }));
  } else if (hasDistinctSfLosers) {
    const sfRoundNum = Number(sfSlots[0]?.roundNumber) || unifiedRounds.length;
    const thirdPlaceRoundNumber = Math.max(1, sfRoundNum + 1);
    pendingFixturesToCreate.push({
      stage: 'PLAYOFF',
      roundNumber: thirdPlaceRoundNumber,
      homeTeamId: sfLoserA.teamId,
      awayTeamId: sfLoserB.teamId,
      homeTeamName: sfLoserA.team?.name || 'Home Club',
      awayTeamName: sfLoserB.team?.name || 'Away Club',
      dedupeKey: `${tournament?.id || ''}:PLAYOFF`,
    });

    thirdPlaceMatches = [
      {
        id: 'projected-PLAYOFF-1',
        stage: 'PLAYOFF',
        bracketSlot: 1,
        isProjected: true,
        isBye: false,
        isThirdPlace: true,
        homeQualifier: sfLoserA,
        awayQualifier: sfLoserB,
        homeTeam: sfLoserA.team || null,
        awayTeam: sfLoserB.team || null,
        homePlaceholder: null,
        awayPlaceholder: null,
        advancingQualifier: null,
      },
    ];
  }

  const thirdPlace = {
    ...THIRD_PLACE_META,
    hasMatch: thirdPlaceMatches.length > 0,
    matches: thirdPlaceMatches,
    isProjected:
      thirdPlaceMatches.length > 0 && thirdPlaceMatches.every((m) => m.isProjected),
    hasLive: thirdPlaceMatches.some(
      (m) => !m.isProjected && getMatchDisplayStatus(m) === 'LIVE'
    ),
    finishedCount: thirdPlaceMatches.filter(
      (m) => !m.isProjected && getMatchDisplayStatus(m) === 'FINISHED'
    ).length,
  };

  const hasPersisted = persisted.hasPersistedKnockout;
  const hasProjected =
    unifiedRounds.some((r) => r.matches.some((m) => m.isProjected)) ||
    thirdPlace.isProjected;
  const mode = hasPersisted
    ? hasProjected
      ? 'HYBRID'
      : 'PERSISTED'
    : 'CALCULATED_FROM_GROUPS';

  return {
    mode,
    persisted,
    groupStage,
    qualificationConfig,
    projected: {
      ready: canProjectFromGroups && unifiedRounds.length > 0,
      qualifiedTeams,
      rounds: unifiedRounds,
      unsupportedSizeReason,
    },
    unifiedRounds,
    thirdPlace,
    awaitingSemiFinals: Boolean(sfRound && !bothSemiFinalsFinished),
    pendingFixturesToCreate,
    hasUnpersistableRounds: unifiedRounds.some((r) => !r.persistable),
    shouldAutoDisplayOnOverview: unifiedRounds.length > 0 || persisted.hasPersistedKnockout,
    tabBadge: hasPersisted
      ? persisted.stats.total
      : qualifiedTeams.length > 0
        ? `${qualifiedTeams.length}Q`
        : null,
  };
}
