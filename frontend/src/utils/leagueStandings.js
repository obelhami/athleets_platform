/**
 * Shared standings calculation for League (LIGA) and Group-stage (GROUPS) tables.
 *
 * - Always includes every real team belonging to the division/group (even before matches are played).
 * - Before any match is FINISHED, every team starts with legitimate initial values
 *   (0 played, 0 wins, 0 draws, 0 losses, 0 GF, 0 GA, 0 GD, 0 points).
 * - Uses standard football scoring: Win = 3 points, Draw = 1 point, Loss = 0 points.
 * - Counts strictly FINISHED matches with numeric scores; SCHEDULED, UNSCHEDULED, LIVE, and
 *   CANCELLED matches are never counted.
 * - Never fabricates match results or statistics.
 * - Tie-breaker / ordering when finished matches exist:
 *   Points (desc) -> Goal Difference (desc) -> Goals For (desc) -> Team Name (asc).
 */
export function isCompletedScoredMatch(match) {
  return Boolean(
    match &&
      match.status === 'FINISHED' &&
      match.homeTeamId &&
      match.awayTeamId &&
      Number.isFinite(Number(match.homeScore)) &&
      Number.isFinite(Number(match.awayScore))
  );
}

export function computeStandings(
  teams = [],
  matches = [],
  { includeMatchTeamsAsFallback = true } = {}
) {
  const finishedMatches = (matches || []).filter(isCompletedScoredMatch);

  const rowsByTeamId = new Map();
  let insertionOrder = 0;

  function ensureRow(teamId, fallbackTeam = null) {
    if (!rowsByTeamId.has(teamId)) {
      rowsByTeamId.set(teamId, {
        teamId,
        team: fallbackTeam || { id: teamId, name: 'Club', logoUrl: null },
        order: insertionOrder++,
        played: 0,
        won: 0,
        drawn: 0,
        lost: 0,
        goalsFor: 0,
        goalsAgainst: 0,
        goalDifference: 0,
        points: 0,
      });
    } else if (fallbackTeam) {
      const existing = rowsByTeamId.get(teamId);
      if (!existing.team?.logoUrl && fallbackTeam.logoUrl) {
        existing.team = { ...existing.team, ...fallbackTeam };
      }
    }
    return rowsByTeamId.get(teamId);
  }

  for (const team of teams || []) {
    if (team?.id) {
      ensureRow(team.id, team);
    }
  }

  for (const match of finishedMatches) {
    const home = includeMatchTeamsAsFallback
      ? ensureRow(match.homeTeamId, match.homeTeam)
      : rowsByTeamId.get(match.homeTeamId);
    const away = includeMatchTeamsAsFallback
      ? ensureRow(match.awayTeamId, match.awayTeam)
      : rowsByTeamId.get(match.awayTeamId);

    const hs = Number(match.homeScore);
    const as = Number(match.awayScore);

    if (home) {
      home.played += 1;
      home.goalsFor += hs;
      home.goalsAgainst += as;
      if (hs > as) {
        home.won += 1;
        home.points += 3;
      } else if (hs < as) {
        home.lost += 1;
      } else {
        home.drawn += 1;
        home.points += 1;
      }
      home.goalDifference = home.goalsFor - home.goalsAgainst;
    }

    if (away) {
      away.played += 1;
      away.goalsFor += as;
      away.goalsAgainst += hs;
      if (as > hs) {
        away.won += 1;
        away.points += 3;
      } else if (as < hs) {
        away.lost += 1;
      } else {
        away.drawn += 1;
        away.points += 1;
      }
      away.goalDifference = away.goalsFor - away.goalsAgainst;
    }
  }

  const rows = Array.from(rowsByTeamId.values());

  if (finishedMatches.length === 0) {
    // No completed matches yet: preserve registration order without inventing tie-breakers
    return rows.sort((a, b) => a.order - b.order);
  }

  return rows.sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.goalDifference !== a.goalDifference) return b.goalDifference - a.goalDifference;
    if (b.goalsFor !== a.goalsFor) return b.goalsFor - a.goalsFor;
    return (a.team?.name || '').localeCompare(b.team?.name || '');
  });
}

/**
 * Computes official League leaderboard rows from all real teams in the League
 * and real FINISHED match records returned by the backend.
 */
export function computeLeagueStandings(teams = [], matches = []) {
  return computeStandings(teams, matches, { includeMatchTeamsAsFallback: true });
}

/**
 * Resolves the real teams currently belonging to a specific group without mixing groups.
 */
export function resolveGroupTeams(group, teams = []) {
  if (!group?.id) return [];
  const hasTeamsList = Array.isArray(teams) && teams.length > 0;
  if (hasTeamsList) {
    return teams.filter((team) => team?.groupId === group.id);
  }
  return Array.isArray(group.teams) ? group.teams : [];
}

/**
 * Filters matches strictly to GROUP-stage matches belonging to the target group.
 */
export function filterGroupMatches(groupId, matches = []) {
  if (!groupId || !Array.isArray(matches)) return [];
  return matches.filter(
    (match) => match && match.groupId === groupId && (!match.stage || match.stage === 'GROUP')
  );
}

/**
 * Computes independent standings strictly for one group and its own GROUP-stage matches.
 */
export function computeGroupStandings(group, teams = [], matches = []) {
  const groupTeams = resolveGroupTeams(group, teams);
  const groupMatches = filterGroupMatches(group?.id, matches);
  return computeStandings(groupTeams, groupMatches, { includeMatchTeamsAsFallback: false });
}
