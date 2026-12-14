/**
 * Derives explicit match lifecycle & schedule status from real API Match fields.
 * Distinguishes Unscheduled, Scheduled, In Progress (LIVE), Completed (FINISHED), and Cancelled.
 */
export function getMatchDisplayStatus(match) {
  if (!match) return 'UNSCHEDULED';
  if (match.displayStatus) return match.displayStatus;
  const raw = match.status || 'SCHEDULED';
  if (raw === 'LIVE') return 'LIVE';
  if (raw === 'FINISHED') return 'FINISHED';
  if (raw === 'CANCELLED') return 'CANCELLED';
  return match.scheduledAt ? 'SCHEDULED' : 'UNSCHEDULED';
}

export function getMatchStatusBadge(displayStatus) {
  switch (displayStatus) {
    case 'UNSCHEDULED':
      return {
        label: 'Not Scheduled',
        shortLabel: 'Unscheduled',
        headerClasses: 'border border-amber-300/60 bg-amber-400/20 text-amber-100',
        lightClasses: 'border-amber-200 bg-amber-50 text-amber-800',
      };
    case 'SCHEDULED':
      return {
        label: 'Scheduled',
        shortLabel: 'Scheduled',
        headerClasses: 'border border-[#EAE0CF]/40 bg-white/15 text-[#EAE0CF]',
        lightClasses: 'border-[#94B4C1]/60 bg-[#EAE0CF]/50 text-[#213448]',
      };
    case 'LIVE':
      return {
        label: 'In Progress',
        shortLabel: 'Live',
        headerClasses: 'bg-emerald-400 text-[#213448]',
        lightClasses: 'border-emerald-300 bg-emerald-50 text-emerald-800',
      };
    case 'FINISHED':
      return {
        label: 'Completed',
        shortLabel: 'Completed',
        headerClasses: 'border border-white/30 bg-[#94B4C1]/30 text-white',
        lightClasses: 'border-slate-200 bg-slate-100 text-[#213448]',
      };
    case 'CANCELLED':
      return {
        label: 'Cancelled',
        shortLabel: 'Cancelled',
        headerClasses: 'border border-red-300/60 bg-red-500/25 text-red-100',
        lightClasses: 'border-red-200 bg-red-50 text-red-700',
      };
    default:
      return {
        label: displayStatus || 'Scheduled',
        shortLabel: displayStatus || 'Scheduled',
        headerClasses: 'bg-white/15 text-[#EAE0CF]',
        lightClasses: 'border-slate-200 bg-slate-100 text-[#213448]',
      };
  }
}

/**
 * Splits a persisted ISO timestamp into local date (YYYY-MM-DD) and time (HH:mm) inputs.
 * Returns empty strings when scheduledAt is null so no default date/time is ever fabricated.
 */
export function splitIsoToLocalDateAndTime(isoValue) {
  if (!isoValue) return { date: '', time: '' };
  const parsed = new Date(isoValue);
  if (Number.isNaN(parsed.getTime())) return { date: '', time: '' };

  const pad = (n) => String(n).padStart(2, '0');
  const date = `${parsed.getFullYear()}-${pad(parsed.getMonth() + 1)}-${pad(parsed.getDate())}`;
  const time = `${pad(parsed.getHours())}:${pad(parsed.getMinutes())}`;
  return { date, time };
}

/**
 * Combines explicit local date (YYYY-MM-DD) and time (HH:mm) strings into a validated ISO string.
 */
export function combineLocalDateAndTimeToIso(dateStr, timeStr) {
  const cleanDate = (dateStr || '').trim();
  const cleanTime = (timeStr || '').trim();

  if (!cleanDate || !cleanTime) {
    return { error: 'Please select both a date and a kickoff time.' };
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDate) || !/^\d{2}:\d{2}$/.test(cleanTime)) {
    return { error: 'Please provide a valid date and time.' };
  }

  const parsed = new Date(`${cleanDate}T${cleanTime}`);
  if (Number.isNaN(parsed.getTime())) {
    return { error: 'Invalid date or time value.' };
  }

  const year = parsed.getFullYear();
  if (year < 2020 || year > 2100) {
    return { error: 'Please choose a valid year between 2020 and 2100.' };
  }

  return { iso: parsed.toISOString() };
}

export function formatMatchKickoff(isoValue) {
  if (!isoValue) return null;
  const parsed = new Date(isoValue);
  if (Number.isNaN(parsed.getTime())) return null;

  const datePart = parsed.toLocaleDateString(undefined, {
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
  const timePart = parsed.toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
  });
  return { datePart, timePart, full: `${datePart} · ${timePart}` };
}

/**
 * Calculates exact expected round-robin fixture counts strictly from real teams/groups.
 */
export function calculateExpectedFixtures(tournament, teams = [], groups = [], legs = 1) {
  const resolvedLegs = Number(legs) === 2 ? 2 : 1;

  if (!tournament) {
    return { ready: false, totalMatches: 0, reason: 'Tournament data unavailable.' };
  }

  if (tournament.format === 'LIGA') {
    const n = teams.length;
    if (n < 2) {
      return {
        ready: false,
        totalMatches: 0,
        roundsPerLeg: 0,
        hasBye: false,
        reason: 'Register at least 2 teams in this League before generating fixtures.',
      };
    }
    const perLeg = (n * (n - 1)) / 2;
    const roundsPerLeg = n % 2 === 0 ? n - 1 : n;
    return {
      ready: true,
      totalMatches: perLeg * resolvedLegs,
      perLegMatches: perLeg,
      roundsPerLeg,
      totalRounds: roundsPerLeg * resolvedLegs,
      hasBye: n % 2 !== 0,
      teamCount: n,
    };
  }

  // GROUPS format
  if (groups.length === 0) {
    return {
      ready: false,
      totalMatches: 0,
      reason: 'Create groups and assign teams before generating group-stage fixtures.',
    };
  }

  const groupSummaries = groups.map((g) => {
    const count = (g.teams || []).length;
    const perLeg = count >= 2 ? (count * (count - 1)) / 2 : 0;
    return {
      id: g.id,
      name: g.name,
      teamCount: count,
      matchesCount: perLeg * resolvedLegs,
      hasBye: count >= 2 && count % 2 !== 0,
    };
  });

  const incomplete = groupSummaries.filter((g) => g.teamCount < 2);
  if (incomplete.length > 0) {
    return {
      ready: false,
      totalMatches: 0,
      groupSummaries,
      reason: `Assign at least 2 teams to every group first (${incomplete
        .map((g) => `${g.name}: ${g.teamCount}`)
        .join(', ')}).`,
    };
  }

  const totalMatches = groupSummaries.reduce((sum, g) => sum + g.matchesCount, 0);
  return {
    ready: totalMatches > 0,
    totalMatches,
    groupSummaries,
    hasBye: groupSummaries.some((g) => g.hasBye),
  };
}

/**
 * Resolves finished-match winner metadata strictly for FINISHED matches.
 * Uses persisted `winnerTeamId` first (handling forfeits and tiebreakers cleanly),
 * falling back to numeric score comparison only when `winnerTeamId` is unset.
 * Upcoming, live, and cancelled matches are never marked as won.
 */
export function resolveFinishedMatchOutcome(match) {
  const isFinished = match?.status
    ? match.status === 'FINISHED'
    : getMatchDisplayStatus(match) === 'FINISHED';
  if (!isFinished) {
    return {
      isFinished: false,
      homeWon: false,
      awayWon: false,
      isDraw: false,
      winnerTeamId: null,
    };
  }

  const homeId = match?.homeTeam?.id || match?.homeTeamId || null;
  const awayId = match?.awayTeam?.id || match?.awayTeamId || null;
  let winnerTeamId = match?.winnerTeamId || null;

  if (
    !winnerTeamId &&
    match?.homeScore !== null &&
    match?.homeScore !== undefined &&
    match?.awayScore !== null &&
    match?.awayScore !== undefined
  ) {
    const hs = Number(match.homeScore);
    const as = Number(match.awayScore);
    if (Number.isFinite(hs) && Number.isFinite(as)) {
      if (hs > as) winnerTeamId = homeId;
      else if (as > hs) winnerTeamId = awayId;
    }
  }

  const homeWon = Boolean(winnerTeamId && homeId && winnerTeamId === homeId);
  const awayWon = Boolean(winnerTeamId && awayId && winnerTeamId === awayId);
  const isDraw = !homeWon && !awayWon;

  return {
    isFinished: true,
    homeWon,
    awayWon,
    isDraw,
    winnerTeamId: homeWon ? homeId : awayWon ? awayId : null,
  };
}

/**
 * Returns SofaScore-style font weight classes for team names and scores:
 * - FINISHED with winner: winner -> font-bold, loser -> font-normal
 * - FINISHED draw: both -> equal weight (drawClass, default 'font-semibold')
 * - Upcoming / Live / Cancelled: preserves default weights (no winner highlight)
 */
export function getFinishedMatchWeightClasses(
  match,
  {
    winnerClass = 'font-bold',
    loserClass = 'font-normal',
    drawClass = 'font-semibold',
    defaultNameClass = 'font-semibold',
    defaultScoreClass = 'font-bold',
  } = {}
) {
  const outcome = resolveFinishedMatchOutcome(match);
  if (!outcome.isFinished) {
    return {
      ...outcome,
      homeNameClass: defaultNameClass,
      awayNameClass: defaultNameClass,
      homeScoreClass: defaultScoreClass,
      awayScoreClass: defaultScoreClass,
    };
  }

  if (outcome.isDraw) {
    return {
      ...outcome,
      homeNameClass: drawClass,
      awayNameClass: drawClass,
      homeScoreClass: drawClass,
      awayScoreClass: drawClass,
    };
  }

  return {
    ...outcome,
    homeNameClass: outcome.homeWon ? winnerClass : loserClass,
    awayNameClass: outcome.awayWon ? winnerClass : loserClass,
    homeScoreClass: outcome.homeWon ? winnerClass : loserClass,
    awayScoreClass: outcome.awayWon ? winnerClass : loserClass,
  };
}
