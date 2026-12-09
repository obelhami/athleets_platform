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
    <section className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
      <div
        className={`flex flex-wrap items-center justify-between gap-2 px-4 py-3.5 text-white sm:px-5 ${theme.groupHeaderBg}`}
      >
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#94B4C1]">
            {eyebrow}
          </p>
          <h3 className="mt-0.5 truncate text-base font-extrabold tracking-tight">
            {headingText}
          </h3>
        </div>
        <span className="shrink-0 rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-[11px] font-bold text-[#EAE0CF]">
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

          <p className="mb-2 text-[11px] font-medium text-[#547792] sm:hidden">
            Swipe horizontally to view full match statistics &rarr;
          </p>

          <div
            role="region"
            tabIndex={0}
            aria-label={`${headingText} table`}
            className="overflow-x-auto rounded-lg focus:outline-none focus:ring-2 focus:ring-[#94B4C1]"
          >
            <table className="w-full min-w-[680px] border-collapse text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-[#547792]">
                  <th className="py-2.5 pr-2 text-center">Position</th>
                  <th className="py-2.5 pr-3">Team</th>
                  <th className="px-1.5 py-2.5 text-center sm:px-2">Played</th>
                  <th className="px-1.5 py-2.5 text-center sm:px-2">Wins</th>
                  <th className="px-1.5 py-2.5 text-center sm:px-2">Draws</th>
                  <th className="px-1.5 py-2.5 text-center sm:px-2">Losses</th>
                  <th className="px-1.5 py-2.5 text-center sm:px-2">Goals For</th>
                  <th className="px-1.5 py-2.5 text-center sm:px-2">Goals Against</th>
                  <th className="px-1.5 py-2.5 text-center sm:px-2">Goal Difference</th>
                  <th className="py-2.5 pl-2 text-center font-extrabold text-[#213448]">Points</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {standings.map((row, index) => {
                  const isMine = myTeamId && row.teamId === myTeamId;
                  return (
                    <tr
                      key={row.teamId}
                      className={isMine ? 'bg-[#EAE0CF]/35 font-semibold' : 'hover:bg-slate-50/80'}
                    >
                      <td className="py-2.5 pr-2 text-center font-extrabold text-[#213448]">
                        {index + 1}
                      </td>
                      <td className="py-2.5 pr-3">
                        <div className="flex items-center gap-2.5">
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
                          {isMine && (
                            <span className="shrink-0 rounded bg-[#213448] px-1.5 py-0.5 text-[9px] font-bold uppercase text-[#EAE0CF]">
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
