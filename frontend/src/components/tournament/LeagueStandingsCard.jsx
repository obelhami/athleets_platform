import { useMemo } from 'react';
import { computeStandings, isCompletedScoredMatch } from '../../utils/leagueStandings';
import { TeamCrest } from './TournamentVisuals';

/**
 * Reusable Standings Table Card (used by both Single League and individual Groups).
 * - Includes every real team in the division/group automatically.
 * - Shows legitimate initial 0s before completed match results exist.
 * - Recalculates automatically strictly from real FINISHED match results.
 * - Never fabricates match results or statistics.
 */
export function LeagueStandingsCard({
  tournament,
  theme,
  teams = [],
  matches = [],
  myTeamId = '',
  loading = false,
  error = '',
  onRetry,
  matchesError = '',
  onRetryMatches,
  onSelectTeam,
  eyebrow = 'Single League Leaderboard',
  title,
  emptyTitle = 'No teams added yet.',
  emptyDescription = 'This single league is active with 0 teams. Newly registered teams will appear automatically in this leaderboard with initial values of 0 played and 0 points.',
  initialNotice = 'No completed match results have been recorded yet. All teams start at 0 played and 0 points; standings will recalculate automatically once official completed match results are available.',
  loadingMessage = 'Loading league standings...',
  includeMatchTeamsAsFallback = true,
  footerNote = '',
  highlightTopThree = false,
}) {
  const standings = useMemo(
    () => computeStandings(teams, matches, { includeMatchTeamsAsFallback }),
    [teams, matches, includeMatchTeamsAsFallback]
  );
  const finishedCount = useMemo(
    () => (matches || []).filter(isCompletedScoredMatch).length,
    [matches]
  );
  const headingText =
    title ||
    `${tournament.name} Standings (${standings.length} ${standings.length === 1 ? 'Team' : 'Teams'})`;

  return (
    <section className="min-w-0 overflow-hidden rounded-2xl border border-slate-200/80 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-white px-4 py-3.5 sm:px-5">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[#547792]">{eyebrow}</p>
          <h3 className="mt-0.5 break-words text-sm font-bold tracking-tight text-[#213448] sm:text-base">
            {headingText}
          </h3>
        </div>
        <span className="shrink-0 rounded-full border border-slate-200 bg-[#F7F9FB] px-2.5 py-0.5 text-[11px] font-semibold text-[#547792]">
          {matchesError
            ? 'Match Results Unavailable'
            : finishedCount > 0
              ? `${finishedCount} Completed Match${finishedCount === 1 ? '' : 'es'}`
              : '0 Matches Played'}
        </span>
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2.5 p-6 text-xs font-semibold text-[#547792]">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#94B4C1] border-t-[#213448]" />
          {loadingMessage}
        </div>
      ) : error ? (
        <div className="p-5">
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700"
          >
            <span>{error}</span>
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="font-bold underline hover:text-red-900"
              >
                Retry
              </button>
            )}
          </div>
        </div>
      ) : standings.length === 0 ? (
        <div className="p-6 text-center">
          <p className="text-sm font-bold text-[#213448]">{emptyTitle}</p>
          <p className="mx-auto mt-1.5 max-w-xl text-xs leading-relaxed text-[#547792]">
            {emptyDescription}
          </p>
        </div>
      ) : (
        <div className="p-4 sm:p-5">
          {matchesError ? (
            <div
              role="alert"
              className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs leading-relaxed text-amber-900"
            >
              <span>
                <span className="font-bold">Match Results Unavailable:</span> {matchesError}{' '}
                Standings cannot yet be calculated from completed match data.
              </span>
              {onRetryMatches && (
                <button
                  type="button"
                  onClick={onRetryMatches}
                  className="shrink-0 font-bold underline hover:text-amber-950"
                >
                  Retry
                </button>
              )}
            </div>
          ) : (
            finishedCount === 0 && (
              <div className="mb-4 rounded-xl border border-[#94B4C1]/50 bg-[#EAE0CF]/30 px-3.5 py-2.5 text-xs leading-relaxed text-[#213448]">
                <span className="font-bold">Initial Standings:</span> {initialNotice}
              </div>
            )
          )}

          {/* Mobile (<sm): intentionally designed readable standings rows (zero horizontal scroll) */}
          <div data-testid="mobile-standings-list" className="divide-y divide-slate-100 sm:hidden">
            {standings.map((row, index) => {
              const rank = index + 1;
              const isMine = myTeamId && row.teamId === myTeamId;
              const showMedal = highlightTopThree && finishedCount > 0 && rank <= 3;
              const isFinalChampion = showMedal && rank === 1 && tournament?.status === 'COMPLETED';
              const rankBadgeClass =
                showMedal && rank === 1
                  ? 'bg-[#d4af6a] text-white'
                  : showMedal && rank === 2
                    ? 'bg-slate-400 text-white'
                    : showMedal && rank === 3
                      ? 'bg-[#c48f65] text-white'
                      : 'bg-slate-100 text-[#213448]';

              return (
                <div
                  key={`mobile-${row.teamId}`}
                  data-rank={rank}
                  className={`space-y-2 py-3 first:pt-1 last:pb-1 ${
                    isMine ? '-mx-2 rounded-xl bg-[#EAE0CF]/35 px-2' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2.5">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold ${rankBadgeClass}`}
                      >
                        {rank}
                      </span>
                      <TeamCrest team={row.team} size="sm" />
                      <div className="min-w-0">
                        {onSelectTeam ? (
                          <button
                            type="button"
                            onClick={() => onSelectTeam(row.teamId)}
                            className="block max-w-full truncate text-left text-sm font-bold text-[#213448]"
                          >
                            {row.team?.name || 'Club'}
                          </button>
                        ) : (
                          <p className="truncate text-sm font-bold text-[#213448]">
                            {row.team?.name || 'Club'}
                          </p>
                        )}
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px]">
                          {showMedal && rank === 1 && (
                            <span className="rounded bg-[#EAE0CF] px-1.5 py-0.5 font-bold uppercase text-[#213448]">
                              {isFinalChampion ? 'Champion' : 'Leader'}
                            </span>
                          )}
                          {isMine && (
                            <span className="rounded bg-[#213448] px-1.5 py-0.5 font-bold uppercase text-[#EAE0CF]">
                              My Club
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0 rounded-xl bg-[#213448] px-2.5 py-1 text-center text-[#EAE0CF]">
                      <span className="block text-[9px] font-semibold uppercase leading-none text-[#94B4C1]">
                        Pts
                      </span>
                      <span className="text-sm font-extrabold tabular-nums">{row.points}</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-4 gap-1.5 pl-8 text-center text-[11px]">
                    <div className="rounded-lg bg-[#F7F9FB] px-1.5 py-1.5">
                      <span className="block text-[9px] font-semibold uppercase text-[#547792]">P</span>
                      <span className="whitespace-nowrap font-bold tabular-nums text-[#213448]">{row.played}</span>
                    </div>
                    <div className="rounded-lg bg-[#F7F9FB] px-1.5 py-1.5">
                      <span className="block text-[9px] font-semibold uppercase text-[#547792]">W-D-L</span>
                      <span className="whitespace-nowrap font-bold tabular-nums text-[#213448]">
                        {row.won}-{row.drawn}-{row.lost}
                      </span>
                    </div>
                    <div className="rounded-lg bg-[#F7F9FB] px-1.5 py-1.5">
                      <span className="block text-[9px] font-semibold uppercase text-[#547792]">Goals</span>
                      <span className="whitespace-nowrap font-bold tabular-nums text-[#213448]">
                        {row.goalsFor}:{row.goalsAgainst}
                      </span>
                    </div>
                    <div className="rounded-lg bg-[#F7F9FB] px-1.5 py-1.5">
                      <span className="block text-[9px] font-semibold uppercase text-[#547792]">GD</span>
                      <span className="whitespace-nowrap font-bold tabular-nums text-[#213448]">
                        {row.goalDifference > 0 ? `+${row.goalDifference}` : row.goalDifference}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Tablet & Desktop (sm+): clean full standings table */}
          <div
            role="region"
            tabIndex={0}
            aria-label={`${headingText} table`}
            className="hidden overflow-x-auto rounded-lg focus:outline-none focus:ring-2 focus:ring-[#94B4C1] sm:block"
          >
            <table className="w-full min-w-[480px] border-collapse text-left text-xs sm:text-sm lg:min-w-[640px]">
              <thead>
                <tr className="border-b border-slate-200 text-[10px] font-bold uppercase tracking-wider text-[#547792] sm:text-[11px]">
                  <th title="Position" className="sticky left-0 z-10 w-8 bg-white py-2.5 pr-1.5 text-center sm:w-10 sm:pr-2">
                    <span className="lg:hidden">#</span>
                    <span className="hidden lg:inline">Pos</span>
                  </th>
                  <th className="sticky left-8 z-10 min-w-[130px] bg-white py-2.5 pr-2 sm:left-10 sm:min-w-[160px] sm:pr-3">
                    Team
                  </th>
                  <th title="Played" className="px-1.5 py-2.5 text-center sm:px-2">
                    <span className="lg:hidden">P</span>
                    <span className="hidden lg:inline">Played</span>
                  </th>
                  <th title="Wins" className="px-1.5 py-2.5 text-center sm:px-2">
                    <span className="lg:hidden">W</span>
                    <span className="hidden lg:inline">Wins</span>
                  </th>
                  <th title="Draws" className="px-1.5 py-2.5 text-center sm:px-2">
                    <span className="lg:hidden">D</span>
                    <span className="hidden lg:inline">Draws</span>
                  </th>
                  <th title="Losses" className="px-1.5 py-2.5 text-center sm:px-2">
                    <span className="lg:hidden">L</span>
                    <span className="hidden lg:inline">Losses</span>
                  </th>
                  <th title="Goals For" className="px-1.5 py-2.5 text-center sm:px-2">
                    <span className="lg:hidden">GF</span>
                    <span className="hidden lg:inline">GF</span>
                  </th>
                  <th title="Goals Against" className="px-1.5 py-2.5 text-center sm:px-2">
                    <span className="lg:hidden">GA</span>
                    <span className="hidden lg:inline">GA</span>
                  </th>
                  <th title="Goal Difference" className="px-1.5 py-2.5 text-center sm:px-2">
                    <span className="lg:hidden">GD</span>
                    <span className="hidden lg:inline">GD</span>
                  </th>
                  <th title="Points" className="py-2.5 pl-1.5 text-center font-extrabold text-[#213448] sm:pl-2">
                    <span className="lg:hidden">Pts</span>
                    <span className="hidden lg:inline">Points</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {standings.map((row, index) => {
                  const rank = index + 1;
                  const isMine = myTeamId && row.teamId === myTeamId;
                  const showMedal = highlightTopThree && finishedCount > 0 && rank <= 3;
                  const isFinalChampion = showMedal && rank === 1 && tournament?.status === 'COMPLETED';

                  const rowBgClass = isMine
                    ? 'bg-[#EAE0CF]/35 font-semibold'
                    : showMedal && rank === 1
                      ? 'bg-[#fef9ec]/75 hover:bg-[#fef3d6]/70'
                      : showMedal && rank === 2
                        ? 'bg-slate-50/90 hover:bg-slate-100/80'
                        : showMedal && rank === 3
                          ? 'bg-[#fdf6ef]/75 hover:bg-[#faebd9]/70'
                          : 'hover:bg-slate-50/80';

                  const stickyCellBg = isMine
                    ? 'bg-[#f6f1e8]'
                    : showMedal && rank === 1
                      ? 'bg-[#fef9ec]'
                      : showMedal && rank === 2
                        ? 'bg-slate-50'
                        : showMedal && rank === 3
                          ? 'bg-[#fdf6ef]'
                          : 'bg-white';

                  const rankBadgeClass =
                    showMedal && rank === 1
                      ? 'bg-gradient-to-br from-[#d4af6a] to-[#b68d40] text-white shadow-2xs'
                      : showMedal && rank === 2
                        ? 'bg-slate-300 text-slate-800'
                        : showMedal && rank === 3
                          ? 'bg-[#d4a373] text-white'
                          : '';

                  return (
                    <tr
                      key={row.teamId}
                      data-rank={rank}
                      className={rowBgClass}
                    >
                      <td className={`sticky left-0 z-10 py-2.5 pr-1.5 text-center font-extrabold text-[#213448] sm:pr-2 ${stickyCellBg}`}>
                        {showMedal ? (
                          <span
                            className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-black ${rankBadgeClass}`}
                          >
                            {rank}
                          </span>
                        ) : (
                          rank
                        )}
                      </td>
                      <td className={`sticky left-8 z-10 max-w-[160px] py-2.5 pr-2 sm:left-10 sm:max-w-[220px] sm:pr-3 ${stickyCellBg}`}>
                        <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
                          <TeamCrest team={row.team} size="sm" />
                          {onSelectTeam ? (
                            <button
                              type="button"
                              onClick={() => onSelectTeam(row.teamId)}
                              className="truncate text-left font-bold text-[#213448] hover:text-[#547792]"
                            >
                              {row.team?.name || 'Club'}
                            </button>
                          ) : (
                            <span className="truncate font-bold text-[#213448]">
                              {row.team?.name || 'Club'}
                            </span>
                          )}
                          {showMedal && rank === 1 && (
                            <span
                              className={`hidden shrink-0 rounded-full px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wider sm:inline-block ${
                                isFinalChampion
                                  ? 'border border-[#d4af6a]/70 bg-[#213448] text-[#f6dfa8]'
                                  : 'border border-[#d4af6a]/60 bg-[#fef3d6] text-[#8a651d]'
                              }`}
                            >
                              {isFinalChampion ? 'Champion' : 'Leader'}
                            </span>
                          )}
                          {isMine && (
                            <span className="hidden shrink-0 rounded bg-[#213448] px-1.5 py-0.5 text-[9px] font-bold uppercase text-[#EAE0CF] sm:inline-block">
                              My Club
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-1.5 py-2.5 text-center text-[#547792] sm:px-2">{row.played}</td>
                      <td className="px-1.5 py-2.5 text-center text-[#213448] sm:px-2">{row.won}</td>
                      <td className="px-1.5 py-2.5 text-center text-[#547792] sm:px-2">{row.drawn}</td>
                      <td className="px-1.5 py-2.5 text-center text-[#547792] sm:px-2">{row.lost}</td>
                      <td className="px-1.5 py-2.5 text-center text-[#547792] sm:px-2">{row.goalsFor}</td>
                      <td className="px-1.5 py-2.5 text-center text-[#547792] sm:px-2">{row.goalsAgainst}</td>
                      <td className="px-1.5 py-2.5 text-center font-semibold text-[#213448] sm:px-2">
                        {row.goalDifference > 0 ? `+${row.goalDifference}` : row.goalDifference}
                      </td>
                      <td className="py-2.5 pl-2 text-center font-extrabold text-[#213448]">
                        {row.points}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {footerNote && (
            <p className="mt-3 text-[11px] text-[#547792]">{footerNote}</p>
          )}
        </div>
      )}
    </section>
  );
}
