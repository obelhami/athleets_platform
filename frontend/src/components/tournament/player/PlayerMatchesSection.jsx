import { useMemo } from 'react';
import { formatCompetitionDate } from '../../../utils/tournamentTheme';
import { getMatchDisplayStatus } from '../../../utils/matchSchedule';
import { OrganizedMatchesList } from '../OrganizedMatchesList';

/**
 * Strictly read-only PLAYER Match Center.
 * Displays Live, Upcoming (scheduled chronologically / unscheduled by round), and Finished matches
 * with full filter support. Never renders fixture generation or schedule editing controls.
 */
export function PlayerMatchesSection({
  tournament,
  theme,
  teams = [],
  groups = [],
  matches = [],
  loading = false,
  error = '',
  onRetry,
  myTeamId = '',
}) {
  const isLeague = tournament.format === 'LIGA';

  const counts = useMemo(() => {
    let scheduled = 0;
    let unscheduled = 0;
    let live = 0;
    let finished = 0;
    for (const m of matches || []) {
      const s = getMatchDisplayStatus(m);
      if (s === 'SCHEDULED') scheduled += 1;
      else if (s === 'UNSCHEDULED') unscheduled += 1;
      else if (s === 'LIVE') live += 1;
      else if (s === 'FINISHED') finished += 1;
    }
    return {
      total: (matches || []).length,
      scheduled,
      unscheduled,
      live,
      finished,
    };
  }, [matches]);

  return (
    <div className="min-w-0 space-y-6">
      {/* Match Center Header */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#547792]">
            Official Match Center · {isLeague ? 'Single League' : 'Group Stage'}
          </p>
          <h3 className="mt-0.5 text-lg font-extrabold tracking-tight text-[#213448]">
            Fixtures &amp; Schedule ({counts.total})
          </h3>
        </div>

        <div className="grid grid-cols-3 gap-1.5 sm:shrink-0 sm:gap-2">
          <div className="min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-2 py-2 text-center sm:px-3">
            <p className="truncate text-[9px] font-bold uppercase tracking-wider text-[#547792] sm:text-[10px]">
              Total
            </p>
            <p className="text-sm font-extrabold text-[#213448] sm:text-base">{counts.total}</p>
          </div>
          <div className="min-w-0 rounded-xl border border-[#94B4C1]/60 bg-[#EAE0CF]/40 px-2 py-2 text-center sm:px-3">
            <p className="truncate text-[9px] font-bold uppercase tracking-wider text-[#213448] sm:text-[10px]">
              Scheduled
            </p>
            <p className="text-sm font-extrabold text-[#213448] sm:text-base">{counts.scheduled}</p>
          </div>
          <div className="min-w-0 rounded-xl border border-amber-200 bg-amber-50 px-2 py-2 text-center sm:px-3">
            <p className="truncate text-[9px] font-bold uppercase tracking-wider text-amber-800 sm:text-[10px]">
              Pending
            </p>
            <p className="text-sm font-extrabold text-amber-900 sm:text-base">{counts.unscheduled}</p>
          </div>
        </div>
      </div>

      {/* Loading / Error / Empty / Match Lists */}
      {loading ? (
        <div className="flex items-center justify-center gap-2.5 rounded-2xl border border-slate-200 bg-white p-8 text-sm font-semibold text-[#547792]">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#94B4C1] border-t-[#213448]" />
          Loading tournament fixtures...
        </div>
      ) : error ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700"
        >
          <span>{error}</span>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="text-xs font-bold underline hover:text-red-900"
            >
              Retry
            </button>
          )}
        </div>
      ) : counts.total === 0 ? (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
          <div className={`px-5 py-4 text-white ${theme.groupHeaderBg}`}>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#94B4C1]">
              Fixture Schedule
            </p>
            <h4 className="mt-0.5 text-base font-extrabold">No Fixtures Published Yet</h4>
          </div>
          <div className="p-6 text-center">
            <p className="text-sm font-bold text-[#213448]">
              Matchday fixtures have not been generated for this competition yet.
            </p>
            <p className="mx-auto mt-1.5 max-w-xl text-xs leading-relaxed text-[#547792]">
              Kickoff opens on {formatCompetitionDate(tournament.startDate)}. Official matches and
              their scheduled dates will appear here once published by your campus organizer.
            </p>
          </div>
        </div>
      ) : (
        <OrganizedMatchesList
          tournament={tournament}
          theme={theme}
          teams={teams}
          groups={groups}
          matches={matches}
          myTeamId={myTeamId}
          canSchedule={false}
        />
      )}
    </div>
  );
}
