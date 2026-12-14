import { useCallback, useEffect, useMemo, useState } from 'react';
import { getTournamentStatistics } from '../../services/auth';
import { computeStandings, isCompletedScoredMatch } from '../../utils/leagueStandings';
import { buildTournamentPlayerCardMeta } from '../../utils/playerCardClassification';
import { PlayerAvatar, TeamCrest } from './TournamentVisuals';
import { FootballPlayerCard } from './FootballPlayerCard';

function formatPlayerName(player) {
  if (!player) return 'Player';
  const full = `${player.firstName || ''} ${player.lastName || ''}`.trim();
  return full || (player.intraLogin ? `@${player.intraLogin}` : 'Player');
}

/**
 * Displays real persisted tournament & player statistics fetched from
 * GET /api/tournaments/:tournamentId/statistics plus real team performance
 * derived strictly from persisted Match records.
 */
export function TournamentStatisticsPanel({
  tournamentId,
  teams = [],
  matches = [],
  theme,
}) {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [teamFilter, setTeamFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const loadStats = useCallback(async () => {
    if (!tournamentId) return;
    setLoading(true);
    setError('');
    try {
      const data = await getTournamentStatistics(tournamentId);
      setStats(data);
    } catch (err) {
      setError(err.message || 'Unable to load tournament statistics.');
    } finally {
      setLoading(false);
    }
  }, [tournamentId]);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  const completedMatchesCount = useMemo(
    () => (matches || []).filter(isCompletedScoredMatch).length,
    [matches]
  );

  const teamPerformance = useMemo(() => {
    if (!teams || teams.length === 0) return [];
    return computeStandings(teams, matches, { includeMatchTeamsAsFallback: true });
  }, [teams, matches]);

  const maxTeamGoals = useMemo(
    () => Math.max(1, ...teamPerformance.map((t) => t.goalsFor || 0)),
    [teamPerformance]
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2.5 rounded-2xl border border-slate-200/80 bg-white p-8 text-sm font-medium text-[#547792]">
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#94B4C1] border-t-[#213448]" />
        Loading tournament statistics...
      </div>
    );
  }

  if (error || !stats) {
    return (
      <div
        role="alert"
        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700"
      >
        <span>{error || 'Statistics are currently unavailable.'}</span>
        <button
          type="button"
          onClick={loadStats}
          className="cursor-pointer text-xs font-bold underline hover:text-red-900"
        >
          Retry
        </button>
      </div>
    );
  }

  const { overview, topScorers = [], topAssists = [], playerStats = [] } = stats;
  const { themesById } = buildTournamentPlayerCardMeta(playerStats);

  const yellowCardLeaders = playerStats
    .filter((p) => (p.yellowCards || 0) > 0)
    .sort((a, b) => (b.yellowCards || 0) - (a.yellowCards || 0) || (b.redCards || 0) - (a.redCards || 0))
    .slice(0, 6);

  const redCardLeaders = playerStats
    .filter((p) => (p.redCards || 0) > 0)
    .sort((a, b) => (b.redCards || 0) - (a.redCards || 0) || (b.yellowCards || 0) - (a.yellowCards || 0))
    .slice(0, 6);

  const totalYellowCards = playerStats.reduce((sum, p) => sum + (p.yellowCards || 0), 0);
  const totalRedCards = playerStats.reduce((sum, p) => sum + (p.redCards || 0), 0);

  const teamOptions = Array.from(
    new Set(playerStats.map((p) => p.teamName).filter(Boolean))
  ).sort((a, b) => a.localeCompare(b));

  const filteredPlayerStats = playerStats.filter((player) => {
    if (teamFilter !== 'ALL' && player.teamName !== teamFilter) return false;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    const fullName = formatPlayerName(player).toLowerCase();
    const login = (player.intraLogin || '').toLowerCase();
    const teamName = (player.teamName || '').toLowerCase();
    return fullName.includes(q) || login.includes(q) || teamName.includes(q);
  });

  return (
    <div className="space-y-6">
      {/* Competition Telemetry Summary */}
      <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
          <div>
            <h3 className="text-base font-bold tracking-tight text-[#213448] sm:text-lg">
              Competition Statistics
            </h3>
            <p className="mt-0.5 text-xs text-[#547792]">
              Live and finished match records across the tournament.
            </p>
          </div>
          <button
            type="button"
            onClick={loadStats}
            className="cursor-pointer rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#213448] transition hover:border-[#94B4C1] hover:bg-slate-50"
          >
            Refresh
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-3 sm:p-5 xl:grid-cols-6">
          <div className="rounded-xl border border-slate-200/80 bg-[#F7F9FB] p-3.5">
            <p className="text-xs text-[#547792]">Matches</p>
            <p className="mt-1 text-xl font-bold text-[#213448]">{overview?.totalMatches ?? 0}</p>
          </div>
          <div className="rounded-xl border border-slate-200/80 bg-[#F7F9FB] p-3.5">
            <p className="text-xs text-[#547792]">Finished</p>
            <p className="mt-1 text-xl font-bold text-[#213448]">{overview?.finishedMatches ?? 0}</p>
          </div>
          <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/50 p-3.5">
            <p className="text-xs text-emerald-700">Live</p>
            <p className="mt-1 text-xl font-bold text-emerald-800">{overview?.liveMatches ?? 0}</p>
          </div>
          <div className="rounded-xl border border-[#94B4C1]/60 bg-[#213448] p-3.5 text-white">
            <p className="text-xs text-[#94B4C1]">Total Goals</p>
            <p className="mt-1 text-xl font-bold text-[#EAE0CF]">{overview?.totalGoals ?? 0}</p>
          </div>
          <div className="rounded-xl border border-amber-200/80 bg-amber-50/60 p-3.5">
            <p className="text-xs text-amber-800">Yellow Cards</p>
            <p className="mt-1 text-xl font-bold text-amber-900">{totalYellowCards}</p>
          </div>
          <div className="rounded-xl border border-red-200/80 bg-red-50/60 p-3.5">
            <p className="text-xs text-red-700">Red Cards</p>
            <p className="mt-1 text-xl font-bold text-red-800">{totalRedCards}</p>
          </div>
        </div>
      </section>

      {/* Top Scorers & Top Assists */}
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white">
          <div className="border-b border-slate-100 px-5 py-3.5">
            <h4 className="text-base font-bold text-[#213448]">Top Scorers</h4>
          </div>

          {topScorers.length === 0 ? (
            <div className="p-6 text-center text-xs text-[#547792]">
              No goals recorded yet.
            </div>
          ) : (
            <ul className="space-y-2.5 p-4">
              {topScorers.slice(0, 10).map((player, index) => (
                <li key={player.playerId}>
                  <FootballPlayerCard
                    variant="compact"
                    theme={themesById[player.playerId] || 'elite'}
                    player={player}
                    role={player.role || null}
                    teamName={player.teamName || 'Club'}
                    stats={{
                      goals: player.goals,
                      assists: player.assists,
                      yellowCards: player.yellowCards,
                      redCards: player.redCards,
                    }}
                    badge={
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EAE0CF] px-2.5 py-1 text-xs font-bold text-[#213448]">
                        <span className="text-[10px] opacity-75">#{index + 1}</span>
                        <span>
                          {player.goals} {player.goals === 1 ? 'Goal' : 'Goals'}
                        </span>
                      </span>
                    }
                  />
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white">
          <div className="border-b border-slate-100 px-5 py-3.5">
            <h4 className="text-base font-bold text-[#213448]">Top Assists</h4>
          </div>

          {topAssists.length === 0 ? (
            <div className="p-6 text-center text-xs text-[#547792]">
              No assists recorded yet.
            </div>
          ) : (
            <ul className="space-y-2.5 p-4">
              {topAssists.slice(0, 10).map((player, index) => (
                <li key={player.playerId}>
                  <FootballPlayerCard
                    variant="compact"
                    theme={themesById[player.playerId] || 'elite'}
                    player={player}
                    role={player.role || null}
                    teamName={player.teamName || 'Club'}
                    stats={{
                      goals: player.goals,
                      assists: player.assists,
                      yellowCards: player.yellowCards,
                      redCards: player.redCards,
                    }}
                    badge={
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#94B4C1]/55 px-2.5 py-1 text-xs font-bold text-[#213448]">
                        <span className="text-[10px] opacity-75">#{index + 1}</span>
                        <span>
                          {player.assists} {player.assists === 1 ? 'Assist' : 'Assists'}
                        </span>
                      </span>
                    }
                  />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Disciplinary Leaders (Yellow Cards & Red Cards) */}
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
            <h4 className="text-base font-bold text-[#213448]">Yellow Cards</h4>
            <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
              {totalYellowCards} total
            </span>
          </div>
          {yellowCardLeaders.length === 0 ? (
            <div className="p-6 text-center text-xs text-[#547792]">
              No yellow cards recorded yet.
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 px-5 py-2">
              {yellowCardLeaders.map((player) => (
                <li key={player.playerId} className="flex items-center justify-between gap-3 py-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <PlayerAvatar player={player} size="xs" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#213448]">
                        {formatPlayerName(player)}
                      </p>
                      <p className="truncate text-xs text-[#547792]">{player.teamName || '—'}</p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-lg bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-900">
                    {player.yellowCards} YC
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
            <h4 className="text-base font-bold text-[#213448]">Red Cards</h4>
            <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-700">
              {totalRedCards} total
            </span>
          </div>
          {redCardLeaders.length === 0 ? (
            <div className="p-6 text-center text-xs text-[#547792]">
              No red cards recorded yet.
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 px-5 py-2">
              {redCardLeaders.map((player) => (
                <li key={player.playerId} className="flex items-center justify-between gap-3 py-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <PlayerAvatar player={player} size="xs" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#213448]">
                        {formatPlayerName(player)}
                      </p>
                      <p className="truncate text-xs text-[#547792]">{player.teamName || '—'}</p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-lg bg-red-100 px-2.5 py-1 text-xs font-bold text-red-800">
                    {player.redCards} RC
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Team Performance (Derived strictly from persisted Teams & Matches) */}
      {teamPerformance.length > 0 && (
        <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
            <div>
              <h4 className="text-base font-bold text-[#213448]">Team Performance</h4>
              <p className="mt-0.5 text-xs text-[#547792]">
                {completedMatchesCount > 0
                  ? `Calculated from ${completedMatchesCount} finished match${completedMatchesCount === 1 ? '' : 'es'}.`
                  : 'Will update automatically once matches finish.'}
              </p>
            </div>
          </div>

          <div className="divide-y divide-slate-100 px-5 py-2">
            {teamPerformance.slice(0, 12).map((row) => {
              const goalPct = Math.round(((row.goalsFor || 0) / maxTeamGoals) * 100);
              return (
                <div
                  key={row.teamId}
                  className="flex flex-col gap-2.5 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-center gap-3 sm:w-64">
                    <TeamCrest team={row.team} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#213448]">
                        {row.team?.name || 'Club'}
                      </p>
                      <p className="text-xs text-[#547792]">
                        {row.played}P · {row.won}W {row.drawn}D {row.lost}L
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-1 items-center gap-3 sm:max-w-xs">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-[#547792] transition-all"
                        style={{ width: `${goalPct}%` }}
                      />
                    </div>
                    <span className="w-20 shrink-0 text-right text-xs font-medium text-[#547792]">
                      {row.goalsFor} GF / {row.goalsAgainst} GA
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-3 text-xs sm:justify-end">
                    <span className="font-semibold text-[#547792]">
                      GD {row.goalDifference > 0 ? `+${row.goalDifference}` : row.goalDifference}
                    </span>
                    <span className="rounded-lg bg-[#213448] px-2.5 py-1 font-bold text-[#EAE0CF]">
                      {row.points} pts
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Full Player Statistics (Goals, Assists, Yellow Cards, Red Cards) */}
      <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white">
        <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h4 className="text-base font-bold text-[#213448]">
              Player Statistics ({filteredPlayerStats.length})
            </h4>
          </div>

          {playerStats.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search player..."
                aria-label="Search player statistics"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-[#213448] placeholder:text-slate-400 focus:border-[#547792] focus:outline-none sm:w-44"
              />
              {teamOptions.length > 1 && (
                <select
                  value={teamFilter}
                  onChange={(e) => setTeamFilter(e.target.value)}
                  aria-label="Filter player statistics by team"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#213448] focus:border-[#547792] focus:outline-none sm:w-44"
                >
                  <option value="ALL">All Teams</option>
                  {teamOptions.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}
        </div>

        {filteredPlayerStats.length === 0 ? (
          <div className="p-6 text-center text-xs text-[#547792]">
            {playerStats.length === 0
              ? 'No registered tournament players found yet.'
              : 'No player statistics match the active filter.'}
          </div>
        ) : (
          <>
            {/* Mobile Player Statistics Cards (<md) */}
            <div className="divide-y divide-slate-100 p-4 md:hidden">
              {filteredPlayerStats.map((player) => (
                <div key={player.playerId} className="space-y-2.5 py-3 first:pt-0 last:pb-0">
                  <div className="flex items-center gap-2.5">
                    <PlayerAvatar key={player.playerId} player={player} size="xs" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#213448]">
                        {formatPlayerName(player)}
                      </p>
                      <p className="truncate text-xs text-[#547792]">
                        {player.teamName || '—'}
                        {player.intraLogin ? ` · @${player.intraLogin}` : ''}
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5 text-center text-[11px]">
                    <div className="rounded-lg bg-[#F7F9FB] px-1.5 py-1.5">
                      <p className="text-[10px] font-medium text-[#547792]">Goals</p>
                      <p className="font-bold text-[#213448]">{player.goals}</p>
                    </div>
                    <div className="rounded-lg bg-[#F7F9FB] px-1.5 py-1.5">
                      <p className="text-[10px] font-medium text-[#547792]">Assists</p>
                      <p className="font-bold text-[#213448]">{player.assists}</p>
                    </div>
                    <div className="rounded-lg bg-amber-50 px-1.5 py-1.5">
                      <p className="text-[10px] font-medium text-amber-800">YC</p>
                      <p className="font-bold text-amber-900">{player.yellowCards}</p>
                    </div>
                    <div className="rounded-lg bg-red-50 px-1.5 py-1.5">
                      <p className="text-[10px] font-medium text-red-700">RC</p>
                      <p className="font-bold text-red-800">{player.redCards}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Tablet & Desktop Table (md+) */}
            <div className="hidden overflow-x-auto p-4 sm:p-5 md:block">
              <table className="w-full min-w-[540px] border-collapse text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold text-[#547792]">
                    <th className="py-2.5 pr-3">Player</th>
                    <th className="py-2.5 pr-3">Team</th>
                    <th className="px-2 py-2.5 text-center">Goals</th>
                    <th className="px-2 py-2.5 text-center">Assists</th>
                    <th className="px-2 py-2.5 text-center">Yellow Cards</th>
                    <th className="py-2.5 pl-2 text-center">Red Cards</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredPlayerStats.map((player) => (
                    <tr key={player.playerId} className="hover:bg-[#F7F9FB]">
                      <td className="py-2.5 pr-3">
                        <div className="flex items-center gap-2.5">
                          <PlayerAvatar key={player.playerId} player={player} size="xs" />
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-[#213448]">
                              {formatPlayerName(player)}
                            </p>
                            {player.intraLogin && (
                              <p className="truncate font-mono text-[11px] text-[#547792]">
                                @{player.intraLogin}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 text-xs font-medium text-[#547792]">
                        {player.teamName || '—'}
                      </td>
                      <td className="px-2 py-2.5 text-center font-bold text-[#213448]">
                        {player.goals}
                      </td>
                      <td className="px-2 py-2.5 text-center font-semibold text-[#213448]">
                        {player.assists}
                      </td>
                      <td className="px-2 py-2.5 text-center">
                        <span
                          className={`inline-block min-w-[24px] rounded px-1.5 py-0.5 text-xs font-semibold ${
                            player.yellowCards > 0
                              ? 'bg-amber-100 text-amber-900'
                              : 'text-[#547792]'
                          }`}
                        >
                          {player.yellowCards}
                        </span>
                      </td>
                      <td className="py-2.5 pl-2 text-center">
                        <span
                          className={`inline-block min-w-[24px] rounded px-1.5 py-0.5 text-xs font-semibold ${
                            player.redCards > 0 ? 'bg-red-100 text-red-800' : 'text-[#547792]'
                          }`}
                        >
                          {player.redCards}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
