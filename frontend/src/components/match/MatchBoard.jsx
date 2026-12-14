import { Link } from 'react-router-dom';
import { formatMatchKickoff, getFinishedMatchWeightClasses } from '../../utils/matchSchedule';
import { buildTournamentUrl } from '../../utils/tournamentRoutes';
import { TeamCrest } from '../tournament/TournamentVisuals';

const STATUS_META = {
  SCHEDULED: {
    label: 'UPCOMING',
    badgeClasses: 'border-[#EAE0CF]/35 bg-[#EAE0CF]/15 text-[#EAE0CF]',
    subLabel: 'Scheduled Kickoff',
  },
  LIVE: {
    label: 'LIVE',
    badgeClasses: 'border-emerald-300/80 bg-emerald-500/20 text-emerald-200',
    subLabel: 'Match In Progress',
  },
  FINISHED: {
    label: 'FINISHED',
    badgeClasses: 'border-[#94B4C1]/40 bg-white/10 text-[#EAE0CF]',
    subLabel: 'Full Time',
  },
  CANCELLED: {
    label: 'CANCELLED',
    badgeClasses: 'border-red-300/50 bg-red-500/20 text-red-100',
    subLabel: 'Cancelled',
  },
};

/**
 * Athleets x 1337 Match Board:
 * - Equal home/away visual framing with centered score focal point
 * - Restrained geometric corner framing & monospace micro-identifiers inspired by 1337
 * - Goal scorers & assisters live exclusively in the unified MatchTimeline below
 */
export function MatchBoard({
  match,
  allTournaments = [],
  backToMatchesUrl = '/tournaments',
  onRefresh,
}) {
  const statusMeta = STATUS_META[match.status] || STATUS_META.SCHEDULED;
  const kickoff = formatMatchKickoff(match.scheduledAt);
  const isLive = match.status === 'LIVE';
  const isFinished = match.status === 'FINISHED';
  const showScore = isLive || isFinished;

  const {
    homeWon,
    awayWon,
    homeNameClass,
    awayNameClass,
    homeScoreClass,
    awayScoreClass,
  } = getFinishedMatchWeightClasses(match, {
    defaultNameClass: 'font-bold',
    defaultScoreClass: 'font-extrabold',
  });

  const winnerName =
    isFinished && homeWon
      ? match.homeTeam?.name
      : isFinished && awayWon
        ? match.awayTeam?.name
        : null;

  const stageLabel = (match.stage || 'MATCH').replace(/_/g, ' ');
  const isKnockout = ['ROUND_OF_16', 'QUARTER_FINAL', 'SEMI_FINAL', 'PLAYOFF', 'FINAL'].includes(
    match.stage
  );

  return (
    <section
      data-testid="match-board"
      className="relative overflow-hidden rounded-2xl border border-[#547792]/35 bg-[#213448] text-white shadow-sm"
    >
      {/* Subtle restrained 1337-inspired technical top hairline bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#192838]/70 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <Link
            to={backToMatchesUrl}
            data-testid="back-to-matches-link"
            className="inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1 text-xs font-semibold text-[#EAE0CF] transition hover:border-[#94B4C1]/60 hover:bg-white/15 hover:text-white"
          >
            <svg
              className="h-3.5 w-3.5 shrink-0"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              aria-hidden="true"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
            </svg>
            <span>Back to Matches</span>
          </Link>

          {match.tournament && (
            <Link
              to={buildTournamentUrl(match.tournament, '', allTournaments)}
              className="inline-flex min-h-[34px] max-w-full items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1 text-xs font-medium text-[#94B4C1] transition hover:border-[#94B4C1]/40 hover:text-white"
            >
              <span className="truncate">{match.tournament.name}</span>
            </Link>
          )}
        </div>

        <div className="flex items-center gap-2">
          <span className="hidden font-mono text-[10px] tracking-[0.2em] text-[#94B4C1]/70 sm:inline">
            1337//ATHLEETS
          </span>

          <span
            data-testid="match-board-status"
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold uppercase tracking-wider ${statusMeta.badgeClasses}`}
          >
            {isLive && (
              <span className="h-2 w-2 rounded-full bg-emerald-400 motion-safe:animate-pulse" />
            )}
            {statusMeta.label}
          </span>

          {typeof onRefresh === 'function' && (
            <button
              type="button"
              onClick={onRefresh}
              className="inline-flex min-h-[34px] cursor-pointer items-center rounded-lg border border-white/15 bg-white/5 px-3 py-1 text-xs font-semibold text-[#EAE0CF] transition hover:bg-white/15 hover:text-white"
            >
              Refresh
            </button>
          )}
        </div>
      </div>

      {/* Main Board Body */}
      <div className="relative px-4 py-5 sm:px-7 sm:py-6">
        {/* Competition Metadata */}
        <div className="mb-5 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-center text-xs text-[#94B4C1]">
          <span className="font-semibold text-[#EAE0CF]">
            {match.group?.name ? `${match.group.name} · ` : ''}
            {stageLabel}
          </span>
          <span aria-hidden="true" className="text-white/25">
            /
          </span>
          <span className="font-mono text-[11px] uppercase tracking-wider text-[#94B4C1]">
            R{match.roundNumber || 1}
            {match.legNumber ? ` · L${match.legNumber}` : ''}
          </span>
          <span aria-hidden="true" className="text-white/25">
            /
          </span>
          <span>
            {kickoff ? `${kickoff.datePart} · ${kickoff.timePart}` : 'Schedule Pending'}
          </span>
        </div>

        {/* Central Balanced Team vs Team Scoreboard */}
        <div className="relative rounded-2xl border border-white/12 bg-[#1a2a3b]/75 px-3 py-5 sm:px-6 sm:py-6">
          {/* Restrained geometric corner ticks */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-2.5 top-2.5 h-2.5 w-2.5 border-l border-t border-[#94B4C1]/45"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-2.5 top-2.5 h-2.5 w-2.5 border-r border-t border-[#94B4C1]/45"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-2.5 left-2.5 h-2.5 w-2.5 border-b border-l border-[#94B4C1]/45"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-2.5 right-2.5 h-2.5 w-2.5 border-b border-r border-[#94B4C1]/45"
          />

          <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2.5 sm:gap-5">
            {/* LEFT TEAM */}
            <div
              data-testid="match-board-left-team"
              className="flex min-w-0 flex-col items-center gap-2 text-center sm:flex-row sm:justify-end sm:gap-3.5 sm:text-right"
            >
              <div className="order-2 min-w-0 sm:order-1">
                <p
                  data-testid="match-board-home-name"
                  className={`break-words [overflow-wrap:anywhere] text-xs leading-snug tracking-tight text-white sm:text-lg lg:text-xl ${homeNameClass}`}
                >
                  {match.homeTeam?.name || 'Home Club'}
                </p>
                <p className="mt-0.5 font-mono text-[10px] uppercase tracking-wider text-[#94B4C1]">
                  Home
                </p>
              </div>
              <div className="order-1 shrink-0 sm:order-2">
                <TeamCrest team={match.homeTeam} size="lg" />
              </div>
            </div>

            {/* CENTRAL SCORE / VS FOCAL POINT */}
            <div className="flex shrink-0 flex-col items-center justify-center rounded-xl border border-[#547792]/50 bg-[#213448] px-3.5 py-2.5 sm:min-w-[132px] sm:px-6 sm:py-3">
              {showScore ? (
                <div
                  data-testid="match-board-score"
                  className="flex items-center gap-2 font-mono text-2xl tracking-tight text-[#EAE0CF] tabular-nums sm:gap-3 sm:text-4xl"
                >
                  <span data-testid="match-board-home-score" className={homeScoreClass}>
                    {match.homeScore ?? 0}
                  </span>
                  <span className="text-lg font-normal text-[#94B4C1] sm:text-2xl">-</span>
                  <span data-testid="match-board-away-score" className={awayScoreClass}>
                    {match.awayScore ?? 0}
                  </span>
                </div>
              ) : (
                <div
                  data-testid="match-board-score"
                  className="font-mono text-lg font-bold tracking-widest text-[#EAE0CF] sm:text-2xl"
                >
                  {kickoff?.timePart || 'VS'}
                </div>
              )}

              <span className="mt-1 font-mono text-[9px] font-semibold uppercase tracking-[0.18em] text-[#94B4C1] sm:text-[10px]">
                {isLive ? 'LIVE' : isFinished ? 'FULL TIME' : kickoff ? 'KICKOFF' : 'UPCOMING'}
              </span>
            </div>

            {/* RIGHT TEAM */}
            <div
              data-testid="match-board-right-team"
              className="flex min-w-0 flex-col items-center gap-2 text-center sm:flex-row sm:justify-start sm:gap-3.5 sm:text-left"
            >
              <div className="shrink-0">
                <TeamCrest team={match.awayTeam} size="lg" />
              </div>
              <div className="min-w-0">
                <p
                  data-testid="match-board-away-name"
                  className={`break-words [overflow-wrap:anywhere] text-xs leading-snug tracking-tight text-white sm:text-lg lg:text-xl ${awayNameClass}`}
                >
                  {match.awayTeam?.name || 'Away Club'}
                </p>
                <p className="mt-0.5 font-mono text-[10px] uppercase tracking-wider text-[#94B4C1]">
                  Away
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Finished Outcome + Bracket Navigation */}
        {isFinished && (
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5 text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#94B4C1]/35 bg-white/[0.06] px-4 py-1 text-xs font-semibold text-[#EAE0CF]">
              {winnerName ? `Winner: ${winnerName}` : 'Match Drawn'}
            </span>
            {(match.stage === 'GROUP' || isKnockout) && match.tournament?.id && (
              <Link
                to={buildTournamentUrl(
                  match.tournament,
                  match.stage === 'GROUP' ? 'standings' : 'knockouts'
                )}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#EAE0CF] px-3.5 py-1 text-xs font-bold text-[#213448] transition hover:bg-white"
              >
                {match.stage === 'GROUP'
                  ? 'View Standings & Knockout Bracket →'
                  : 'View Knockout Bracket →'}
              </Link>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
