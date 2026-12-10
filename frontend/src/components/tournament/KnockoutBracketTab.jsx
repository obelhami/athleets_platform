import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  countPersistedKnockoutMatches,
  formatOrdinalRank,
  resolveMatchWinnerId,
  resolveTournamentKnockoutState,
} from '../../utils/knockoutBracket';
import {
  formatMatchKickoff,
  getMatchDisplayStatus,
  getMatchStatusBadge,
} from '../../utils/matchSchedule';
import { TeamCrest } from './TournamentVisuals';

/**
 * Renders a real persisted knockout match card (clickable -> Match Center).
 */
function PersistedBracketMatchCard({
  match,
  roundMeta,
  indexInRound,
  bracketLegs = 1,
  myTeamId = '',
}) {
  const displayStatus = getMatchDisplayStatus(match);
  const statusBadge = getMatchStatusBadge(displayStatus);
  const kickoff = formatMatchKickoff(match.scheduledAt);
  const isLive = displayStatus === 'LIVE';
  const isFinished = displayStatus === 'FINISHED';
  const isCancelled = displayStatus === 'CANCELLED';
  const showScore =
    (isLive || isFinished) &&
    match.homeScore !== null &&
    match.homeScore !== undefined &&
    match.awayScore !== null &&
    match.awayScore !== undefined;

  const homeId = match.homeTeam?.id || match.homeTeamId || '';
  const awayId = match.awayTeam?.id || match.awayTeamId || '';
  const homeName = match.homeTeam?.name || 'TBD';
  const awayName = match.awayTeam?.name || 'TBD';
  const winnerId = resolveMatchWinnerId(match);
  const homeWon = Boolean(winnerId && homeId && winnerId === homeId);
  const awayWon = Boolean(winnerId && awayId && winnerId === awayId);
  const isDrawFinished = isFinished && !winnerId;
  const involvesMyTeam = Boolean(myTeamId && (homeId === myTeamId || awayId === myTeamId));
  const showLegTag = Number(bracketLegs) === 2 || Number(match.legNumber) > 1;
  const isFinal = Boolean(roundMeta?.isFinal);

  const matchLabel = roundMeta?.code
    ? `${roundMeta.code}${typeof match.bracketSlot === 'number' ? ` #${match.bracketSlot}` : ` #${indexInRound + 1}`}`
    : `Match ${indexInRound + 1}`;

  return (
    <Link
      to={`/dashboard/matches/${match.id}`}
      data-testid={`knockout-match-card-${match.id}`}
      data-stage={match.stage}
      data-status={displayStatus}
      data-projected="false"
      className={`group relative block w-full overflow-hidden rounded-2xl border bg-white text-left transition duration-200 hover:-translate-y-0.5 hover:shadow-lg focus:outline-none focus:ring-2 focus:ring-[#213448]/30 ${
        isFinal
          ? 'border-[#213448]/35 shadow-md ring-1 ring-[#EAE0CF]/80'
          : isLive
            ? 'border-emerald-400 shadow-md ring-1 ring-emerald-200'
            : involvesMyTeam
              ? 'border-[#547792] shadow-sm ring-1 ring-[#94B4C1]/60'
              : 'border-slate-200/90 shadow-2xs hover:border-[#94B4C1]'
      }`}
    >
      <div
        className={`h-1 w-full ${
          isLive
            ? 'bg-gradient-to-r from-emerald-400 via-emerald-500 to-emerald-400'
            : isFinal
              ? 'bg-gradient-to-r from-[#213448] via-[#EAE0CF] to-[#213448]'
              : isFinished
                ? 'bg-gradient-to-r from-[#213448] to-[#547792]'
                : 'bg-gradient-to-r from-[#94B4C1]/70 to-[#EAE0CF]'
        }`}
      />

      <div
        className={`flex items-center justify-between gap-2 border-b px-3 py-2 ${
          isFinal
            ? 'border-[#213448]/15 bg-[#1a2c40] text-white'
            : 'border-slate-100 bg-slate-50/80 text-[#213448]'
        }`}
      >
        <div className="flex min-w-0 items-center gap-1.5">
          <span
            className={`truncate text-[10px] font-extrabold uppercase tracking-wider ${
              isFinal ? 'text-[#EAE0CF]' : 'text-[#547792]'
            }`}
          >
            {matchLabel}
          </span>
          {showLegTag && (
            <span
              className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider ${
                isFinal
                  ? 'bg-white/15 text-[#EAE0CF]'
                  : 'bg-[#EAE0CF]/70 text-[#213448]'
              }`}
            >
              Leg {match.legNumber || 1}
            </span>
          )}
        </div>

        <span
          className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${
            isFinal ? statusBadge.headerClasses : statusBadge.lightClasses
          }`}
        >
          {isLive && (
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
          )}
          {isFinished ? 'FT' : statusBadge.shortLabel}
        </span>
      </div>

      <div className={`divide-y divide-slate-100 ${isCancelled ? 'opacity-65' : ''}`}>
        {[
          {
            side: 'home',
            id: homeId,
            name: homeName,
            logoUrl: match.homeTeam?.logoUrl || null,
            score: showScore ? match.homeScore : null,
            isWinner: homeWon,
            isLoser: Boolean(winnerId && !homeWon),
            isMyTeam: Boolean(myTeamId && homeId === myTeamId),
          },
          {
            side: 'away',
            id: awayId,
            name: awayName,
            logoUrl: match.awayTeam?.logoUrl || null,
            score: showScore ? match.awayScore : null,
            isWinner: awayWon,
            isLoser: Boolean(winnerId && !awayWon),
            isMyTeam: Boolean(myTeamId && awayId === myTeamId),
          },
        ].map((row) => (
          <div
            key={row.side}
            className={`flex items-center justify-between gap-2.5 px-3 py-2.5 transition ${
              row.isWinner
                ? 'bg-[#EAE0CF]/35'
                : row.isMyTeam
                  ? 'bg-[#94B4C1]/12'
                  : 'bg-white'
            }`}
          >
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <div
                className={`h-6 w-1 shrink-0 rounded-full ${
                  row.isWinner
                    ? isFinal
                      ? 'bg-[#213448]'
                      : 'bg-emerald-600'
                    : row.isMyTeam
                      ? 'bg-[#547792]'
                      : 'bg-transparent'
                }`}
              />
              <TeamCrest
                name={row.name}
                logoUrl={row.logoUrl}
                size="xs"
                className={row.isLoser ? 'opacity-60' : ''}
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <p
                    className={`truncate text-xs sm:text-[13px] ${
                      row.isWinner
                        ? 'font-extrabold text-[#213448]'
                        : row.isLoser
                          ? 'font-medium text-slate-400'
                          : 'font-bold text-[#213448]'
                    }`}
                  >
                    {row.name}
                  </p>
                  {row.isWinner && (
                    <span
                      title={isFinal ? 'Champion' : 'Winner'}
                      className={`inline-flex shrink-0 items-center rounded px-1 py-0.5 text-[9px] font-extrabold uppercase tracking-wider ${
                        isFinal
                          ? 'bg-[#213448] text-[#EAE0CF]'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {isFinal ? 'Winner' : 'W'}
                    </span>
                  )}
                  {row.isMyTeam && (
                    <span className="inline-flex shrink-0 rounded bg-[#213448] px-1 py-0.5 text-[9px] font-bold uppercase text-[#EAE0CF]">
                      You
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div
              className={`flex h-7 min-w-[30px] shrink-0 items-center justify-center rounded-lg px-2 text-xs font-extrabold tabular-nums ${
                row.score !== null
                  ? row.isWinner
                    ? 'bg-[#213448] text-[#EAE0CF] shadow-2xs'
                    : isLive
                      ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200'
                      : 'bg-slate-100 text-[#547792]'
                  : 'bg-slate-50 text-slate-400'
              }`}
            >
              {row.score !== null ? row.score : '—'}
            </div>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/50 px-3 py-1.5 text-[11px] text-[#547792]">
        <span className="truncate font-medium">
          {isDrawFinished
            ? 'Level after regulation'
            : kickoff
              ? kickoff.full
              : 'Kickoff TBD'}
        </span>
        <span className="shrink-0 font-bold text-[#213448] transition group-hover:translate-x-0.5">
          Details &rarr;
        </span>
      </div>
    </Link>
  );
}

/**
 * Renders a frontend-calculated knockout matchup derived strictly from final Group Stage
 * standings. Displays real qualified clubs & seed labels (or upstream progression slots)
 * with ZERO fabricated scores, dates, or winners.
 */
function ProjectedBracketMatchCard({ slot, roundMeta, myTeamId = '' }) {
  const isFinal = Boolean(roundMeta?.isFinal);
  const hasRealTeams = Boolean(slot.homeQualifier && slot.awayQualifier);
  const homeId = slot.homeQualifier?.teamId || '';
  const awayId = slot.awayQualifier?.teamId || '';
  const involvesMyTeam = Boolean(myTeamId && (homeId === myTeamId || awayId === myTeamId));
  const matchLabel = `${roundMeta?.code || 'KO'} #${slot.bracketSlot}`;

  const rows = [
    {
      side: 'home',
      qualifier: slot.homeQualifier,
      placeholder: slot.homePlaceholder,
      isMyTeam: Boolean(myTeamId && homeId === myTeamId),
    },
    {
      side: 'away',
      qualifier: slot.awayQualifier,
      placeholder: slot.awayPlaceholder,
      isMyTeam: Boolean(myTeamId && awayId === myTeamId),
    },
  ];

  return (
    <div
      data-testid={`knockout-projected-card-${slot.id}`}
      data-stage={slot.stage}
      data-projected="true"
      className={`relative block w-full overflow-hidden rounded-2xl border bg-white text-left transition ${
        isFinal
          ? 'border-[#213448]/35 shadow-md ring-1 ring-[#EAE0CF]/80'
          : involvesMyTeam
            ? 'border-[#547792] shadow-sm ring-1 ring-[#94B4C1]/60'
            : hasRealTeams
              ? 'border-slate-200/95 shadow-2xs'
              : 'border-dashed border-[#94B4C1]/80 bg-slate-50/40 shadow-2xs'
      }`}
    >
      <div
        className={`h-1 w-full ${
          isFinal
            ? 'bg-gradient-to-r from-[#213448] via-[#EAE0CF] to-[#213448]'
            : hasRealTeams
              ? 'bg-gradient-to-r from-[#213448] to-[#94B4C1]'
              : 'bg-gradient-to-r from-[#94B4C1]/50 to-[#EAE0CF]/70'
        }`}
      />

      <div
        className={`flex items-center justify-between gap-2 border-b px-3 py-2 ${
          isFinal
            ? 'border-[#213448]/15 bg-[#1a2c40] text-white'
            : 'border-slate-100 bg-slate-50/80 text-[#213448]'
        }`}
      >
        <span
          className={`truncate text-[10px] font-extrabold uppercase tracking-wider ${
            isFinal ? 'text-[#EAE0CF]' : 'text-[#547792]'
          }`}
        >
          {matchLabel}
        </span>

        <span
          className={`inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${
            isFinal
              ? 'border-[#EAE0CF]/40 bg-white/10 text-[#EAE0CF]'
              : hasRealTeams
                ? 'border-[#94B4C1]/60 bg-[#EAE0CF]/55 text-[#213448]'
                : 'border-slate-200 bg-white text-[#547792]'
          }`}
        >
          {hasRealTeams ? 'Upcoming' : 'TBD'}
        </span>
      </div>

      <div className="divide-y divide-slate-100">
        {rows.map((row) => {
          const q = row.qualifier;
          return (
            <div
              key={row.side}
              className={`flex items-center justify-between gap-2.5 px-3 py-2.5 ${
                row.isMyTeam ? 'bg-[#94B4C1]/12' : hasRealTeams ? 'bg-white' : 'bg-white/60'
              }`}
            >
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <div
                  className={`h-6 w-1 shrink-0 rounded-full ${
                    row.isMyTeam
                      ? 'bg-[#213448]'
                      : q?.groupRank === 1
                        ? 'bg-[#547792]'
                        : q
                          ? 'bg-[#94B4C1]'
                          : 'bg-slate-200'
                  }`}
                />
                {q ? (
                  <>
                    <TeamCrest
                      name={q.team?.name || 'Club'}
                      logoUrl={q.team?.logoUrl || null}
                      size="xs"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <p className="truncate text-xs font-bold text-[#213448] sm:text-[13px]">
                          {q.team?.name || 'Club'}
                        </p>
                        {row.isMyTeam && (
                          <span className="inline-flex shrink-0 rounded bg-[#213448] px-1 py-0.5 text-[9px] font-bold uppercase text-[#EAE0CF]">
                            You
                          </span>
                        )}
                      </div>
                      <p className="truncate text-[10px] font-semibold text-[#547792]">
                        {q.seedLabel}
                      </p>
                    </div>
                  </>
                ) : (
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-dashed border-[#94B4C1] bg-slate-50 text-[10px] font-bold text-[#547792]">
                      ?
                    </span>
                    <p className="truncate text-xs font-semibold italic text-[#547792]">
                      {row.placeholder || 'TBD'}
                    </p>
                  </div>
                )}
              </div>

              <div className="flex h-7 min-w-[30px] shrink-0 items-center justify-center rounded-lg bg-slate-50 px-2 text-xs font-bold text-slate-400">
                —
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/50 px-3 py-1.5 text-[10px] text-[#547792]">
        <span className="truncate font-medium">
          {hasRealTeams ? 'Awaiting official fixture schedule' : 'Determined by previous round'}
        </span>
        <span className="shrink-0 font-bold uppercase tracking-wider text-[#547792]">
          {hasRealTeams ? 'Qualified' : 'Bracket'}
        </span>
      </div>
    </div>
  );
}

/**
 * Geometric SVG connector column rendered between adjacent rounds on desktop.
 */
function RoundConnectorColumn({ leftCount, rightCount }) {
  if (leftCount <= 0 || rightCount <= 0) return null;

  const isExactHalving = leftCount === rightCount * 2;
  const viewWidth = 44;
  const viewHeight = 400;

  return (
    <div aria-hidden="true" className="flex w-7 shrink-0 flex-col pt-[46px] xl:w-9">
      <svg
        viewBox={`0 0 ${viewWidth} ${viewHeight}`}
        preserveAspectRatio="none"
        className="h-full min-h-[140px] w-full overflow-visible"
      >
        {isExactHalving
          ? Array.from({ length: rightCount }).map((_, pairIdx) => {
              const yTop = ((pairIdx * 2 + 0.5) / leftCount) * viewHeight;
              const yBottom = ((pairIdx * 2 + 1.5) / leftCount) * viewHeight;
              const yMid = ((pairIdx + 0.5) / rightCount) * viewHeight;
              const xMid = viewWidth * 0.5;
              return (
                <g
                  key={pairIdx}
                  fill="none"
                  stroke="#94B4C1"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                >
                  <path d={`M 0 ${yTop} H ${xMid} V ${yBottom} H 0`} />
                  <path d={`M ${xMid} ${yMid} H ${viewWidth}`} />
                </g>
              );
            })
          : Array.from({ length: Math.max(leftCount, rightCount) }).map((_, idx) => {
              const leftIdx = Math.min(idx, leftCount - 1);
              const rightIdx = Math.min(
                Math.floor((idx * rightCount) / Math.max(leftCount, 1)),
                rightCount - 1
              );
              const yStart = ((leftIdx + 0.5) / leftCount) * viewHeight;
              const yEnd = ((rightIdx + 0.5) / rightCount) * viewHeight;
              const xMid = viewWidth * 0.5;
              return (
                <path
                  key={idx}
                  d={`M 0 ${yStart} H ${xMid} V ${yEnd} H ${viewWidth}`}
                  fill="none"
                  stroke="#94B4C1"
                  strokeWidth="1.75"
                  strokeDasharray="4 3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                />
              );
            })}
      </svg>
    </div>
  );
}

export function KnockoutBracketTab({
  tournament,
  groups = [],
  teams = [],
  matches = [],
  loadingMatches = false,
  matchesError = '',
  onRetryMatches,
  loadingGroups = false,
  myTeamId = '',
  isOrganizer = false,
  onGoToManagement,
  onGoToGroups,
  onOpenFullKnockout,
  embedded = false,
}) {
  const knockoutState = useMemo(
    () => resolveTournamentKnockoutState(tournament, groups, teams, matches),
    [tournament, groups, teams, matches]
  );

  const { mode, persisted, groupStage, qualificationConfig, projected } = knockoutState;
  const activeRounds =
    mode === 'PERSISTED'
      ? persisted.populatedRounds
      : mode === 'CALCULATED_FROM_GROUPS'
        ? projected.rounds
        : [];

  // Mobile round switcher state
  const [selectedMobileRound, setSelectedMobileRound] = useState('ALL');

  useEffect(() => {
    setSelectedMobileRound('ALL');
  }, [tournament?.id]);

  useEffect(() => {
    if (activeRounds.length === 0) {
      setSelectedMobileRound('ALL');
      return;
    }
    const stillValid =
      selectedMobileRound === 'ALL' ||
      activeRounds.some((r) => r.stage === selectedMobileRound);
    if (!stillValid) {
      const liveRound = activeRounds.find((r) => r.hasLive);
      setSelectedMobileRound(liveRound ? liveRound.stage : 'ALL');
    }
  }, [activeRounds, selectedMobileRound]);

  const visibleMobileRounds =
    selectedMobileRound === 'ALL'
      ? activeRounds
      : activeRounds.filter((r) => r.stage === selectedMobileRound);

  const isCalculatedMode = mode === 'CALCULATED_FROM_GROUPS';
  const isPersistedMode = mode === 'PERSISTED';
  const hasBracketToRender = activeRounds.length > 0 || (isPersistedMode && persisted.playoffMatches.length > 0);

  return (
    <div
      className="space-y-6"
      data-testid={embedded ? 'overview-knockout-bracket' : 'knockout-bracket-tab'}
      data-knockout-mode={mode}
    >
      {/* Broadcast Knockout Header */}
      <section className="relative overflow-hidden rounded-2xl border border-[#213448]/15 bg-gradient-to-br from-[#152436] via-[#213448] to-[#2c4660] p-5 text-white shadow-md sm:p-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden opacity-20"
        >
          <svg viewBox="0 0 800 220" preserveAspectRatio="none" className="h-full w-full">
            <path
              d="M520 35 H590 V105 H520 M590 70 H670 V150 H590 M670 110 H760"
              fill="none"
              stroke="#EAE0CF"
              strokeWidth="2"
            />
            <circle cx="760" cy="110" r="8" fill="#EAE0CF" />
          </svg>
        </div>

        <div className="relative flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-full border border-[#EAE0CF]/40 bg-[#EAE0CF]/15 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-widest text-[#EAE0CF]">
                Knockout Stage
              </span>
              {isCalculatedMode && (
                <span
                  data-testid="knockout-auto-qualified-badge"
                  className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300/50 bg-emerald-400/20 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-emerald-200"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
                  Group Stage Completed · {projected.qualifiedTeams.length} Qualified
                </span>
              )}
              <span className="inline-flex items-center rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-[10px] font-bold text-[#94B4C1]">
                {Number(tournament?.bracketLegs) === 2 ? 'Two-Leg Ties' : 'Single-Leg Knockout'}
              </span>
              {qualificationConfig.valid && (
                <span className="inline-flex items-center rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-[10px] font-bold text-[#EAE0CF]">
                  Top {qualificationConfig.perGroup} / Group
                </span>
              )}
            </div>

            <h3 className="text-xl font-extrabold tracking-tight text-white sm:text-2xl">
              {tournament?.name} — Road to the Final
            </h3>
            <p className="max-w-2xl text-xs leading-relaxed text-[#94B4C1] sm:text-sm">
              {isPersistedMode
                ? 'Official elimination bracket rendered strictly from persisted tournament knockout fixtures. Click any fixture to open the live Match Center.'
                : isCalculatedMode
                  ? 'All Group Stage matches are finished. Qualified clubs and cross-group knockout matchups are calculated automatically from final group standings.'
                  : 'Once every Group Stage match is finished, qualified teams and the knockout bracket appear here automatically.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {embedded && onOpenFullKnockout && (
              <button
                type="button"
                onClick={onOpenFullKnockout}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#EAE0CF] px-3.5 py-2 text-xs font-extrabold text-[#213448] transition hover:bg-white"
              >
                Open Knockout Tab &rarr;
              </button>
            )}
            <div className="grid shrink-0 grid-cols-3 gap-2 sm:gap-2.5">
              <div className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-center backdrop-blur-xs">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#94B4C1]">
                  Rounds
                </p>
                <p className="mt-0.5 text-lg font-extrabold tabular-nums text-white">
                  {activeRounds.length}
                </p>
              </div>
              <div className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-center backdrop-blur-xs">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#94B4C1]">
                  {isCalculatedMode ? 'Qualified' : 'Fixtures'}
                </p>
                <p className="mt-0.5 text-lg font-extrabold tabular-nums text-[#EAE0CF]">
                  {isCalculatedMode ? projected.qualifiedTeams.length : persisted.stats.total}
                </p>
              </div>
              <div className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-center backdrop-blur-xs">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#94B4C1]">
                  {isPersistedMode && persisted.stats.live > 0
                    ? 'Live Now'
                    : isCalculatedMode
                      ? 'Groups'
                      : 'Finished'}
                </p>
                <p
                  className={`mt-0.5 text-lg font-extrabold tabular-nums ${
                    isPersistedMode && persisted.stats.live > 0
                      ? 'text-emerald-300'
                      : isCalculatedMode
                        ? 'text-emerald-300'
                        : 'text-white'
                  }`}
                >
                  {isPersistedMode && persisted.stats.live > 0
                    ? persisted.stats.live
                    : isCalculatedMode
                      ? 'Done'
                      : persisted.stats.finished}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Champion Spotlight Banner (ONLY when real FINISHED FINAL has a confirmed winner) */}
      {isPersistedMode && persisted.championSummary && (
        <section
          data-testid="knockout-champion-banner"
          className="relative overflow-hidden rounded-2xl border border-[#EAE0CF] bg-gradient-to-r from-[#1a2c40] via-[#213448] to-[#1a2c40] p-5 text-white shadow-lg sm:p-6"
        >
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex min-w-0 items-center gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-[#EAE0CF]/50 bg-[#EAE0CF]/15 text-[#EAE0CF] shadow-inner">
                <svg
                  className="h-8 w-8"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M8 21h8m-4-4v4m-5-16h10v4a5 5 0 01-10 0V5zm10 2h2a2 2 0 012 2v1a3 3 0 01-3 3h-1M7 7H5a2 2 0 00-2 2v1a3 3 0 003 3h1"
                  />
                </svg>
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#EAE0CF]">
                  Tournament Champion
                </p>
                <div className="mt-1 flex items-center gap-2.5">
                  <TeamCrest
                    name={persisted.championSummary.team.name}
                    logoUrl={persisted.championSummary.team.logoUrl}
                    size="sm"
                  />
                  <h4 className="truncate text-xl font-black tracking-tight text-white sm:text-2xl">
                    {persisted.championSummary.team.name}
                  </h4>
                </div>
                <p className="mt-1 text-xs text-[#94B4C1]">
                  Final winner vs {persisted.championSummary.opponentName}
                  {persisted.championSummary.scoreText
                    ? ` (${persisted.championSummary.scoreText})`
                    : ''}
                </p>
              </div>
            </div>

            <Link
              to={`/dashboard/matches/${persisted.championSummary.match.id}`}
              className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl bg-[#EAE0CF] px-4 py-2 text-xs font-extrabold text-[#213448] transition hover:bg-white"
            >
              View Final Report &rarr;
            </Link>
          </div>
        </section>
      )}

      {/* Qualified Teams Strip (shown automatically when bracket is calculated from completed Group Stage) */}
      {isCalculatedMode && projected.qualifiedTeams.length > 0 && (
        <section
          data-testid="knockout-qualified-teams"
          className="rounded-2xl border border-[#94B4C1]/60 bg-white p-4 shadow-2xs sm:p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#547792]">
                Advancing From Group Stage
              </p>
              <h4 className="text-sm font-extrabold text-[#213448] sm:text-base">
                Qualified Clubs ({projected.qualifiedTeams.length})
              </h4>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                Top {qualificationConfig.perGroup} per group · Cross-group seeding
              </span>
              {isOrganizer && onGoToManagement && (
                <button
                  type="button"
                  data-testid="knockout-schedule-official-btn"
                  onClick={onGoToManagement}
                  className="inline-flex min-h-[30px] items-center rounded-lg bg-[#213448] px-3 py-1 text-[11px] font-bold text-[#EAE0CF] transition hover:bg-[#547792]"
                >
                  Schedule Official Match
                </button>
              )}
            </div>
          </div>

          <div className="mt-3.5 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {projected.qualifiedTeams.map((q) => {
              const isMine = Boolean(myTeamId && q.teamId === myTeamId);
              return (
                <div
                  key={q.teamId}
                  data-testid={`qualified-team-${q.teamId}`}
                  className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 ${
                    isMine
                      ? 'border-[#213448] bg-[#EAE0CF]/40'
                      : 'border-slate-200/90 bg-slate-50/70'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[10px] font-extrabold ${
                        q.groupRank === 1
                          ? 'bg-[#213448] text-[#EAE0CF]'
                          : 'bg-[#547792] text-white'
                      }`}
                    >
                      {q.groupRank}
                    </span>
                    <TeamCrest
                      name={q.team?.name || 'Club'}
                      logoUrl={q.team?.logoUrl || null}
                      size="xs"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-extrabold text-[#213448]">
                        {q.team?.name || 'Club'}
                      </p>
                      <p className="truncate text-[10px] font-semibold text-[#547792]">
                        {q.groupName} · {formatOrdinalRank(q.groupRank)}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-md bg-white px-2 py-0.5 text-[10px] font-extrabold tabular-nums text-[#213448] ring-1 ring-slate-200">
                    {q.points} pts
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Loading / Error / Empty / Bracket Content */}
      {loadingMatches && matches.length === 0 ? (
        <div className="flex items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white p-10 text-sm font-semibold text-[#547792] shadow-2xs">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#94B4C1] border-t-[#213448]" />
          Loading knockout bracket...
        </div>
      ) : matchesError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700"
        >
          <span>{matchesError}</span>
          {onRetryMatches && (
            <button
              type="button"
              onClick={onRetryMatches}
              className="text-xs font-bold underline hover:text-red-900"
            >
              Retry
            </button>
          )}
        </div>
      ) : !hasBracketToRender ? (
        /* Waiting / Configuration Empty State (No fabricated bracket before Group Stage finishes) */
        <section
          data-testid="knockout-empty-state"
          className="rounded-2xl border border-dashed border-[#94B4C1] bg-white p-6 text-center shadow-2xs sm:p-10"
        >
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#94B4C1]/40 bg-[#EAE0CF]/40 text-[#213448]">
            <svg
              className="h-7 w-7"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M4 6h5v5H4m5-2.5h4V15H9m4-3.25h7M4 13h5v5H4"
              />
            </svg>
          </div>

          {groupStage.isCompleted && !qualificationConfig.valid ? (
            <>
              <p className="mt-4 text-[11px] font-extrabold uppercase tracking-widest text-amber-700">
                Qualification Configuration Required
              </p>
              <h4 className="mt-1 text-lg font-extrabold text-[#213448]">
                Cannot calculate knockout qualifiers automatically
              </h4>
              <p className="mx-auto mt-2 max-w-xl text-xs leading-relaxed text-[#547792] sm:text-sm">
                All Group Stage matches for{' '}
                <span className="font-semibold text-[#213448]">{tournament?.name}</span> are
                finished, but {qualificationConfig.reason}
              </p>
            </>
          ) : groupStage.isCompleted && projected.unsupportedSizeReason ? (
            <>
              <p className="mt-4 text-[11px] font-extrabold uppercase tracking-widest text-[#547792]">
                Group Stage Completed
              </p>
              <h4 className="mt-1 text-lg font-extrabold text-[#213448]">
                Non-standard knockout bracket size ({projected.qualifiedTeams.length} qualified)
              </h4>
              <p className="mx-auto mt-2 max-w-xl text-xs leading-relaxed text-[#547792] sm:text-sm">
                {projected.unsupportedSizeReason}
              </p>
            </>
          ) : groupStage.totalGroupMatches > 0 ? (
            <>
              <p className="mt-4 text-[11px] font-extrabold uppercase tracking-widest text-[#547792]">
                Group Stage In Progress ({groupStage.completedGroupMatches}/
                {groupStage.totalGroupMatches} Finished)
              </p>
              <h4 className="mt-1 text-lg font-extrabold text-[#213448]">
                Knockout bracket unlocks after the Group Stage completes
              </h4>
              <p className="mx-auto mt-2 max-w-xl text-xs leading-relaxed text-[#547792] sm:text-sm">
                {groupStage.liveGroupMatches > 0 && groupStage.scheduledGroupMatches > 0
                  ? `${groupStage.liveGroupMatches} group match${groupStage.liveGroupMatches === 1 ? ' is' : 'es are'} currently LIVE and ${groupStage.scheduledGroupMatches} remaining scheduled.`
                  : groupStage.liveGroupMatches > 0
                    ? `${groupStage.liveGroupMatches} group match${groupStage.liveGroupMatches === 1 ? ' is' : 'es are'} currently LIVE.`
                    : `${groupStage.scheduledGroupMatches} group-stage match${groupStage.scheduledGroupMatches === 1 ? ' is' : 'es are'} still scheduled.`}{' '}
                Once every required group-stage match is marked <strong>FINISHED</strong>,
                qualified teams and knockout matchups will be displayed here automatically.
              </p>
            </>
          ) : (
            <>
              <p className="mt-4 text-[11px] font-extrabold uppercase tracking-widest text-[#547792]">
                Knockout Stage Awaiting Group Fixtures
              </p>
              <h4 className="mt-1 text-lg font-extrabold text-[#213448]">
                Knockout bracket data is not currently available
              </h4>
              <p className="mx-auto mt-2 max-w-xl text-xs leading-relaxed text-[#547792] sm:text-sm">
                No Group Stage or Knockout fixtures have been completed for{' '}
                <span className="font-semibold text-[#213448]">{tournament?.name}</span> yet. Once
                all Group Stage matches finish — or official knockout matches are scheduled — the
                connected bracket will appear here automatically.
              </p>
            </>
          )}

          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            {onGoToGroups && (
              <button
                type="button"
                onClick={onGoToGroups}
                className="inline-flex min-h-[38px] items-center justify-center rounded-xl border border-[#94B4C1] bg-white px-4 py-2 text-xs font-bold text-[#213448] transition hover:bg-[#EAE0CF]/40"
              >
                View Group Stage
              </button>
            )}
            {isOrganizer && onGoToManagement && (
              <button
                type="button"
                data-testid="knockout-go-management-btn"
                onClick={onGoToManagement}
                className="inline-flex min-h-[38px] items-center justify-center rounded-xl bg-[#213448] px-4 py-2 text-xs font-bold text-[#EAE0CF] transition hover:bg-[#547792]"
              >
                Schedule Knockout Match in Management
              </button>
            )}
          </div>
        </section>
      ) : (
        /* Connected Knockout Bracket (Real Backend Matches OR Auto-Calculated from Final Group Standings) */
        <section className="space-y-4">
          {isCalculatedMode && (
            <div
              data-testid="knockout-projected-notice"
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#94B4C1]/60 bg-[#EAE0CF]/35 px-4 py-2.5 text-xs text-[#213448]"
            >
              <p className="font-medium leading-relaxed">
                <span className="font-extrabold">Bracket Calculated From Group Standings:</span>{' '}
                Initial matchups pair group qualifiers across groups without same-group clashes.
                Scores and winners remain blank until official knockout matches are scheduled and
                played.
              </p>
            </div>
          )}

          {activeRounds.length > 0 && (
            <>
              {/* Mobile & Tablet Round Switcher (<lg) */}
              <div className="space-y-4 lg:hidden" data-testid="knockout-mobile-view">
                <div
                  role="tablist"
                  aria-label="Knockout rounds"
                  className="flex items-center gap-1.5 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-2 shadow-2xs [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                >
                  {activeRounds.length > 1 && (
                    <button
                      type="button"
                      role="tab"
                      aria-selected={selectedMobileRound === 'ALL'}
                      onClick={() => setSelectedMobileRound('ALL')}
                      className={`inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                        selectedMobileRound === 'ALL'
                          ? 'bg-[#213448] text-[#EAE0CF] shadow-2xs'
                          : 'text-[#547792] hover:bg-slate-100 hover:text-[#213448]'
                      }`}
                    >
                      <span>All Rounds</span>
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${
                          selectedMobileRound === 'ALL'
                            ? 'bg-white/15 text-[#EAE0CF]'
                            : 'bg-slate-100 text-[#213448]'
                        }`}
                      >
                        {activeRounds.reduce((acc, r) => acc + r.matches.length, 0)}
                      </span>
                    </button>
                  )}

                  {activeRounds.map((round) => {
                    const active = selectedMobileRound === round.stage;
                    return (
                      <button
                        key={round.stage}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        data-testid={`mobile-round-tab-${round.stage}`}
                        onClick={() => setSelectedMobileRound(round.stage)}
                        className={`inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                          active
                            ? 'bg-[#213448] text-[#EAE0CF] shadow-2xs'
                            : 'text-[#547792] hover:bg-slate-100 hover:text-[#213448]'
                        }`}
                      >
                        {round.hasLive && (
                          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                        )}
                        <span>{round.shortLabel}</span>
                        <span
                          className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${
                            active
                              ? 'bg-white/15 text-[#EAE0CF]'
                              : 'bg-slate-100 text-[#213448]'
                          }`}
                        >
                          {round.matches.length}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-5">
                  {visibleMobileRounds.map((round) => (
                    <div
                      key={round.stage}
                      data-testid={`mobile-round-section-${round.stage}`}
                      className="space-y-3"
                    >
                      <div
                        className={`flex items-center justify-between gap-2 rounded-xl bg-gradient-to-r px-3.5 py-2.5 text-white shadow-2xs ${round.accent}`}
                      >
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-extrabold uppercase tracking-wider text-[#EAE0CF]">
                            {round.label}
                          </span>
                          {round.hasLive && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400 px-2 py-0.5 text-[9px] font-extrabold uppercase text-[#213448]">
                              Live
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] font-semibold text-[#EAE0CF]/90">
                          {round.matches.length}{' '}
                          {round.matches.length === 1 ? 'Match' : 'Matches'}
                        </span>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2">
                        {round.matches.map((match, idx) =>
                          match.isProjected ? (
                            <ProjectedBracketMatchCard
                              key={match.id}
                              slot={match}
                              roundMeta={round}
                              myTeamId={myTeamId}
                            />
                          ) : (
                            <PersistedBracketMatchCard
                              key={match.id}
                              match={match}
                              roundMeta={round}
                              indexInRound={idx}
                              bracketLegs={tournament?.bracketLegs}
                              myTeamId={myTeamId}
                            />
                          )
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Desktop Horizontal Connected Bracket (lg+) */}
              <div
                data-testid="knockout-desktop-bracket"
                className="hidden overflow-x-auto rounded-2xl border border-slate-200 bg-gradient-to-b from-slate-50/90 to-white p-4 shadow-2xs lg:block xl:p-5"
              >
                <div className="flex w-full min-w-max items-stretch">
                  {activeRounds.map((round, roundIdx) => {
                    const nextRound = activeRounds[roundIdx + 1] || null;
                    return (
                      <div key={round.stage} className="flex flex-1 items-stretch">
                        <div
                          data-testid={`desktop-round-column-${round.stage}`}
                          className="flex min-w-[232px] flex-1 flex-col xl:min-w-[252px]"
                        >
                          <div
                            className={`mb-4 flex items-center justify-between gap-2 rounded-xl bg-gradient-to-r px-3.5 py-2.5 text-white shadow-sm ${round.accent}`}
                          >
                            <div className="flex min-w-0 items-center gap-2">
                              {round.isFinal && (
                                <svg
                                  className="h-3.5 w-3.5 shrink-0 text-[#EAE0CF]"
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="2"
                                >
                                  <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    d="M8 21h8m-4-4v4m-5-16h10v4a5 5 0 01-10 0V5z"
                                  />
                                </svg>
                              )}
                              <span className="truncate text-xs font-extrabold uppercase tracking-wider text-[#EAE0CF]">
                                {round.label}
                              </span>
                            </div>
                            <span className="shrink-0 rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-bold text-white">
                              {round.isProjectedRound
                                ? `${round.matches.length} ${round.matches.length === 1 ? 'Tie' : 'Ties'}`
                                : `${round.finishedCount}/${round.matches.length}`}
                            </span>
                          </div>

                          <div className="flex flex-1 flex-col justify-around gap-4 py-1">
                            {round.matches.map((match, idx) =>
                              match.isProjected ? (
                                <ProjectedBracketMatchCard
                                  key={match.id}
                                  slot={match}
                                  roundMeta={round}
                                  myTeamId={myTeamId}
                                />
                              ) : (
                                <PersistedBracketMatchCard
                                  key={match.id}
                                  match={match}
                                  roundMeta={round}
                                  indexInRound={idx}
                                  bracketLegs={tournament?.bracketLegs}
                                  myTeamId={myTeamId}
                                />
                              )
                            )}
                          </div>
                        </div>

                        {nextRound && (
                          <RoundConnectorColumn
                            leftCount={round.matches.length}
                            rightCount={nextRound.matches.length}
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {/* Optional Playoff / Classification Matches (only when real PLAYOFF matches exist) */}
          {isPersistedMode && persisted.playoffMatches.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#547792]">
                    Additional Knockout Tie
                  </p>
                  <h4 className="text-sm font-extrabold text-[#213448]">
                    Play-off Matches ({persisted.playoffMatches.length})
                  </h4>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {persisted.playoffMatches.map((match, idx) => (
                  <PersistedBracketMatchCard
                    key={match.id}
                    match={match}
                    roundMeta={{ code: 'PO', label: 'Play-off' }}
                    indexInRound={idx}
                    bracketLegs={tournament?.bracketLegs}
                    myTeamId={myTeamId}
                  />
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Group Stage Qualification Tracker (hidden in embedded Overview mode since GroupStandingsSection is already right above it) */}
      {!embedded && tournament?.format === 'GROUPS' && (
        <section
          data-testid="knockout-group-integration"
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:p-6"
        >
          <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#547792]">
                Group Stage Qualification Tracker
              </p>
              <h4 className="mt-0.5 text-base font-extrabold text-[#213448] sm:text-lg">
                Group Standings &amp; Qualification Status
              </h4>
              <p className="mt-0.5 text-xs text-[#547792]">
                {groupStage.completedGroupMatches === 0
                  ? 'No group-stage matches have finished yet. Qualification standings update automatically as official group matches conclude.'
                  : groupStage.isCompleted
                    ? 'All required group-stage matches are finished. Final group rankings below determine the knockout qualifiers.'
                    : `Group stage in progress (${groupStage.completedGroupMatches} of ${groupStage.totalGroupMatches} matches completed). Positions below are provisional until all group matches finish.`}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {groupStage.totalGroupMatches > 0 && (
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${
                    groupStage.isCompleted
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : 'border-[#94B4C1]/60 bg-[#EAE0CF]/50 text-[#213448]'
                  }`}
                >
                  {groupStage.completedGroupMatches}/{groupStage.totalGroupMatches} Group Matches
                  Finished
                </span>
              )}
              {qualificationConfig.valid && (
                <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-bold text-[#213448]">
                  Top {qualificationConfig.perGroup} / Group ({qualificationConfig.totalQualifiers}{' '}
                  Total)
                </span>
              )}
            </div>
          </div>

          {groupStage.totalGroupMatches > 0 && (
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px] font-semibold text-[#547792]">
                <span>Group Stage Completion</span>
                <span className="font-bold text-[#213448]">{groupStage.progressPct}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    groupStage.isCompleted
                      ? 'bg-gradient-to-r from-emerald-500 to-emerald-600'
                      : 'bg-gradient-to-r from-[#213448] to-[#547792]'
                  }`}
                  style={{ width: `${groupStage.progressPct}%` }}
                />
              </div>
            </div>
          )}

          {loadingGroups && groups.length === 0 ? (
            <div className="py-6 text-center text-xs font-semibold text-[#547792]">
              Loading group standings...
            </div>
          ) : groupStage.groupBreakdowns.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-4 text-center text-xs text-[#547792]">
              No groups are configured for this tournament yet.
            </p>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {groupStage.groupBreakdowns.map((item) => (
                <div
                  key={item.group.id}
                  data-testid={`knockout-group-summary-${item.group.id}`}
                  className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50/40"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 bg-[#213448] px-3.5 py-2.5 text-white">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-[#EAE0CF]">
                      {item.group.name}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        item.isGroupComplete
                          ? 'bg-emerald-400/20 text-emerald-200'
                          : item.hasCompletedMatches
                            ? 'bg-white/15 text-[#EAE0CF]'
                            : 'bg-white/10 text-[#94B4C1]'
                      }`}
                    >
                      {item.isGroupComplete
                        ? 'Final Standings'
                        : item.hasCompletedMatches
                          ? `Provisional · ${item.completedMatches}/${item.totalMatches} FT`
                          : 'Awaiting Results'}
                    </span>
                  </div>

                  {item.rows.length === 0 ? (
                    <p className="p-4 text-center text-xs text-[#547792]">
                      No clubs assigned to {item.group.name} yet.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[260px] text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-200/70 bg-white text-[10px] font-extrabold uppercase tracking-wider text-[#547792]">
                            <th className="py-2 pl-3 pr-2">#</th>
                            <th className="py-2 pr-2">Club</th>
                            <th className="px-2 py-2 text-center">P</th>
                            <th className="px-2 py-2 text-center">GD</th>
                            <th className="py-2 pl-2 pr-3 text-right">Pts</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 bg-white">
                          {item.rows.map((row, idx) => {
                            const rank = idx + 1;
                            const isQualifierSpot =
                              item.hasCompletedMatches &&
                              qualificationConfig.valid &&
                              rank <= qualificationConfig.perGroup;
                            const isMyClub = Boolean(myTeamId && row.teamId === myTeamId);

                            return (
                              <tr
                                key={row.teamId}
                                className={
                                  isQualifierSpot
                                    ? 'bg-emerald-50/50'
                                    : isMyClub
                                      ? 'bg-[#EAE0CF]/35'
                                      : ''
                                }
                              >
                                <td className="py-2 pl-3 pr-2 font-extrabold tabular-nums text-[#213448]">
                                  <span
                                    className={`inline-flex h-5 w-5 items-center justify-center rounded-md text-[10px] ${
                                      isQualifierSpot
                                        ? 'bg-emerald-600 text-white'
                                        : 'bg-slate-100 text-[#547792]'
                                    }`}
                                  >
                                    {rank}
                                  </span>
                                </td>
                                <td className="max-w-[150px] py-2 pr-2">
                                  <div className="flex min-w-0 items-center gap-2">
                                    <TeamCrest
                                      name={row.team?.name || 'Club'}
                                      logoUrl={row.team?.logoUrl || null}
                                      size="xs"
                                    />
                                    <span className="truncate font-bold text-[#213448]">
                                      {row.team?.name || 'Club'}
                                    </span>
                                    {isQualifierSpot && (
                                      <span className="shrink-0 rounded bg-emerald-100 px-1.5 py-0.5 text-[9px] font-extrabold uppercase text-emerald-800">
                                        {item.isGroupComplete ? 'Q' : 'Top'}
                                      </span>
                                    )}
                                  </div>
                                </td>
                                <td className="px-2 py-2 text-center font-semibold tabular-nums text-[#547792]">
                                  {row.played}
                                </td>
                                <td className="px-2 py-2 text-center font-semibold tabular-nums text-[#547792]">
                                  {row.goalDifference > 0
                                    ? `+${row.goalDifference}`
                                    : row.goalDifference}
                                </td>
                                <td className="py-2 pl-2 pr-3 text-right font-extrabold tabular-nums text-[#213448]">
                                  {row.points}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          <p className="text-[11px] leading-relaxed text-[#547792]">
            Standings use official Group Stage results only (Points &rarr; Goal Difference &rarr;
            Goals For &rarr; Club Name). Scheduled, live, and cancelled matches are excluded.
          </p>
        </section>
      )}
    </div>
  );
}

export function countKnockoutMatches(matches = []) {
  return countPersistedKnockoutMatches(matches);
}
