import { useMemo } from 'react';
import { computeStandings, isCompletedScoredMatch } from '../../utils/leagueStandings';
import { TeamCrest } from './TournamentVisuals';

function TrophyIcon({ className = 'h-7 w-7' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M8 21h8m-4-4v4m-5-16h10v4a5 5 0 01-10 0V5zm10 2h2a2 2 0 012 2v1a3 3 0 01-3 3h-1M7 7H5a2 2 0 00-2 2v1a3 3 0 003 3h1"
        stroke="currentColor"
        strokeWidth="1.85"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function MedalIcon({ rank, className = 'h-6 w-6' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M8.5 3h7l-2 6h-3l-2-6z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="15" r="6" stroke="currentColor" strokeWidth="1.85" />
      <text
        x="12"
        y="17.8"
        textAnchor="middle"
        fill="currentColor"
        fontSize="7.5"
        fontWeight="800"
        fontFamily="ui-sans-serif, system-ui, sans-serif"
      >
        {rank}
      </text>
    </svg>
  );
}

const PODIUM_TIERS = {
  1: {
    rankLabel: '1st Place',
    finalTitle: 'CHAMPION',
    provisionalTitle: 'CURRENT LEADER',
    orderClass: 'md:order-2',
    cardClasses:
      'border-[#d4af6a]/70 bg-gradient-to-b from-[#1e2c3e] via-[#172434] to-[#111c29] text-white shadow-xl ring-1 ring-[#f6dfa8]/35 md:-mt-4',
    topBar: 'from-[#b68d40] via-[#fff1cc] to-[#d4af6a]',
    badgeClasses: 'border-[#f6dfa8]/60 bg-[#3a2d12]/80 text-[#f6dfa8]',
    iconWrap: 'border-[#f6dfa8]/50 bg-[#d4af6a]/20 text-[#f6dfa8]',
    pointsWrap: 'border-[#f6dfa8]/40 bg-[#d4af6a]/20 text-[#fff1cc]',
    pedestalHeight: 'md:pt-6',
    statBox: 'border-white/10 bg-white/5 text-white',
    statLabel: 'text-[#94B4C1]',
    divider: 'border-white/10',
    teamText: 'text-white hover:text-[#f6dfa8]',
  },
  2: {
    rankLabel: '2nd Place',
    finalTitle: 'RUNNER-UP',
    provisionalTitle: '2ND PLACE',
    orderClass: 'md:order-1',
    cardClasses:
      'border-slate-300/80 bg-gradient-to-b from-white via-slate-50/90 to-slate-100/80 text-[#213448] shadow-md',
    topBar: 'from-slate-400 via-slate-200 to-slate-400',
    badgeClasses: 'border-slate-300 bg-slate-200/80 text-slate-800',
    iconWrap: 'border-slate-300 bg-slate-200/70 text-slate-700',
    pointsWrap: 'border-slate-300 bg-[#213448] text-[#EAE0CF]',
    pedestalHeight: 'md:pt-4',
    statBox: 'border-slate-200/90 bg-white text-[#213448]',
    statLabel: 'text-[#547792]',
    divider: 'border-slate-200/80',
    teamText: 'text-[#213448] hover:text-[#547792]',
  },
  3: {
    rankLabel: '3rd Place',
    finalTitle: 'THIRD PLACE',
    provisionalTitle: '3RD PLACE',
    orderClass: 'md:order-3',
    cardClasses:
      'border-[#c48f65]/60 bg-gradient-to-b from-white via-[#fdf8f4] to-[#f7ede4]/85 text-[#213448] shadow-md',
    topBar: 'from-[#8f5b34] via-[#d9a679] to-[#a66b3f]',
    badgeClasses: 'border-[#d4a373]/70 bg-[#f5e3d3] text-[#7c471e]',
    iconWrap: 'border-[#d4a373]/70 bg-[#f5e3d3] text-[#8f5b34]',
    pointsWrap: 'border-[#c48f65]/50 bg-[#213448] text-[#EAE0CF]',
    pedestalHeight: 'md:pt-4',
    statBox: 'border-[#e6d5c7] bg-white text-[#213448]',
    statLabel: 'text-[#547792]',
    divider: 'border-[#e6d5c7]',
    teamText: 'text-[#213448] hover:text-[#547792]',
  },
};

function PodiumCard({ row, rank, isFinal, myTeamId, onSelectTeam }) {
  const tier = PODIUM_TIERS[rank];
  const isFirst = rank === 1;
  const isMine = Boolean(myTeamId && row.teamId === myTeamId);
  const titleLabel = isFinal ? tier.finalTitle : tier.provisionalTitle;
  const gdFormatted = row.goalDifference > 0 ? `+${row.goalDifference}` : `${row.goalDifference}`;

  return (
    <article
      data-testid={`league-podium-rank-${rank}`}
      data-team-id={row.teamId}
      className={`relative flex min-w-0 flex-col overflow-hidden rounded-2xl border transition duration-300 ${tier.orderClass} ${tier.cardClasses}`}
    >
      {/* Top Metallic Ribbon */}
      <div className={`h-1.5 w-full bg-gradient-to-r ${tier.topBar}`} />

      {/* Subtle gold ambient glow for official final champion only */}
      {isFirst && isFinal && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-16 left-1/2 h-36 w-56 -translate-x-1/2 rounded-full bg-[#f6dfa8]/20 blur-2xl animate-pulse"
        />
      )}

      <div className={`relative flex flex-1 flex-col p-4 sm:p-5 ${tier.pedestalHeight}`}>
        {/* Top Rank & Award Label Row */}
        <div className="flex items-center justify-between gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${tier.badgeClasses}`}
          >
            {titleLabel}
          </span>
          <span
            className={`text-[11px] font-extrabold uppercase tracking-wider ${
              isFirst ? 'text-[#EAE0CF]/80' : 'text-[#547792]'
            }`}
          >
            {tier.rankLabel}
          </span>
        </div>

        {/* Award Emblem + Team Identity */}
        <div className="mt-4 flex flex-col items-center text-center">
          <div
            className={`mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border shadow-xs ${tier.iconWrap}`}
          >
            {isFirst ? <TrophyIcon className="h-6 w-6" /> : <MedalIcon rank={rank} className="h-6 w-6" />}
          </div>

          <TeamCrest team={row.team} size={isFirst ? 'lg' : 'md'} />

          <div className="mt-3 min-w-0 max-w-full">
            {onSelectTeam ? (
              <button
                type="button"
                onClick={() => onSelectTeam(row.teamId)}
                className={`max-w-full truncate text-base font-black tracking-tight transition sm:text-lg ${tier.teamText}`}
              >
                {row.team?.name || 'Club'}
              </button>
            ) : (
              <h4 className="max-w-full truncate text-base font-black tracking-tight sm:text-lg">
                {row.team?.name || 'Club'}
              </h4>
            )}

            {isMine && (
              <div className="mt-1">
                <span className="inline-block rounded-full bg-[#EAE0CF] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#213448]">
                  My Club
                </span>
              </div>
            )}
          </div>

          {/* Prominent Points Pill */}
          <div
            className={`mt-3 inline-flex items-baseline gap-1.5 rounded-xl border px-3.5 py-1.5 ${tier.pointsWrap}`}
          >
            <span className="text-xl font-black tabular-nums leading-none">{row.points}</span>
            <span className="text-[10px] font-bold uppercase tracking-wider opacity-85">pts</span>
          </div>
        </div>

        {/* Real League Statistics Grid */}
        <div className={`mt-4 border-t pt-3.5 ${tier.divider}`}>
          <dl className="grid grid-cols-4 gap-1.5 text-center">
            {[
              { label: 'P', title: 'Played', value: row.played },
              { label: 'W', title: 'Wins', value: row.won },
              { label: 'D', title: 'Draws', value: row.drawn },
              { label: 'L', title: 'Losses', value: row.lost },
              { label: 'GF', title: 'Goals Scored', value: row.goalsFor },
              { label: 'GA', title: 'Goals Conceded', value: row.goalsAgainst },
              { label: 'GD', title: 'Goal Difference', value: gdFormatted },
              { label: 'PTS', title: 'Points', value: row.points, strong: true },
            ].map((stat) => (
              <div
                key={stat.label}
                title={stat.title}
                className={`rounded-lg border px-1.5 py-1.5 ${tier.statBox}`}
              >
                <dt className={`text-[9px] font-bold uppercase tracking-wider ${tier.statLabel}`}>
                  {stat.label}
                </dt>
                <dd
                  className={`mt-0.5 text-xs tabular-nums ${
                    stat.strong ? 'font-black' : 'font-extrabold'
                  }`}
                >
                  {stat.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </article>
  );
}

/**
 * Dynamic Top-Three League Winners Podium derived strictly from real persisted standings.
 * - Season not started (0 finished matches or REGISTRATION/READY_TO_START with 0 played):
 *   renders a clean "Season not started" state.
 * - Matches in progress / ONGOING: renders provisional podium labeled "CURRENT STANDINGS"
 *   (never labels a provisional leader as official Champion).
 * - Tournament COMPLETED with all league matches finished: renders "FINAL RESULTS" podium
 *   celebrating the official Champion, Runner-up, and Third Place.
 */
export function LeagueWinnersPodium({
  tournament,
  teams = [],
  matches = [],
  myTeamId = '',
  loading = false,
  onSelectTeam,
}) {
  const { standings, finishedCount, totalActiveMatches, phase } = useMemo(() => {
    const activeLeagueMatches = (matches || []).filter(
      (m) => m && m.status !== 'CANCELLED' && (!m.stage || m.stage === 'LIGA')
    );
    const finished = activeLeagueMatches.filter(isCompletedScoredMatch);
    const rows = computeStandings(teams, activeLeagueMatches, {
      includeMatchTeamsAsFallback: true,
    });

    let resolvedPhase = 'PROVISIONAL';
    if (
      finished.length === 0 ||
      ((tournament?.status === 'REGISTRATION' || tournament?.status === 'READY_TO_START') &&
        finished.length === 0)
    ) {
      resolvedPhase = 'NOT_STARTED';
    } else if (
      tournament?.status === 'COMPLETED' &&
      activeLeagueMatches.length > 0 &&
      finished.length === activeLeagueMatches.length
    ) {
      resolvedPhase = 'FINAL';
    }

    return {
      standings: rows,
      finishedCount: finished.length,
      totalActiveMatches: activeLeagueMatches.length,
      phase: resolvedPhase,
    };
  }, [tournament?.status, teams, matches]);

  const topThree = standings.slice(0, 3);
  const isFinal = phase === 'FINAL';
  const isNotStarted = phase === 'NOT_STARTED';

  if (loading && standings.length === 0) {
    return (
      <section className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-2xs">
        <div className="inline-flex items-center gap-2.5 text-xs font-semibold text-[#547792]">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#94B4C1] border-t-[#213448]" />
          Loading league podium...
        </div>
      </section>
    );
  }

  return (
    <section
      data-testid="league-winners-podium"
      data-podium-phase={phase}
      className="overflow-hidden rounded-2xl border border-[#213448]/15 bg-white shadow-sm"
    >
      {/* Broadcast Awards Header */}
      <div className="relative overflow-hidden bg-gradient-to-r from-[#132234] via-[#213448] to-[#2c4660] px-5 py-4 text-white sm:px-6 sm:py-5">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#94B4C1] via-[#f6dfa8] to-[#94B4C1]"
        />
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#EAE0CF]">
              {tournament?.name} · League Honours
            </p>
            <h3 className="mt-0.5 text-lg font-black tracking-tight text-white sm:text-xl">
              {isFinal
                ? 'Official Winners Podium'
                : isNotStarted
                  ? 'League Podium'
                  : 'Top Three Standings Podium'}
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isFinal ? (
              <span
                data-testid="podium-status-badge"
                className="inline-flex items-center gap-1.5 rounded-full border border-[#f6dfa8]/60 bg-[#3a2d12]/80 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#f6dfa8]"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#f6dfa8]" />
                FINAL RESULTS
              </span>
            ) : isNotStarted ? (
              <span
                data-testid="podium-status-badge"
                className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#EAE0CF]"
              >
                SEASON NOT STARTED
              </span>
            ) : (
              <span
                data-testid="podium-status-badge"
                className="inline-flex items-center gap-1.5 rounded-full border border-[#94B4C1]/60 bg-white/10 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#EAE0CF]"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                CURRENT STANDINGS
              </span>
            )}

            {totalActiveMatches > 0 && (
              <span className="rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-bold text-[#94B4C1]">
                {finishedCount}/{totalActiveMatches} Matches Played
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Podium Body */}
      <div className="bg-gradient-to-b from-slate-50/90 to-white p-4 sm:p-6">
        {isNotStarted || topThree.length === 0 ? (
          <div
            data-testid="league-podium-not-started"
            className="rounded-2xl border border-dashed border-[#94B4C1] bg-white px-5 py-8 text-center"
          >
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#94B4C1]/40 bg-[#EAE0CF]/40 text-[#213448]">
              <TrophyIcon className="h-6 w-6" />
            </div>
            <p className="mt-3 text-sm font-extrabold text-[#213448]">Season Not Started</p>
            <p className="mx-auto mt-1 max-w-lg text-xs leading-relaxed text-[#547792]">
              No completed league matches have been recorded for{' '}
              <span className="font-semibold text-[#213448]">{tournament?.name}</span> yet. Once
              official matches finish, the top three clubs will appear on the podium automatically.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {!isFinal && (
              <p className="text-xs font-medium text-[#547792]">
                Provisional top three based on completed league matches (Points &rarr; Goal
                Difference &rarr; Goals Scored). The official champion is crowned once the
                tournament status is marked <strong>Completed</strong>.
              </p>
            )}

            <div
              className={`grid grid-cols-1 gap-4 md:items-end ${
                topThree.length === 1
                  ? 'mx-auto max-w-sm'
                  : topThree.length === 2
                    ? 'mx-auto max-w-2xl md:grid-cols-2'
                    : 'md:grid-cols-3 md:pt-4'
              }`}
            >
              {topThree.map((row, idx) => (
                <PodiumCard
                  key={row.teamId}
                  row={row}
                  rank={idx + 1}
                  isFinal={isFinal}
                  myTeamId={myTeamId}
                  onSelectTeam={onSelectTeam}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
