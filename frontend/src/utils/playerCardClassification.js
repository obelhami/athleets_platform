/**
 * Tournament-specific Football Player Card classification utility.
 *
 * Strictly uses real persisted statistics from GET /api/tournaments/:tournamentId/statistics
 * (`playerStats`). Never compares players across different tournaments and never invents values.
 *
 * Priority:
 *  1. LEGEND  — Highest goals (> 0) in this tournament; ties broken by highest assists;
 *               if goals and assists are both tied, all tied players receive LEGEND.
 *  2. SPECIAL — Highest assists (> 0) in this tournament; all players tied at highest
 *               assists receive SPECIAL (no goals tiebreaker).
 *  3. ELITE   — Default card for all other players.
 */
export function buildTournamentPlayerCardMeta(playerStatsList = []) {
  const statsById = {};
  const themesById = {};

  if (!Array.isArray(playerStatsList) || playerStatsList.length === 0) {
    return { statsById, themesById };
  }

  const normalized = [];

  for (const ps of playerStatsList) {
    const id = ps?.playerId || ps?.id;
    if (!id) continue;

    const goals = typeof ps.goals === 'number' && Number.isFinite(ps.goals) ? ps.goals : 0;
    const assists = typeof ps.assists === 'number' && Number.isFinite(ps.assists) ? ps.assists : 0;
    const yellowCards =
      typeof ps.yellowCards === 'number' && Number.isFinite(ps.yellowCards) ? ps.yellowCards : 0;
    const redCards =
      typeof ps.redCards === 'number' && Number.isFinite(ps.redCards) ? ps.redCards : 0;
    const matchesPlayed =
      typeof ps.matchesPlayed === 'number' && Number.isFinite(ps.matchesPlayed)
        ? ps.matchesPlayed
        : undefined;

    statsById[id] = {
      goals,
      assists,
      yellowCards,
      redCards,
      ...(matchesPlayed !== undefined ? { matchesPlayed } : {}),
    };
    themesById[id] = 'elite';
    normalized.push({ id, goals, assists });
  }

  if (normalized.length === 0) {
    return { statsById, themesById };
  }

  // 1. LEGEND: Highest goals (> 0), with assists as tiebreaker
  let maxGoals = 0;
  for (const p of normalized) {
    if (p.goals > maxGoals) maxGoals = p.goals;
  }

  const legendIds = new Set();
  if (maxGoals > 0) {
    const topGoalScorers = normalized.filter((p) => p.goals === maxGoals);
    let maxAssistsAmongTopScorers = -1;
    for (const p of topGoalScorers) {
      if (p.assists > maxAssistsAmongTopScorers) {
        maxAssistsAmongTopScorers = p.assists;
      }
    }
    for (const p of topGoalScorers) {
      if (p.assists === maxAssistsAmongTopScorers) {
        legendIds.add(p.id);
        themesById[p.id] = 'legend';
      }
    }
  }

  // 2. SPECIAL: Highest assists (> 0), all tied players (no goals tiebreaker)
  //    Priority: LEGEND > SPECIAL > ELITE
  let maxAssists = 0;
  for (const p of normalized) {
    if (p.assists > maxAssists) maxAssists = p.assists;
  }

  if (maxAssists > 0) {
    for (const p of normalized) {
      if (p.assists === maxAssists && !legendIds.has(p.id)) {
        themesById[p.id] = 'special';
      }
    }
  }

  return { statsById, themesById };
}

export function getCardClassificationLabel(theme) {
  if (theme === 'legend') return 'LEGEND · Top Scorer';
  if (theme === 'special') return 'SPECIAL · Top Assists';
  return 'ELITE · Tournament Card';
}
