import { useCallback, useEffect, useState } from 'react';
import { getTournamentStatistics } from '../../services/auth';
import { buildTournamentPlayerCardMeta } from '../../utils/playerCardClassification';
import { PlayerAvatar } from './TournamentVisuals';
import { FootballPlayerCard } from './FootballPlayerCard';

function formatPlayerName(player) {
  if (!player) return 'Player';
  const full = `${player.firstName || ''} ${player.lastName || ''}`.trim();
  return full || (player.intraLogin ? `@${player.intraLogin}` : 'Player');
}

/**
 * Displays real persisted tournament & player statistics fetched from
 * GET /api/tournaments/:tournamentId/statistics.
 * Zero mock data: only persisted Match and MatchEvent records are shown.
 */
export function TournamentStatisticsPanel({ tournamentId, theme }) {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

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

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2.5 rounded-2xl border border-slate-200 bg-white p-8 text-sm font-semibold text-[#547792] shadow-2xs">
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
          className="text-xs font-bold underline hover:text-red-900"
        >
          Retry
        </button>
      </div>
    );
  }

  const { overview, topScorers = [], topAssists = [], playerStats = [] } = stats;
  const { themesById } = buildTournamentPlayerCardMeta(playerStats);

  return (
    <div className="space-y-6">
      {/* Match & Goal Summary (Persisted Match & MatchEvent Counts) */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
        <div
          className={`flex flex-wrap items-center justify-between gap-2 px-5 py-4 text-white ${
            theme?.groupHeaderBg || 'bg-[#213448]'
          }`}
        >
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#94B4C1]">
              Live &amp; Completed Match Telemetry
            </p>
            <h3 className="mt-0.5 text-base font-extrabold tracking-tight sm:text-lg">
              Match &amp; Goal Summary
            </h3>
          </div>
          <button
            type="button"
            onClick={loadStats}
            className="rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/20"
          >
            Refresh Stats
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-3 sm:p-5 xl:grid-cols-5">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#547792]">
              Total Matches
            </p>
            <p className="mt-1.5 text-2xl font-extrabold text-[#213448]">
              {overview?.totalMatches ?? 0}
            </p>
          </div>
          <div className="rounded-xl border border-[#94B4C1]/60 bg-[#EAE0CF]/30 p-4">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#547792]">
              Scheduled
            </p>
            <p className="mt-1.5 text-2xl font-extrabold text-[#213448]">
              {overview?.scheduledMatches ?? 0}
            </p>
          </div>
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
            <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">
              Live Matches
            </p>
            <p className="mt-1.5 text-2xl font-extrabold text-emerald-900">
              {overview?.liveMatches ?? 0}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#213448]">
              Finished
            </p>
            <p className="mt-1.5 text-2xl font-extrabold text-[#213448]">
              {overview?.finishedMatches ?? 0}
            </p>
          </div>
          <div className="col-span-2 rounded-xl border border-[#213448]/20 bg-[#213448] p-4 text-white sm:col-span-1">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#94B4C1]">
              Total Goals
            </p>
            <p className="mt-1.5 text-2xl font-extrabold text-[#EAE0CF]">
              {overview?.totalGoals ?? 0}
            </p>
          </div>
        </div>
      </section>

      {/* Top Scorers & Top Assists */}
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
          <div className="border-b border-slate-100 bg-slate-50 px-5 py-3.5">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#547792]">
              Golden Boot Race
            </p>
            <h4 className="mt-0.5 text-base font-extrabold text-[#213448]">Top Scorers</h4>
          </div>

          {topScorers.length === 0 ? (
            <div className="p-6 text-center text-xs text-[#547792]">
              No goals recorded yet. Scorers from open play and penalties will appear here.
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
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EAE0CF] px-2.5 py-1 text-xs font-black text-[#213448]">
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

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
          <div className="border-b border-slate-100 bg-slate-50 px-5 py-3.5">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#547792]">
              Playmaker Leaderboard
            </p>
            <h4 className="mt-0.5 text-base font-extrabold text-[#213448]">Top Assists</h4>
          </div>

          {topAssists.length === 0 ? (
            <div className="p-6 text-center text-xs text-[#547792]">
              No assists recorded yet. Confirmed assists from live and finished matches will appear
              here.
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
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#94B4C1] px-2.5 py-1 text-xs font-black text-[#213448]">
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

      {/* Full Player Statistics (Goals, Assists, Yellow Cards, Red Cards) */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
        <div className="border-b border-slate-100 px-5 py-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#547792]">
            Tournament Player Discipline &amp; Output
          </p>
          <h4 className="mt-0.5 text-base font-extrabold text-[#213448]">
            Player Statistics ({playerStats.length})
          </h4>
        </div>

        {playerStats.length === 0 ? (
          <div className="p-6 text-center text-xs text-[#547792]">
            No registered tournament players found yet.
          </div>
        ) : (
          <>
            {/* Mobile Player Statistics Cards (<md) */}
            <div className="divide-y divide-slate-100 p-4 md:hidden">
              {playerStats.map((player) => (
                <div key={player.playerId} className="space-y-2.5 py-3 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <PlayerAvatar key={player.playerId} player={player} size="xs" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-[#213448]">
                          {formatPlayerName(player)}
                        </p>
                        <p className="truncate text-[11px] text-[#547792]">
                          {player.teamName || '—'}
                          {player.intraLogin ? ` · @${player.intraLogin}` : ''}
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5 text-center text-[11px]">
                    <div className="rounded-lg bg-slate-50 px-1.5 py-1.5">
                      <p className="text-[9px] font-bold uppercase text-[#547792]">Goals</p>
                      <p className="font-extrabold text-[#213448]">{player.goals}</p>
                    </div>
                    <div className="rounded-lg bg-slate-50 px-1.5 py-1.5">
                      <p className="text-[9px] font-bold uppercase text-[#547792]">Assists</p>
                      <p className="font-extrabold text-[#213448]">{player.assists}</p>
                    </div>
                    <div className="rounded-lg bg-yellow-50 px-1.5 py-1.5">
                      <p className="text-[9px] font-bold uppercase text-yellow-900">YC</p>
                      <p className="font-extrabold text-yellow-900">{player.yellowCards}</p>
                    </div>
                    <div className="rounded-lg bg-red-50 px-1.5 py-1.5">
                      <p className="text-[9px] font-bold uppercase text-red-900">RC</p>
                      <p className="font-extrabold text-red-900">{player.redCards}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Tablet & Desktop Table (md+) */}
            <div className="hidden overflow-x-auto p-4 sm:p-5 md:block">
              <table className="w-full min-w-[540px] border-collapse text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-[#547792]">
                    <th className="py-2.5 pr-3">Player</th>
                    <th className="py-2.5 pr-3">Club</th>
                    <th className="px-2 py-2.5 text-center">Goals</th>
                    <th className="px-2 py-2.5 text-center">Assists</th>
                    <th className="px-2 py-2.5 text-center">Yellow Cards</th>
                    <th className="py-2.5 pl-2 text-center">Red Cards</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {playerStats.map((player) => (
                    <tr key={player.playerId} className="hover:bg-slate-50/80">
                      <td className="py-2.5 pr-3">
                        <div className="flex items-center gap-2.5">
                          <PlayerAvatar key={player.playerId} player={player} size="xs" />
                          <div className="min-w-0">
                            <p className="truncate font-bold text-[#213448]">
                              {formatPlayerName(player)}
                            </p>
                            {player.intraLogin && (
                              <p className="truncate font-mono text-[10px] text-[#547792]">
                                @{player.intraLogin}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 text-xs font-semibold text-[#547792]">
                        {player.teamName || '—'}
                      </td>
                      <td className="px-2 py-2.5 text-center font-extrabold text-[#213448]">
                        {player.goals}
                      </td>
                      <td className="px-2 py-2.5 text-center font-semibold text-[#213448]">
                        {player.assists}
                      </td>
                      <td className="px-2 py-2.5 text-center">
                        <span
                          className={`inline-block min-w-[24px] rounded px-1.5 py-0.5 text-xs font-bold ${
                            player.yellowCards > 0
                              ? 'bg-yellow-100 text-yellow-900'
                              : 'text-[#547792]'
                          }`}
                        >
                          {player.yellowCards}
                        </span>
                      </td>
                      <td className="py-2.5 pl-2 text-center">
                        <span
                          className={`inline-block min-w-[24px] rounded px-1.5 py-0.5 text-xs font-bold ${
                            player.redCards > 0 ? 'bg-red-100 text-red-900' : 'text-[#547792]'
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
