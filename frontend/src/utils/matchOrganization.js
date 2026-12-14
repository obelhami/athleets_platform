import { getMatchDisplayStatus } from './matchSchedule';
import { getKnockoutStageLabel, KNOCKOUT_ROUNDS } from './knockoutBracket';

export function isLiveMatch(match) {
  return match?.status === 'LIVE';
}

export function isFinishedMatch(match) {
  return match?.status === 'FINISHED';
}

export function isCancelledMatch(match) {
  return match?.status === 'CANCELLED';
}

export function isScheduledTimestampValid(match) {
  if (!match?.scheduledAt) return false;
  return !Number.isNaN(Date.parse(match.scheduledAt));
}

export function isUpcomingMatch(match) {
  return Boolean(match) && !isLiveMatch(match) && !isFinishedMatch(match) && !isCancelledMatch(match);
}

/**
 * Local calendar YYYY-MM-DD key from an ISO timestamp.
 */
export function getLocalDateKey(isoValue) {
  if (!isoValue) return '';
  const parsed = new Date(isoValue);
  if (Number.isNaN(parsed.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${parsed.getFullYear()}-${pad(parsed.getMonth() + 1)}-${pad(parsed.getDate())}`;
}

export function formatMatchDateHeading(dateKey, referenceDate = new Date()) {
  if (!dateKey) return '';
  const [y, m, d] = dateKey.split('-').map(Number);
  const target = new Date(y, (m || 1) - 1, d || 1);
  if (Number.isNaN(target.getTime())) return dateKey;

  const todayKey = getLocalDateKey(referenceDate.toISOString());
  const tomorrowDate = new Date(referenceDate);
  tomorrowDate.setDate(tomorrowDate.getDate() + 1);
  const tomorrowKey = getLocalDateKey(tomorrowDate.toISOString());

  const formatted = target.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: target.getFullYear() !== referenceDate.getFullYear() ? 'numeric' : undefined,
  });

  if (dateKey === todayKey) return `Today · ${formatted}`;
  if (dateKey === tomorrowKey) return `Tomorrow · ${formatted}`;
  return formatted;
}

export function getMatchStageLabel(stage) {
  if (!stage) return 'Match';
  if (stage === 'LIGA') return 'League';
  if (stage === 'GROUP') return 'Group Stage';
  return getKnockoutStageLabel(stage);
}

export function groupMatchesByRound(matchList) {
  const byRound = new Map();
  for (const m of matchList) {
    const r = Number(m.roundNumber) || 1;
    if (!byRound.has(r)) byRound.set(r, []);
    byRound.get(r).push(m);
  }
  return Array.from(byRound.entries()).sort((a, b) => a[0] - b[0]);
}

function sortByScheduleAscThenRound(a, b) {
  const hasA = isScheduledTimestampValid(a);
  const hasB = isScheduledTimestampValid(b);
  if (hasA && hasB) {
    const diff = Date.parse(a.scheduledAt) - Date.parse(b.scheduledAt);
    if (diff !== 0) return diff;
  } else if (hasA !== hasB) {
    return hasA ? -1 : 1;
  }
  const legDiff = (Number(a.legNumber) || 1) - (Number(b.legNumber) || 1);
  if (legDiff !== 0) return legDiff;
  return (Number(a.roundNumber) || 0) - (Number(b.roundNumber) || 0);
}

function sortFinishedMatchesDesc(a, b) {
  const hasA = isScheduledTimestampValid(a);
  const hasB = isScheduledTimestampValid(b);
  if (hasA && hasB) {
    const diff = Date.parse(b.scheduledAt) - Date.parse(a.scheduledAt);
    if (diff !== 0) return diff;
  } else if (hasA !== hasB) {
    return hasA ? -1 : 1;
  }
  const legDiff = (Number(b.legNumber) || 1) - (Number(a.legNumber) || 1);
  if (legDiff !== 0) return legDiff;
  return (Number(b.roundNumber) || 0) - (Number(a.roundNumber) || 0);
}

export function filterTournamentMatches(
  matches = [],
  {
    scopeFilter = 'ALL',
    statusFilter = 'ALL',
    stageFilter = 'ALL',
    legFilter = 'ALL',
    groupFilter = 'ALL',
    teamFilter = 'ALL',
    dateFilter = '',
    searchQuery = '',
  } = {},
  { isLeague = false, myTeamId = '' } = {}
) {
  const q = (searchQuery || '').trim().toLowerCase();
  const cleanDate = (dateFilter || '').trim();

  return (matches || []).filter((m) => {
    if (!m) return false;

    if (scopeFilter === 'MY_TEAM') {
      if (!myTeamId || (m.homeTeamId !== myTeamId && m.awayTeamId !== myTeamId)) {
        return false;
      }
    }

    const displayStatus = getMatchDisplayStatus(m);
    if (statusFilter !== 'ALL' && displayStatus !== statusFilter) return false;
    if (stageFilter !== 'ALL' && m.stage !== stageFilter) return false;
    if (legFilter !== 'ALL' && String(m.legNumber || 1) !== legFilter) return false;

    if (teamFilter !== 'ALL' && m.homeTeamId !== teamFilter && m.awayTeamId !== teamFilter) {
      return false;
    }

    if (!isLeague && groupFilter === 'KNOCKOUT') {
      if (m.groupId || m.stage === 'GROUP') return false;
    } else if (!isLeague && groupFilter !== 'ALL' && m.groupId !== groupFilter) {
      return false;
    }

    if (cleanDate) {
      const matchDateKey = getLocalDateKey(m.scheduledAt);
      if (matchDateKey !== cleanDate) return false;
    }

    if (q) {
      const homeName = (m.homeTeam?.name || '').toLowerCase();
      const awayName = (m.awayTeam?.name || '').toLowerCase();
      const grpName = (m.group?.name || '').toLowerCase();
      const stageName = getMatchStageLabel(m.stage).toLowerCase();
      const roundStr = `round ${m.roundNumber || 1}`;
      if (
        !homeName.includes(q) &&
        !awayName.includes(q) &&
        !grpName.includes(q) &&
        !stageName.includes(q) &&
        !roundStr.includes(q)
      ) {
        return false;
      }
    }

    return true;
  });
}

function buildUnscheduledSections(unscheduledMatches, { isLeague, groups = [] }) {
  if (!unscheduledMatches.length) {
    return {
      leagueSections: [],
      groupSections: { grouped: [], otherStage: [], knockoutStages: [] },
    };
  }

  if (isLeague) {
    const byLeg = new Map();
    for (const m of unscheduledMatches) {
      const leg = Number(m.legNumber) || 1;
      if (!byLeg.has(leg)) byLeg.set(leg, []);
      byLeg.get(leg).push(m);
    }
    const leagueSections = Array.from(byLeg.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([legNumber, legMatches]) => ({
        legNumber,
        label: legNumber === 1 ? 'First Leg (Leg 1)' : `Second Leg (Leg ${legNumber})`,
        rounds: groupMatchesByRound(legMatches),
        total: legMatches.length,
      }));
    return {
      leagueSections,
      groupSections: { grouped: [], otherStage: [], knockoutStages: [] },
    };
  }

  const map = new Map();
  for (const g of groups || []) {
    map.set(g.id, { id: g.id, name: g.name, matches: [] });
  }

  const otherStage = [];
  for (const m of unscheduledMatches) {
    if (m.groupId) {
      if (!map.has(m.groupId)) {
        map.set(m.groupId, {
          id: m.groupId,
          name: m.group?.name || 'Group',
          matches: [],
        });
      }
      map.get(m.groupId).matches.push(m);
    } else {
      otherStage.push(m);
    }
  }

  const grouped = Array.from(map.values())
    .filter((section) => section.matches.length > 0)
    .map((section) => ({
      ...section,
      rounds: groupMatchesByRound(section.matches),
    }));

  const stageOrder = new Map(KNOCKOUT_ROUNDS.map((r, idx) => [r.stage, idx]));
  const knockoutByStage = new Map();
  for (const m of otherStage) {
    const st = m.stage || 'PLAYOFF';
    if (!knockoutByStage.has(st)) knockoutByStage.set(st, []);
    knockoutByStage.get(st).push(m);
  }
  const knockoutStages = Array.from(knockoutByStage.entries())
    .sort((a, b) => (stageOrder.get(a[0]) ?? 99) - (stageOrder.get(b[0]) ?? 99))
    .map(([stage, stageMatches]) => ({
      stage,
      label: getKnockoutStageLabel(stage),
      matches: stageMatches,
    }));

  return {
    leagueSections: [],
    groupSections: { grouped, otherStage, knockoutStages },
  };
}

/**
 * Classifies filtered matches into disjoint buckets:
 * 1. Live Matches (`LIVE`)
 * 2. Upcoming Matches:
 *    - Scheduled matches (`SCHEDULED` + valid `scheduledAt`), grouped chronologically by local date
 *    - Unscheduled fixtures (`SCHEDULED` without `scheduledAt`), grouped by round & stage/group
 * 3. Finished Matches (`FINISHED`) (+ Cancelled matches if present)
 */
export function organizeTournamentMatches(
  filteredMatches = [],
  { isLeague = false, groups = [], nowMs = Date.now() } = {}
) {
  const liveMatches = [];
  const scheduledUpcoming = [];
  const unscheduledUpcoming = [];
  const finishedMatches = [];
  const cancelledMatches = [];

  for (const m of filteredMatches) {
    if (!m?.id) continue;
    if (isLiveMatch(m)) {
      liveMatches.push(m);
    } else if (isFinishedMatch(m)) {
      finishedMatches.push(m);
    } else if (isCancelledMatch(m)) {
      cancelledMatches.push(m);
    } else if (isScheduledTimestampValid(m)) {
      scheduledUpcoming.push(m);
    } else {
      unscheduledUpcoming.push(m);
    }
  }

  liveMatches.sort(sortByScheduleAscThenRound);
  scheduledUpcoming.sort(sortByScheduleAscThenRound);
  finishedMatches.sort(sortFinishedMatchesDesc);
  cancelledMatches.sort(sortFinishedMatchesDesc);

  const nextUpcoming =
    scheduledUpcoming.find((m) => Date.parse(m.scheduledAt) >= nowMs) || null;
  const nextUpcomingMatchId = nextUpcoming?.id || null;

  const refDate = new Date(nowMs);
  const byDateMap = new Map();
  for (const m of scheduledUpcoming) {
    const key = getLocalDateKey(m.scheduledAt);
    if (!byDateMap.has(key)) {
      byDateMap.set(key, {
        dateKey: key,
        label: formatMatchDateHeading(key, refDate),
        matches: [],
      });
    }
    byDateMap.get(key).matches.push(m);
  }
  const scheduledUpcomingGroups = Array.from(byDateMap.values());

  const unscheduledSections = buildUnscheduledSections(unscheduledUpcoming, {
    isLeague,
    groups,
  });

  return {
    liveMatches,
    scheduledUpcoming,
    scheduledUpcomingGroups,
    nextUpcomingMatchId,
    unscheduledUpcoming,
    unscheduledSections,
    finishedMatches,
    cancelledMatches,
    upcomingCount: scheduledUpcoming.length + unscheduledUpcoming.length,
    totalFiltered: filteredMatches.length,
  };
}

/**
 * Compact Overview Matchday selector:
 * - All live matches (`status === 'LIVE'`)
 * - Closest upcoming scheduled matches (`status === 'SCHEDULED'` with future `scheduledAt`),
 *   capped at `maxUpcoming` so Overview remains concise.
 */
export function getOverviewMatchdayData(
  matches = [],
  { maxUpcoming = 4, nowMs = Date.now() } = {}
) {
  const safe = Array.isArray(matches) ? matches : [];
  const liveMatches = safe.filter((m) => m?.id && isLiveMatch(m)).sort(sortByScheduleAscThenRound);
  const liveIds = new Set(liveMatches.map((m) => m.id));

  const allUpcomingScheduled = safe
    .filter(
      (m) =>
        m?.id &&
        !liveIds.has(m.id) &&
        isUpcomingMatch(m) &&
        isScheduledTimestampValid(m) &&
        Date.parse(m.scheduledAt) >= nowMs
    )
    .sort(sortByScheduleAscThenRound);

  return {
    liveMatches,
    upcomingMatches: allUpcomingScheduled.slice(0, maxUpcoming),
    totalUpcomingCount: allUpcomingScheduled.length,
    nextMatchId: allUpcomingScheduled[0]?.id || null,
  };
}
