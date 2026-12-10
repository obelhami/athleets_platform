import {
  computeStandings,
  filterGroupMatches,
  isCompletedScoredMatch,
  resolveGroupTeams,
} from './leagueStandings.js';
import { getMatchDisplayStatus } from './matchSchedule.js';

export const KNOCKOUT_ROUNDS = [
  {
    stage: 'ROUND_OF_16',
    label: 'Round of 16',
    shortLabel: 'Round of 16',
    code: 'R16',
    accent: 'from-[#213448] to-[#547792]',
  },
  {
    stage: 'QUARTER_FINAL',
    label: 'Quarter-finals',
    shortLabel: 'Quarter-finals',
    code: 'QF',
    accent: 'from-[#213448] to-[#547792]',
  },
  {
    stage: 'SEMI_FINAL',
    label: 'Semi-finals',
    shortLabel: 'Semi-finals',
    code: 'SF',
    accent: 'from-[#1a2c40] to-[#547792]',
  },
  {
    stage: 'FINAL',
    label: 'Final',
    shortLabel: 'Final',
    code: 'FINAL',
    accent: 'from-[#152436] via-[#213448] to-[#547792]',
    isFinal: true,
  },
];

export const KNOCKOUT_STAGE_SET = new Set(KNOCKOUT_ROUNDS.map((r) => r.stage));

const ROUND_META_BY_STAGE = Object.fromEntries(KNOCKOUT_ROUNDS.map((r) => [r.stage, r]));

const STAGES_BY_TEAM_COUNT = {
  2: ['FINAL'],
  4: ['SEMI_FINAL', 'FINAL'],
  8: ['QUARTER_FINAL', 'SEMI_FINAL', 'FINAL'],
  16: ['ROUND_OF_16', 'QUARTER_FINAL', 'SEMI_FINAL', 'FINAL'],
};

export function formatOrdinalRank(rank) {
  const n = Number(rank);
  if (n === 1) return '1st';
  if (n === 2) return '2nd';
  if (n === 3) return '3rd';
  return `${n}th`;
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

  // Champion ONLY when a real FINISHED FINAL match has a decided winner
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

  // All non-cancelled GROUP-stage matches across the tournament (ignore knockout stages)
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

    // Minimum required round-robin fixtures (single leg: n*(n-1)/2)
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

  // Also ensure no orphaned GROUP-stage match is still LIVE or SCHEDULED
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

  // Secondary unambiguous case: organizer entered total qualifiers evenly divisible by group count
  // (e.g., 4 groups of 4 with qualifiersCount = 8 -> 2 per group; or 2 groups of 2 with qualifiersCount = 2 -> 1 per group)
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

/**
 * Deterministic cross-group pairing for the initial knockout round.
 * - Uses official FIFA World Cup / UEFA cross-group pairing for standard K=2 with even group counts
 *   (A1 vs B2, C1 vs D2 in top half; B1 vs A2, D1 vs C2 in bottom half — keeping groupmates apart
 *   until the Final).
 * - Guarantees zero duplicate teams, zero fictional teams, and avoids same-group pairings whenever G > 1.
 */
function buildInitialCrossGroupPairings(groupBreakdowns, qualifiersPerGroup) {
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

  const totalQualified = flatQualified.length;
  if (totalQualified < 2 || totalQualified % 2 !== 0) {
    return { qualifiedTeams: flatQualified, pairings: [] };
  }

  // Case 1: Classic FIFA World Cup pairing (2 per group across even number of groups: 2, 4, 8 -> 4, 8, 16 teams)
  if (qualifiersPerGroup === 2 && G >= 2 && G % 2 === 0 && totalQualified === G * 2) {
    const topHalf = [];
    const bottomHalf = [];
    for (let i = 0; i < G; i += 2) {
      const grpA = qualifiedByGroup[i];
      const grpB = qualifiedByGroup[i + 1];
      topHalf.push({ home: grpA[0], away: grpB[1] });
      bottomHalf.push({ home: grpB[0], away: grpA[1] });
    }
    return {
      qualifiedTeams: flatQualified,
      pairings: [...topHalf, ...bottomHalf],
    };
  }

  // Case 2: 1 qualifier per group (every qualifier is already from a distinct group)
  if (qualifiersPerGroup === 1 && totalQualified === G) {
    const pairings = [];
    for (let i = 0; i < G; i += 2) {
      pairings.push({
        home: qualifiedByGroup[i][0],
        away: qualifiedByGroup[i + 1][0],
      });
    }
    return { qualifiedTeams: flatQualified, pairings };
  }

  // Case 3: General deterministic cross-group seeding (e.g., 4 per group, or odd group count)
  // Order by groupRank ascending, then groupIndex ascending
  const orderedByRank = [...flatQualified].sort((a, b) => {
    if (a.groupRank !== b.groupRank) return a.groupRank - b.groupRank;
    return a.groupIndex - b.groupIndex;
  });

  const half = totalQualified / 2;
  const highSeeds = orderedByRank.slice(0, half);
  const lowSeeds = orderedByRank.slice(half).reverse();

  // If any index pairs same-group teams and G > 1, rotate lowSeeds deterministically to eliminate clashes
  let bestLowSeeds = lowSeeds;
  if (G > 1) {
    let minClashes = Infinity;
    for (let shift = 0; shift < half; shift += 1) {
      const rotated = lowSeeds.map((_, idx) => lowSeeds[(idx + shift) % half]);
      let clashes = 0;
      for (let i = 0; i < half; i += 1) {
        if (highSeeds[i].groupId === rotated[i].groupId) clashes += 1;
      }
      if (clashes < minClashes) {
        minClashes = clashes;
        bestLowSeeds = rotated;
        if (clashes === 0) break;
      }
    }
  }

  const pairings = highSeeds.map((home, idx) => ({
    home,
    away: bestLowSeeds[idx],
  }));

  return { qualifiedTeams: flatQualified, pairings };
}

/**
 * Builds a complete, deterministic frontend-only knockout bracket projection from
 * completed group standings. Never invents scores, match dates, results, or winners.
 */
export function buildProjectedKnockoutBracket(groupStage, qualificationConfig) {
  if (!groupStage?.isCompleted || !qualificationConfig?.valid) {
    return {
      ready: false,
      qualifiedTeams: [],
      rounds: [],
      unsupportedSizeReason: '',
    };
  }

  const { qualifiedTeams, pairings } = buildInitialCrossGroupPairings(
    groupStage.groupBreakdowns,
    qualificationConfig.perGroup
  );

  const stageList = STAGES_BY_TEAM_COUNT[qualifiedTeams.length] || null;
  if (!stageList || pairings.length * 2 !== qualifiedTeams.length) {
    return {
      ready: false,
      qualifiedTeams,
      rounds: [],
      unsupportedSizeReason: `Standard knockout brackets support 2, 4, 8, or 16 qualified teams. Current completed standings produced ${qualifiedTeams.length} qualified clubs.`,
    };
  }

  const rounds = [];
  let prevRoundMeta = null;
  let prevSlotCount = pairings.length;

  stageList.forEach((stage, roundIdx) => {
    const meta = ROUND_META_BY_STAGE[stage];
    const isFirstRound = roundIdx === 0;
    const slotCount = isFirstRound ? pairings.length : Math.max(1, prevSlotCount / 2);

    const slots = Array.from({ length: slotCount }).map((_, idx) => {
      const slotNumber = idx + 1;
      if (isFirstRound) {
        const pair = pairings[idx];
        return {
          id: `projected-${stage}-${slotNumber}`,
          stage,
          bracketSlot: slotNumber,
          isProjected: true,
          homeQualifier: pair.home,
          awayQualifier: pair.away,
          homeTeam: pair.home.team,
          awayTeam: pair.away.team,
          homePlaceholder: null,
          awayPlaceholder: null,
        };
      }

      const feedA = idx * 2 + 1;
      const feedB = idx * 2 + 2;
      const feedLabel = prevRoundMeta?.code || 'Match';
      return {
        id: `projected-${stage}-${slotNumber}`,
        stage,
        bracketSlot: slotNumber,
        isProjected: true,
        homeQualifier: null,
        awayQualifier: null,
        homeTeam: null,
        awayTeam: null,
        homePlaceholder: `Winner ${feedLabel} #${feedA}`,
        awayPlaceholder: `Winner ${feedLabel} #${feedB}`,
      };
    });

    rounds.push({
      ...meta,
      isProjectedRound: true,
      matches: slots,
      hasLive: false,
      finishedCount: 0,
    });

    prevRoundMeta = meta;
    prevSlotCount = slotCount;
  });

  return {
    ready: true,
    qualifiedTeams,
    rounds,
    unsupportedSizeReason: '',
  };
}

/**
 * Single authoritative entry point used across Overview and Knockout views.
 * - Priority 1: If the backend already provides real knockout matches, display them.
 * - Priority 2: If Group Stage is completed and qualification config is valid,
 *   automatically calculate qualified teams and build the deterministic frontend bracket.
 * - Otherwise: Report exact Group Stage completion progress or missing configuration honestly.
 */
export function resolveTournamentKnockoutState(tournament, groups = [], teams = [], matches = []) {
  const persisted = extractPersistedKnockoutData(matches);
  const groupStage = evaluateGroupStage(tournament, groups, teams, matches);
  const qualificationConfig = resolveQualificationConfig(tournament, groupStage.groupBreakdowns);

  const projected =
    !persisted.hasPersistedKnockout && groupStage.isCompleted && qualificationConfig.valid
      ? buildProjectedKnockoutBracket(groupStage, qualificationConfig)
      : { ready: false, qualifiedTeams: [], rounds: [], unsupportedSizeReason: '' };

  const mode = persisted.hasPersistedKnockout
    ? 'PERSISTED'
    : projected.ready
      ? 'CALCULATED_FROM_GROUPS'
      : 'WAITING';

  return {
    mode,
    persisted,
    groupStage,
    qualificationConfig,
    projected,
    shouldAutoDisplayOnOverview: mode === 'PERSISTED' || mode === 'CALCULATED_FROM_GROUPS',
    tabBadge: persisted.hasPersistedKnockout
      ? persisted.stats.total
      : projected.ready
        ? `${projected.qualifiedTeams.length}Q`
        : null,
  };
}
