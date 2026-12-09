/**
 * Computes official League leaderboard rows from all real teams in the League
 * and real FINISHED match records returned by the backend.
 *
 * - Always includes every team belonging to the League (even before matches are played).
 * - Before any match is FINISHED, every team starts with legitimate initial values
 *   (0 played, 0 wins, 0 draws, 0 losses, 0 GF, 0 GA, 0 GD, 0 points).
 * - Never fabricates match results or statistics.
 * - Recalculates automatically once real FINISHED matches exist.
 */
export function computeLeagueStandings(teams = [], matches = []) {
  const finishedMatches = (matches || []).filter(
    (m) =>
      m &&
      m.status === 'FINISHED' &&
      m.homeTeamId &&
      m.awayTeamId &&
      Number.isFinite(Number(m.homeScore)) &&
      Number.isFinite(Number(m.awayScore))
  );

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
    const home = ensureRow(match.homeTeamId, match.homeTeam);
    const away = ensureRow(match.awayTeamId, match.awayTeam);
    const hs = Number(match.homeScore);
    const as = Number(match.awayScore);

    home.played += 1;
    away.played += 1;
    home.goalsFor += hs;
    home.goalsAgainst += as;
    away.goalsFor += as;
    away.goalsAgainst += hs;

    if (hs > as) {
      home.won += 1;
      home.points += 3;
      away.lost += 1;
    } else if (hs < as) {
      away.won += 1;
      away.points += 3;
      home.lost += 1;
    } else {
      home.drawn += 1;
      away.drawn += 1;
      home.points += 1;
      away.points += 1;
    }

    home.goalDifference = home.goalsFor - home.goalsAgainst;
    away.goalDifference = away.goalsFor - away.goalsAgainst;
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
