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
import {
  FinalTournamentPodium,
  KnockoutClassificationsPanel,
} from './KnockoutClassificationsPanel';
import { MobileKnockoutCarousel } from './MobileKnockoutCarousel';
import { TeamCrest } from './TournamentVisuals';

function FinalTrophyIcon({ className = 'h-3.5 w-3.5' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M8 21h8m-4-4v4m-5-16h10v4a5 5 0 01-10 0V5zm10 2h2a2 2 0 012 2v1a3 3 0 01-3 3h-1M7 7H5a2 2 0 00-2 2v1a3 3 0 003 3h1"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ThirdPlaceMedalIcon({ className = 'h-3.5 w-3.5' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M8.5 3h7l-2 6h-3l-2-6z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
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
        3
      </text>
    </svg>
  );
}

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
  const isFinal = Boolean(roundMeta?.isFinal || match.stage === 'FINAL');
  const isThirdPlace = Boolean(roundMeta?.isThirdPlace || match.stage === 'PLAYOFF');

  const matchLabel = isThirdPlace
    ? '3RD PLACE MATCH'
    : roundMeta?.code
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
          ? 'border-[#d4af6a]/85 shadow-md ring-1 ring-[#f6dfa8]/55'
          : isThirdPlace
            ? 'border-[#c48f65]/85 shadow-md ring-1 ring-[#d9a679]/45'
            : isLive
              ? 'border-emerald-400 shadow-md ring-1 ring-emerald-200'
              : involvesMyTeam
                ? 'border-[#547792] shadow-sm ring-1 ring-[#94B4C1]/60'
                : 'border-slate-200/90 shadow-2xs hover:border-[#94B4C1]'
      }`}
    >
      <div
        className={`h-1.5 w-full ${
          isLive
            ? 'bg-gradient-to-r from-emerald-400 via-emerald-500 to-emerald-400'
            : isFinal
              ? 'bg-gradient-to-r from-[#b68d40] via-[#fff1cc] to-[#d4af6a]'
              : isThirdPlace
                ? 'bg-gradient-to-r from-[#8f5b34] via-[#d9a679] to-[#a66b3f]'
                : isFinished
                  ? 'bg-gradient-to-r from-[#213448] to-[#547792]'
                  : 'bg-gradient-to-r from-[#94B4C1]/70 to-[#EAE0CF]'
        }`}
      />

      <div
        className={`flex items-center justify-between gap-2 border-b px-3 py-2 ${
          isFinal
            ? 'border-[#d4af6a]/30 bg-gradient-to-r from-[#182636] via-[#25384d] to-[#5a461c] text-white'
            : isThirdPlace
              ? 'border-[#c48f65]/30 bg-gradient-to-r from-[#5a3216] via-[#7c471e] to-[#a66b3f] text-white'
              : 'border-slate-100 bg-slate-50/80 text-[#213448]'
        }`}
      >
        <div className="flex min-w-0 items-center gap-1.5">
          {isFinal && <FinalTrophyIcon className="h-3.5 w-3.5 shrink-0 text-[#f6dfa8]" />}
          {isThirdPlace && <ThirdPlaceMedalIcon className="h-3.5 w-3.5 shrink-0 text-[#f5e3d3]" />}
          <span
            className={`truncate text-[10px] font-extrabold uppercase tracking-wider ${
              isFinal
                ? 'text-[#f6dfa8]'
                : isThirdPlace
                  ? 'text-[#f5e3d3]'
                  : 'text-[#547792]'
            }`}
          >
            {matchLabel}
          </span>
          {showLegTag && (
            <span
              className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider ${
                isFinal || isThirdPlace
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
            isFinal || isThirdPlace ? statusBadge.headerClasses : statusBadge.lightClasses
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
                      title={
                        isFinal
                          ? 'Champion'
                          : isThirdPlace
                            ? 'Third Place Winner'
                            : 'Winner'
                      }
                      className={`inline-flex shrink-0 items-center rounded px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider ${
                        isFinal
                          ? 'border border-[#d4af6a] bg-[#3a2d12] text-[#f6dfa8]'
                          : isThirdPlace
                            ? 'border border-[#d4a373] bg-[#f5e3d3] text-[#7c471e]'
                            : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {isFinal ? 'Winner' : isThirdPlace ? '3rd' : 'W'}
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
  const isFinal = Boolean(roundMeta?.isFinal || slot.stage === 'FINAL');
  const isThirdPlace = Boolean(roundMeta?.isThirdPlace || slot.stage === 'PLAYOFF');
  const isBye = Boolean(slot.isBye);
  const hasRealTeams = Boolean(slot.homeQualifier && slot.awayQualifier);
  const homeId = slot.homeQualifier?.teamId || '';
  const awayId = slot.awayQualifier?.teamId || '';
  const involvesMyTeam = Boolean(myTeamId && (homeId === myTeamId || awayId === myTeamId));
  const matchLabel = isThirdPlace ? '3RD PLACE MATCH' : `${roundMeta?.code || 'KO'} #${slot.bracketSlot}`;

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
      data-bye={isBye ? 'true' : 'false'}
      className={`relative block w-full overflow-hidden rounded-2xl border bg-white text-left transition ${
        isFinal
          ? 'border-[#d4af6a]/85 shadow-md ring-1 ring-[#f6dfa8]/55'
          : isThirdPlace
            ? 'border-[#c48f65]/85 shadow-md ring-1 ring-[#d9a679]/45'
            : involvesMyTeam
              ? 'border-[#547792] shadow-sm ring-1 ring-[#94B4C1]/60'
              : hasRealTeams || isBye
                ? 'border-slate-200/95 shadow-2xs'
                : 'border-dashed border-[#94B4C1]/80 bg-slate-50/40 shadow-2xs'
      }`}
    >
      <div
        className={`h-1.5 w-full ${
          isFinal
            ? 'bg-gradient-to-r from-[#b68d40] via-[#fff1cc] to-[#d4af6a]'
            : isThirdPlace
              ? 'bg-gradient-to-r from-[#8f5b34] via-[#d9a679] to-[#a66b3f]'
              : isBye
                ? 'bg-gradient-to-r from-emerald-500 to-[#94B4C1]'
                : hasRealTeams
                  ? 'bg-gradient-to-r from-[#213448] to-[#94B4C1]'
                  : 'bg-gradient-to-r from-[#94B4C1]/50 to-[#EAE0CF]/70'
        }`}
      />

      <div
        className={`flex items-center justify-between gap-2 border-b px-3 py-2 ${
          isFinal
            ? 'border-[#d4af6a]/30 bg-gradient-to-r from-[#182636] via-[#25384d] to-[#5a461c] text-white'
            : isThirdPlace
              ? 'border-[#c48f65]/30 bg-gradient-to-r from-[#5a3216] via-[#7c471e] to-[#a66b3f] text-white'
              : 'border-slate-100 bg-slate-50/80 text-[#213448]'
        }`}
      >
        <div className="flex min-w-0 items-center gap-1.5">
          {isFinal && <FinalTrophyIcon className="h-3.5 w-3.5 shrink-0 text-[#f6dfa8]" />}
          {isThirdPlace && <ThirdPlaceMedalIcon className="h-3.5 w-3.5 shrink-0 text-[#f5e3d3]" />}
          <span
            className={`truncate text-[10px] font-extrabold uppercase tracking-wider ${
              isFinal
                ? 'text-[#f6dfa8]'
                : isThirdPlace
                  ? 'text-[#f5e3d3]'
                  : 'text-[#547792]'
            }`}
          >
            {matchLabel}
          </span>
        </div>

        <span
          className={`inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${
            isBye
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : isFinal
                ? 'border-[#f6dfa8]/50 bg-[#3a2d12]/70 text-[#f6dfa8]'
                : isThirdPlace
                  ? 'border-[#f5e3d3]/50 bg-black/20 text-[#f5e3d3]'
                  : hasRealTeams
                    ? 'border-[#94B4C1]/60 bg-[#EAE0CF]/55 text-[#213448]'
                    : 'border-slate-200 bg-white text-[#547792]'
          }`}
        >
          {isBye
            ? 'BYE'
            : isThirdPlace && hasRealTeams
              ? 'Not Scheduled'
              : hasRealTeams
                ? 'Upcoming'
                : 'TBD'}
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
          {isBye
            ? 'Top seed advances automatically'
            : isThirdPlace && hasRealTeams
              ? 'Official fixture not yet scheduled in Match Center'
              : hasRealTeams
                ? 'Awaiting official fixture schedule'
                : 'Determined by previous round'}
        </span>
        <span className="shrink-0 font-bold uppercase tracking-wider text-[#547792]">
          {isBye ? 'Advances' : isThirdPlace ? 'Bronze Tie' : hasRealTeams ? 'Qualified' : 'Bracket'}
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
  syncingKnockoutFixtures = false,
  onGoToManagement,
  onGoToGroups,
  onOpenFullKnockout,
  embedded = false,
}) {
  const knockoutState = useMemo(
    () => resolveTournamentKnockoutState(tournament, groups, teams, matches),
    [tournament, groups, teams, matches]
  );

  const {
    mode,
    persisted,
    groupStage,
    qualificationConfig,
    projected,
    unifiedRounds,
    thirdPlace,
    awaitingSemiFinals,
    hasUnpersistableRounds,
  } = knockoutState;
  const activeRounds = unifiedRounds || [];
  const mobileRounds = useMemo(
    () => [
      ...activeRounds,
      ...(thirdPlace?.hasMatch
        ? [{ ...thirdPlace, isProjectedRound: thirdPlace.isProjected }]
        : []),
    ],
    [activeRounds, thirdPlace]
  );

  // Mobile carousel stage state (1 round at a time) vs Tablet switcher state ('ALL' + individual stages)
  const [selectedMobileStage, setSelectedMobileStage] = useState('');
  const [selectedTabletRound, setSelectedTabletRound] = useState('ALL');

  useEffect(() => {
    setSelectedMobileStage('');
    setSelectedTabletRound('ALL');
  }, [tournament?.id]);

  useEffect(() => {
    if (mobileRounds.length === 0) {
      setSelectedMobileStage('');
      setSelectedTabletRound('ALL');
      return;
    }

    // Preserve user's currently selected mobile round across background match updates;
    // initialize to the first available round on first load.
    const mobileStillValid = mobileRounds.some((r) => r.stage === selectedMobileStage);
    if (!mobileStillValid) {
      setSelectedMobileStage(mobileRounds[0].stage);
    }

    const tabletStillValid =
      selectedTabletRound === 'ALL' ||
      mobileRounds.some((r) => r.stage === selectedTabletRound);
    if (!tabletStillValid) {
      const liveRound = mobileRounds.find((r) => r.hasLive);
      setSelectedTabletRound(liveRound ? liveRound.stage : 'ALL');
    }
  }, [mobileRounds, selectedMobileStage, selectedTabletRound]);

  const visibleTabletRounds =
    selectedTabletRound === 'ALL'
      ? mobileRounds
      : mobileRounds.filter((r) => r.stage === selectedTabletRound);

  const isCalculatedMode = mode === 'CALCULATED_FROM_GROUPS';
  const isPersistedMode = mode === 'PERSISTED' || mode === 'HYBRID';
  const hasBracketToRender = activeRounds.length > 0 || Boolean(thirdPlace?.hasMatch);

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

      {/* Official Final Tournament Top 3 Podium (Champion, Runner-up, Official 3rd Place) */}
      {isPersistedMode && (
        <FinalTournamentPodium tournament={tournament} persisted={persisted} />
      )}

      {/* Qualified Teams Strip (shown whenever Group Stage is completed and qualifiers are resolved) */}
      {projected.qualifiedTeams.length > 0 && (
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
          {syncingKnockoutFixtures && (
            <div
              role="status"
              data-testid="knockout-syncing-banner"
              className="flex items-center gap-2.5 rounded-xl border border-[#94B4C1] bg-[#EAE0CF]/45 px-4 py-2.5 text-xs font-bold text-[#213448]"
            >
              <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#547792] border-t-[#213448]" />
              Creating official knockout fixtures in Match Center...
            </div>
          )}

          {isCalculatedMode && !syncingKnockoutFixtures && (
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

          {hasUnpersistableRounds && (
            <div
              data-testid="knockout-r32-limitation-notice"
              className="rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-2.5 text-xs font-medium text-amber-950"
            >
              <strong>Note:</strong> Round of 32 is displayed from final group standings in the
              frontend bracket. Existing backend match stages persist Round of 16, Quarter-finals,
              Semi-finals, and Final fixtures.
            </div>
          )}

          {awaitingSemiFinals && (
            <div
              data-testid="awaiting-semifinals-notice"
              className="rounded-xl border border-[#94B4C1]/60 bg-slate-50 px-4 py-2.5 text-xs font-medium text-[#213448]"
            >
              <span className="font-extrabold">Semi-finals In Progress:</span> The Final and
              Third-Place Match appear automatically once both Semi-finals finish.
            </div>
          )}

          {mobileRounds.length > 0 && (
            <>
              {/* Mobile Swipeable Round-by-Round Carousel (<md) */}
              <MobileKnockoutCarousel
                rounds={mobileRounds}
                selectedStage={selectedMobileStage}
                onSelectStage={setSelectedMobileStage}
                FinalTrophyIcon={FinalTrophyIcon}
                ThirdPlaceMedalIcon={ThirdPlaceMedalIcon}
                renderMatchCard={(match, round, idx) =>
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
                }
              />

              {/* Tablet Round Switcher (md .. <lg) — preserved unchanged */}
              <div className="hidden space-y-4 md:block lg:hidden" data-testid="knockout-tablet-view">
                <div
                  role="tablist"
                  aria-label="Knockout rounds"
                  className="flex items-center gap-1.5 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-2 shadow-2xs [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                >
                  {mobileRounds.length > 1 && (
                    <button
                      type="button"
                      role="tab"
                      aria-selected={selectedTabletRound === 'ALL'}
                      onClick={() => setSelectedTabletRound('ALL')}
                      className={`inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                        selectedTabletRound === 'ALL'
                          ? 'bg-[#213448] text-[#EAE0CF] shadow-2xs'
                          : 'text-[#547792] hover:bg-slate-100 hover:text-[#213448]'
                      }`}
                    >
                      <span>All Rounds</span>
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${
                          selectedTabletRound === 'ALL'
                            ? 'bg-white/15 text-[#EAE0CF]'
                            : 'bg-slate-100 text-[#213448]'
                        }`}
                      >
                        {mobileRounds.reduce((acc, r) => acc + r.matches.length, 0)}
                      </span>
                    </button>
                  )}

                  {mobileRounds.map((round) => {
                    const active = selectedTabletRound === round.stage;
                    return (
                      <button
                        key={round.stage}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        data-testid={`tablet-round-tab-${round.stage}`}
                        onClick={() => setSelectedTabletRound(round.stage)}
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
                  {visibleTabletRounds.map((round) => (
                    <div
                      key={round.stage}
                      data-testid={`tablet-round-section-${round.stage}`}
                      className="space-y-3"
                    >
                      <div
                        className={`flex items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-white shadow-2xs ${
                          round.isFinal
                            ? 'bg-gradient-to-r from-[#182636] via-[#2b3f54] to-[#6a5221]'
                            : round.isThirdPlace
                              ? 'bg-gradient-to-r from-[#5a3216] via-[#7c471e] to-[#a66b3f]'
                              : `bg-gradient-to-r ${round.accent}`
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          {round.isFinal && (
                            <FinalTrophyIcon className="h-3.5 w-3.5 shrink-0 text-[#f6dfa8]" />
                          )}
                          {round.isThirdPlace && (
                            <ThirdPlaceMedalIcon className="h-3.5 w-3.5 shrink-0 text-[#f5e3d3]" />
                          )}
                          <span
                            className={`text-xs font-extrabold uppercase tracking-wider ${
                              round.isFinal
                                ? 'text-[#f6dfa8]'
                                : round.isThirdPlace
                                  ? 'text-[#f5e3d3]'
                                  : 'text-[#EAE0CF]'
                            }`}
                          >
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

              {/* Desktop Horizontal Connected Bracket (lg+) — Stage Order: 1. R16 -> 2. QF -> 3. SF -> 4. Final */}
              {activeRounds.length > 0 && (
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
                            className={`mb-4 flex items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-white shadow-sm ${
                              round.isFinal
                                ? 'border border-[#d4af6a]/45 bg-gradient-to-r from-[#182636] via-[#2b3f54] to-[#6a5221]'
                                : `bg-gradient-to-r ${round.accent}`
                            }`}
                          >
                            <div className="flex min-w-0 items-center gap-2">
                              {round.isFinal && (
                                <FinalTrophyIcon className="h-3.5 w-3.5 shrink-0 text-[#f6dfa8]" />
                              )}
                              <span
                                className={`truncate text-xs font-extrabold uppercase tracking-wider ${
                                  round.isFinal ? 'text-[#f6dfa8]' : 'text-[#EAE0CF]'
                                }`}
                              >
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
              )}
            </>
          )}

          {/* Stage 5: Third-Place Match (Appears after Final ONLY when both Semi-finals finish or persisted PLAYOFF exists) */}
          {thirdPlace?.hasMatch && (
            <section
              data-testid="third-place-match-section"
              className="hidden overflow-hidden rounded-2xl border border-[#c48f65]/70 bg-gradient-to-b from-[#fdf8f4] to-white shadow-sm lg:block"
            >
              <div className="h-1.5 w-full bg-gradient-to-r from-[#8f5b34] via-[#d9a679] to-[#a66b3f]" />
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#c48f65]/25 bg-gradient-to-r from-[#5a3216] via-[#7c471e] to-[#a66b3f] px-5 py-3 text-white">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#f5e3d3]/40 bg-black/20 text-[#f5e3d3]">
                    <ThirdPlaceMedalIcon className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-widest text-[#f5e3d3]">
                      Bronze Medal Match · Semi-final Losers
                    </p>
                    <h4 className="text-sm font-extrabold tracking-tight text-white">
                      Third-Place Match ({thirdPlace.matches.length})
                    </h4>
                  </div>
                </div>
                <span className="rounded-full border border-[#f5e3d3]/40 bg-black/20 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#f5e3d3]">
                  {thirdPlace.isProjected
                    ? 'Awaiting Match Center Fixture'
                    : `${thirdPlace.finishedCount}/${thirdPlace.matches.length} Finished`}
                </span>
              </div>

              <div className="p-5">
                {thirdPlace.isProjected && (
                  <p className="mb-3 rounded-xl border border-[#c48f65]/40 bg-[#f5e3d3]/40 px-3.5 py-2 text-xs font-medium text-[#6f3e19]">
                    Both Semi-finals are complete. The official Third-Place Match fixture is not yet
                    persisted in Match Center.
                  </p>
                )}
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {thirdPlace.matches.map((match, idx) =>
                    match.isProjected ? (
                      <ProjectedBracketMatchCard
                        key={match.id}
                        slot={match}
                        roundMeta={thirdPlace}
                        myTeamId={myTeamId}
                      />
                    ) : (
                      <PersistedBracketMatchCard
                        key={match.id}
                        match={match}
                        roundMeta={thirdPlace}
                        indexInRound={idx}
                        bracketLegs={tournament?.bracketLegs}
                        myTeamId={myTeamId}
                      />
                    )
                  )}
                </div>
              </div>
            </section>
          )}

          {/* Round-by-Round Knockout Classification & Match Results Table */}
          {isPersistedMode && <KnockoutClassificationsPanel persisted={persisted} />}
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
