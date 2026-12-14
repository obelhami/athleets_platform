import { useMemo } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { formatMatchKickoff, getFinishedMatchWeightClasses } from '../../utils/matchSchedule';
import { getMatchStageLabel, getOverviewMatchdayData } from '../../utils/matchOrganization';
import { TeamCrest } from './TournamentVisuals';

function getStageContextLabel(match, isLeague) {
  const stageName = getMatchStageLabel(match.stage);
  const parts = [];
  if (!isLeague && match.group?.name) {
    parts.push(match.group.name);
  } else {
    parts.push(stageName);
  }
  if (match.roundNumber) {
    parts.push(`Round ${match.roundNumber}`);
  }
  return parts.join(' · ');
}

function OverviewMatchTile({ match, isLeague, myTeamId, returnTo, isLive = false, isNext = false }) {
  const kickoff = formatMatchKickoff(match.scheduledAt);
  const involvesMyTeam =
    Boolean(myTeamId) && (match.homeTeamId === myTeamId || match.awayTeamId === myTeamId);

  const homeScore = match.homeScore ?? 0;
  const awayScore = match.awayScore ?? 0;
  const isFinished = match.status === 'FINISHED';
  const showScore = isLive || isFinished;
  const { homeNameClass, awayNameClass, homeScoreClass, awayScoreClass } =
    getFinishedMatchWeightClasses(match);

  return (
    <Link
      to={`/dashboard/matches/${match.id}`}
      state={{ returnTo }}
      className={`group block min-w-0 rounded-xl border p-3.5 transition ${
        isLive
          ? 'border-emerald-300 bg-emerald-50/40 ring-1 ring-emerald-200/70 hover:border-emerald-400'
          : involvesMyTeam
            ? 'border-[#213448]/50 bg-white ring-1 ring-[#94B4C1]/40 hover:border-[#213448]'
            : isNext
              ? 'border-[#547792]/60 bg-white hover:border-[#213448]'
              : 'border-slate-200/80 bg-white hover:border-[#94B4C1]'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <span className="min-w-0 truncate font-medium text-[#547792]">
          {getStageContextLabel(match, isLeague)}
        </span>

        {isLive ? (
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
            <span className="h-1.5 w-1.5 rounded-full bg-white motion-safe:animate-pulse" />
            Live
          </span>
        ) : isNext ? (
          <span className="shrink-0 rounded-full border border-[#94B4C1] bg-[#EAE0CF] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#213448]">
            Next Match
          </span>
        ) : (
          <span className="shrink-0 rounded-full border border-[#94B4C1]/60 bg-[#EAE0CF]/40 px-2 py-0.5 text-[10px] font-semibold text-[#213448]">
            Scheduled
          </span>
        )}
      </div>

      <div className="mt-2.5 space-y-2">
        <div className="flex min-w-0 items-center justify-between gap-3">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <TeamCrest team={match.homeTeam} size="sm" />
            <span className={`min-w-0 truncate text-sm text-[#213448] group-hover:underline ${homeNameClass}`}>
              {match.homeTeam?.name || 'Home Team'}
            </span>
          </div>

          {showScore ? (
            <span
              className={`shrink-0 rounded-md px-2 py-0.5 tabular-nums text-xs ${homeScoreClass} ${
                isLive ? 'bg-emerald-700 text-white' : 'bg-[#213448] text-[#EAE0CF]'
              }`}
            >
              {homeScore}
            </span>
          ) : null}
        </div>

        <div className="flex min-w-0 items-center justify-between gap-3">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <TeamCrest team={match.awayTeam} size="sm" />
            <span className={`min-w-0 truncate text-sm text-[#213448] group-hover:underline ${awayNameClass}`}>
              {match.awayTeam?.name || 'Away Team'}
            </span>
          </div>

          {showScore ? (
            <span
              className={`shrink-0 rounded-md px-2 py-0.5 tabular-nums text-xs ${awayScoreClass} ${
                isLive ? 'bg-emerald-700 text-white' : 'bg-[#213448] text-[#EAE0CF]'
              }`}
            >
              {awayScore}
            </span>
          ) : null}
        </div>
      </div>

      <div
        className={`mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-2.5 text-[11px] ${
          isLive ? 'border-emerald-200/70 text-emerald-900' : 'border-slate-100 text-[#547792]'
        }`}
      >
        <span className="min-w-0 truncate font-medium">
          {kickoff ? kickoff.full : isLive ? 'In Progress' : 'Kickoff scheduled'}
        </span>
        <span className="shrink-0 font-semibold text-[#213448] group-hover:translate-x-0.5 transition-transform">
          Match Center &rarr;
        </span>
      </div>
    </Link>
  );
}

/**
 * Compact Matchday overview block:
 * - Shows Live Matches first (subtle emerald treatment)
 * - Shows closest Scheduled Upcoming Matches next
 * - Provides a direct link to the complete Matches page
 */
export function MatchdaySection({
  matches = [],
  loadingMatches = false,
  isLeague = false,
  myTeamId = '',
  onViewAllMatches,
}) {
  const location = useLocation();

  const { liveMatches, upcomingMatches, totalUpcomingCount, nextMatchId } = useMemo(
    () => getOverviewMatchdayData(matches, { maxUpcoming: 4 }),
    [matches]
  );

  const hasAny = liveMatches.length > 0 || upcomingMatches.length > 0;

  return (
    <section
      data-testid="overview-matchday"
      className="min-w-0 rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-bold tracking-tight text-[#213448]">Matchday</h3>
            {liveMatches.length > 0 && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
                <span className="h-1.5 w-1.5 rounded-full bg-white motion-safe:animate-pulse" />
                {liveMatches.length} Live
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-[#547792]">
            {liveMatches.length > 0
              ? 'Live action in progress and closest scheduled kickoffs'
              : 'Live matches and closest upcoming scheduled fixtures'}
          </p>
        </div>

        {typeof onViewAllMatches === 'function' && (
          <button
            type="button"
            onClick={onViewAllMatches}
            className="shrink-0 cursor-pointer text-xs font-semibold text-[#547792] transition hover:text-[#213448]"
          >
            View All Matches &rarr;
          </button>
        )}
      </div>

      {loadingMatches && matches.length === 0 ? (
        <div className="py-6 text-center text-sm text-[#547792]">Loading matchday schedule...</div>
      ) : !hasAny ? (
        <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-[#F7F9FB]/70 px-4 py-6 text-center">
          <p className="text-sm font-semibold text-[#213448]">
            No live or upcoming matches scheduled right now.
          </p>
          <p className="mt-1 text-xs text-[#547792]">
            Check the complete Matches schedule for unscheduled rounds and past results.
          </p>
          {typeof onViewAllMatches === 'function' && (
            <button
              type="button"
              onClick={onViewAllMatches}
              className="mt-3 inline-flex min-h-[34px] cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#213448] transition hover:border-[#94B4C1]"
            >
              Open Full Schedule &rarr;
            </button>
          )}
        </div>
      ) : (
        <div className="mt-4 min-w-0 space-y-5">
          {/* 1. LIVE MATCHES FIRST */}
          {liveMatches.length > 0 && (
            <div className="min-w-0 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-emerald-600 motion-safe:animate-pulse" />
                  <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-900">
                    Live Now
                  </h4>
                </div>
                <span className="text-xs font-semibold text-emerald-700">
                  {liveMatches.length} in play
                </span>
              </div>

              <div className="grid min-w-0 gap-3 md:grid-cols-2">
                {liveMatches.map((match) => (
                  <OverviewMatchTile
                    key={match.id}
                    match={match}
                    isLeague={isLeague}
                    myTeamId={myTeamId}
                    returnTo={location.pathname}
                    isLive
                  />
                ))}
              </div>
            </div>
          )}

          {/* 2. CLOSEST UPCOMING MATCHES NEXT */}
          {upcomingMatches.length > 0 && (
            <div className="min-w-0 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#213448]">
                  Upcoming Matches
                </h4>
                {totalUpcomingCount > upcomingMatches.length && typeof onViewAllMatches === 'function' && (
                  <button
                    type="button"
                    onClick={onViewAllMatches}
                    className="cursor-pointer text-xs font-semibold text-[#547792] hover:text-[#213448]"
                  >
                    +{totalUpcomingCount - upcomingMatches.length} more &rarr;
                  </button>
                )}
              </div>

              <div className="grid min-w-0 gap-3 md:grid-cols-2">
                {upcomingMatches.map((match) => (
                  <OverviewMatchTile
                    key={match.id}
                    match={match}
                    isLeague={isLeague}
                    myTeamId={myTeamId}
                    returnTo={location.pathname}
                    isNext={match.id === nextMatchId}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
