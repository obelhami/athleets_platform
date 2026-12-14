import { Link } from 'react-router-dom';
import {
  getKnockoutStageLabel,
  resolveMatchLoserTeam,
  resolveMatchWinnerTeam,
  sortKnockoutMatches,
} from '../../utils/knockoutBracket';
import {
  formatMatchKickoff,
  getFinishedMatchWeightClasses,
  getMatchDisplayStatus,
  getMatchStatusBadge,
} from '../../utils/matchSchedule';
import { TeamCrest } from './TournamentVisuals';

const DISPLAY_STAGE_ORDER = [
  'ROUND_OF_16',
  'QUARTER_FINAL',
  'SEMI_FINAL',
  'FINAL',
  'PLAYOFF',
];

const STAGE_CODE_MAP = {
  ROUND_OF_16: 'R16',
  QUARTER_FINAL: 'QF',
  SEMI_FINAL: 'SF',
  PLAYOFF: '3RD',
  FINAL: 'FINAL',
};

function TrophyIcon({ className = 'h-6 w-6' }) {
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
        {rank}
      </text>
    </svg>
  );
}

/**
 * Official Final Tournament Top 3 Podium (Gold Champion, Silver Runner-up, Bronze 3rd Place).
 * - Only rendered once a persisted FINAL match is FINISHED with a confirmed winner.
 * - Third place is populated ONLY from an actual FINISHED PLAYOFF (third-place) match;
 *   otherwise displays "Third place not determined" without guessing from semi-final losers.
 */
export function FinalTournamentPodium({ tournament, persisted }) {
  const finalRound = persisted?.populatedRounds?.find((r) => r.stage === 'FINAL');
  const finishedFinals = (finalRound?.matches || []).filter(
    (m) => getMatchDisplayStatus(m) === 'FINISHED'
  );
  const decisiveFinal =
    finishedFinals.length > 0 ? finishedFinals[finishedFinals.length - 1] : null;
  const champion = decisiveFinal ? resolveMatchWinnerTeam(decisiveFinal) : null;
  const runnerUp = decisiveFinal ? resolveMatchLoserTeam(decisiveFinal) : null;

  if (!decisiveFinal || !champion || !runnerUp) {
    return null;
  }

  const finalScoreText =
    decisiveFinal.homeScore !== null && decisiveFinal.awayScore !== null
      ? `${decisiveFinal.homeScore} – ${decisiveFinal.awayScore}`
      : null;

  const allPlayoffs = persisted?.playoffMatches || [];
  const finishedPlayoffs = allPlayoffs.filter(
    (m) => getMatchDisplayStatus(m) === 'FINISHED'
  );
  const thirdPlaceMatch =
    finishedPlayoffs.length > 0 ? finishedPlayoffs[finishedPlayoffs.length - 1] : null;
  const pendingPlayoffMatch =
    !thirdPlaceMatch && allPlayoffs.length > 0 ? allPlayoffs[allPlayoffs.length - 1] : null;
  const thirdPlaceTeam = thirdPlaceMatch ? resolveMatchWinnerTeam(thirdPlaceMatch) : null;
  const thirdPlaceScoreText =
    thirdPlaceMatch &&
    thirdPlaceMatch.homeScore !== null &&
    thirdPlaceMatch.awayScore !== null
      ? `${thirdPlaceMatch.homeScore} – ${thirdPlaceMatch.awayScore}`
      : null;

  return (
    <section
      data-testid="final-tournament-podium"
      className="overflow-hidden rounded-2xl border border-[#d4af6a]/50 bg-white shadow-md"
    >
      <div className="relative overflow-hidden bg-gradient-to-r from-[#132234] via-[#213448] to-[#2c4660] px-5 py-4 text-white sm:px-6 sm:py-5">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#b68d40] via-[#fff1cc] to-[#b68d40]"
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#f6dfa8]">
              {tournament?.name} · Official Honours
            </p>
            <h3 className="mt-0.5 text-lg font-black tracking-tight text-white sm:text-xl">
              Final Tournament Podium
            </h3>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#f6dfa8]/60 bg-[#3a2d12]/80 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#f6dfa8]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#f6dfa8]" />
            FINAL RESULTS
          </span>
        </div>
      </div>

      <div className="bg-gradient-to-b from-slate-50/90 to-white p-4 sm:p-6">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3 md:items-end md:pt-4">
          {/* 1st Place — Champion (Center on desktop, 1st on mobile) */}
          <article
            data-testid="final-podium-rank-1"
            className="relative flex min-w-0 flex-col overflow-hidden rounded-2xl border border-[#d4af6a]/70 bg-gradient-to-b from-[#1e2c3e] via-[#172434] to-[#111c29] text-white shadow-xl ring-1 ring-[#f6dfa8]/35 md:order-2 md:-mt-4"
          >
            <div className="h-1.5 w-full bg-gradient-to-r from-[#b68d40] via-[#fff1cc] to-[#d4af6a]" />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-16 left-1/2 h-36 w-56 -translate-x-1/2 rounded-full bg-[#f6dfa8]/20 blur-2xl animate-pulse"
            />
            <div className="relative flex flex-1 flex-col items-center p-5 text-center md:pt-6">
              <div className="flex w-full items-center justify-between gap-2">
                <span className="inline-flex rounded-full border border-[#f6dfa8]/60 bg-[#3a2d12]/80 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#f6dfa8]">
                  CHAMPION
                </span>
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#EAE0CF]/80">
                  1st Place
                </span>
              </div>
              <div className="mt-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#f6dfa8]/50 bg-[#d4af6a]/20 text-[#f6dfa8]">
                <TrophyIcon />
              </div>
              <div className="mt-3">
                <TeamCrest team={champion} size="lg" />
              </div>
              <h4 className="mt-3 max-w-full truncate text-lg font-black tracking-tight text-white">
                {champion.name}
              </h4>
              <p className="mt-1 text-xs text-[#94B4C1]">
                Final winner vs {runnerUp.name}
                {finalScoreText ? ` (${finalScoreText})` : ''}
              </p>
              <Link
                to={`/dashboard/matches/${decisiveFinal.id}`}
                className="mt-4 inline-flex min-h-[34px] items-center rounded-xl bg-[#EAE0CF] px-3.5 py-1.5 text-xs font-extrabold text-[#213448] transition hover:bg-white"
              >
                View Final Report &rarr;
              </Link>
            </div>
          </article>

          {/* 2nd Place — Runner-up (Left on desktop, 2nd on mobile) */}
          <article
            data-testid="final-podium-rank-2"
            className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-300/80 bg-gradient-to-b from-white via-slate-50 to-slate-100/80 text-[#213448] shadow-md md:order-1"
          >
            <div className="h-1.5 w-full bg-gradient-to-r from-slate-400 via-slate-200 to-slate-400" />
            <div className="flex flex-1 flex-col items-center p-5 text-center">
              <div className="flex w-full items-center justify-between gap-2">
                <span className="inline-flex rounded-full border border-slate-300 bg-slate-200/80 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-800">
                  RUNNER-UP
                </span>
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#547792]">
                  2nd Place
                </span>
              </div>
              <div className="mt-4 flex h-11 w-11 items-center justify-center rounded-2xl border border-slate-300 bg-slate-200/70 text-slate-700">
                <MedalIcon rank={2} />
              </div>
              <div className="mt-3">
                <TeamCrest team={runnerUp} size="md" />
              </div>
              <h4 className="mt-3 max-w-full truncate text-base font-black tracking-tight text-[#213448]">
                {runnerUp.name}
              </h4>
              <p className="mt-1 text-xs text-[#547792]">
                Finalist{finalScoreText ? ` (${finalScoreText})` : ''}
              </p>
            </div>
          </article>

          {/* 3rd Place — Only from actual finished third-place match; NEVER invented */}
          <article
            data-testid="final-podium-rank-3"
            className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-[#c48f65]/60 bg-gradient-to-b from-white via-[#fdf8f4] to-[#f7ede4]/85 text-[#213448] shadow-md md:order-3"
          >
            <div className="h-1.5 w-full bg-gradient-to-r from-[#8f5b34] via-[#d9a679] to-[#a66b3f]" />
            <div className="flex flex-1 flex-col items-center p-5 text-center">
              <div className="flex w-full items-center justify-between gap-2">
                <span className="inline-flex rounded-full border border-[#d4a373]/70 bg-[#f5e3d3] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#7c471e]">
                  THIRD PLACE
                </span>
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#547792]">
                  3rd Place
                </span>
              </div>
              <div className="mt-4 flex h-11 w-11 items-center justify-center rounded-2xl border border-[#d4a373]/70 bg-[#f5e3d3] text-[#8f5b34]">
                <MedalIcon rank={3} />
              </div>

              {thirdPlaceTeam ? (
                <>
                  <div className="mt-3">
                    <TeamCrest team={thirdPlaceTeam} size="md" />
                  </div>
                  <h4 className="mt-3 max-w-full truncate text-base font-black tracking-tight text-[#213448]">
                    {thirdPlaceTeam.name}
                  </h4>
                  <p className="mt-1 text-xs text-[#547792]">
                    Third-place match winner
                    {thirdPlaceScoreText ? ` (${thirdPlaceScoreText})` : ''}
                  </p>
                  <Link
                    to={`/dashboard/matches/${thirdPlaceMatch.id}`}
                    className="mt-3 text-xs font-bold text-[#213448] underline hover:text-[#547792]"
                  >
                    View Third-Place Match &rarr;
                  </Link>
                </>
              ) : (
                <div className="mt-4 space-y-1.5">
                  <p
                    data-testid="third-place-not-determined"
                    className="text-sm font-extrabold text-[#213448]"
                  >
                    Third place not determined
                  </p>
                  <p className="text-xs leading-relaxed text-[#547792]">
                    {pendingPlayoffMatch
                      ? 'Third-place match has not finished yet.'
                      : 'No official third-place match result is recorded for this competition.'}
                  </p>
                  {pendingPlayoffMatch && (
                    <Link
                      to={`/dashboard/matches/${pendingPlayoffMatch.id}`}
                      className="inline-block text-xs font-bold text-[#7c471e] underline hover:text-[#213448]"
                    >
                      Open Third-Place Match &rarr;
                    </Link>
                  )}
                </div>
              )}
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}

/**
 * Displays:
 * 1. Round-by-round Knockout Classification (Advancing/Winners vs Eliminated teams strictly from FINISHED matches).
 * 2. Complete Knockout Match Classification Table organized by round with direct links to Match Center.
 */
export function KnockoutClassificationsPanel({ persisted }) {
  const allMatches = persisted?.knockoutMatches || [];
  if (allMatches.length === 0) return null;

  // Group persisted knockout matches in canonical round order
  const rounds = [];
  for (const stage of DISPLAY_STAGE_ORDER) {
    const stageMatches = sortKnockoutMatches(
      allMatches.filter((m) => m.stage === stage)
    );
    if (stageMatches.length === 0) continue;

    const winners = [];
    const eliminated = [];
    let pendingCount = 0;

    for (const m of stageMatches) {
      const winner = resolveMatchWinnerTeam(m);
      const loser = resolveMatchLoserTeam(m);
      if (winner && loser) {
        winners.push({ team: winner, match: m });
        eliminated.push({ team: loser, match: m });
      } else {
        pendingCount += 1;
      }
    }

    rounds.push({
      stage,
      code: STAGE_CODE_MAP[stage] || 'KO',
      label: stage === 'PLAYOFF' ? 'Third-Place Match' : getKnockoutStageLabel(stage),
      matches: stageMatches,
      winners,
      eliminated,
      pendingCount,
    });
  }

  if (rounds.length === 0) return null;

  return (
    <div className="space-y-6" data-testid="knockout-classifications-panel">
      {/* 1. Round-by-Round Advancing vs Eliminated Classification */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:p-6">
        <div className="border-b border-slate-100 pb-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#547792]">
            Knockout Progression Summary
          </p>
          <h4 className="mt-0.5 text-base font-extrabold text-[#213448] sm:text-lg">
            Round-by-Round Classification
          </h4>
          <p className="mt-0.5 text-xs text-[#547792]">
            Advancing and eliminated clubs derived strictly from finished knockout match results.
          </p>
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {rounds.map((round) => {
            const winnerHeading =
              round.stage === 'FINAL'
                ? 'Champion'
                : round.stage === 'PLAYOFF'
                  ? 'Third-Place Winner'
                  : 'Advancing to Next Round';
            const loserHeading =
              round.stage === 'FINAL'
                ? 'Runner-up'
                : round.stage === 'PLAYOFF'
                  ? 'Fourth Place'
                  : `Eliminated in ${round.label}`;

            const isFinalStage = round.stage === 'FINAL';
            const isThirdPlaceStage = round.stage === 'PLAYOFF';

            return (
              <div
                key={round.stage}
                data-testid={`knockout-round-classification-${round.stage}`}
                className={`overflow-hidden rounded-xl border ${
                  isFinalStage
                    ? 'border-[#d4af6a]/70 bg-[#fffcf4]'
                    : isThirdPlaceStage
                      ? 'border-[#c48f65]/70 bg-[#fdf8f4]'
                      : 'border-slate-200 bg-slate-50/50'
                }`}
              >
                <div
                  className={`flex items-center justify-between gap-2 px-4 py-2.5 text-white ${
                    isFinalStage
                      ? 'bg-gradient-to-r from-[#182636] via-[#2b3f54] to-[#6a5221]'
                      : isThirdPlaceStage
                        ? 'bg-gradient-to-r from-[#5a3216] via-[#7c471e] to-[#a66b3f]'
                        : 'bg-[#213448]'
                  }`}
                >
                  <span
                    className={`inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider ${
                      isFinalStage
                        ? 'text-[#f6dfa8]'
                        : isThirdPlaceStage
                          ? 'text-[#f5e3d3]'
                          : 'text-[#EAE0CF]'
                    }`}
                  >
                    {isFinalStage && <TrophyIcon className="h-3.5 w-3.5" />}
                    {isThirdPlaceStage && <MedalIcon rank={3} className="h-3.5 w-3.5" />}
                    {round.label}
                  </span>
                  <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-bold text-white">
                    {round.winners.length}/{round.matches.length} Decided
                  </span>
                </div>

                <div className="space-y-3 p-4">
                  {/* Advancing / Winners */}
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700">
                      {winnerHeading} ({round.winners.length})
                    </p>
                    {round.winners.length === 0 ? (
                      <p className="mt-1 text-xs text-[#547792]">
                        Awaiting finished match results.
                      </p>
                    ) : (
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {round.winners.map(({ team, match }) => (
                          <Link
                            key={`${match.id}-w-${team.id}`}
                            to={`/dashboard/matches/${match.id}`}
                            className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-900 transition hover:bg-emerald-100"
                          >
                            <TeamCrest team={team} size="xs" />
                            <span>{team.name}</span>
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Eliminated */}
                  <div className="border-t border-slate-200/70 pt-3">
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-rose-700">
                      {loserHeading} ({round.eliminated.length})
                    </p>
                    {round.eliminated.length === 0 ? (
                      <p className="mt-1 text-xs text-[#547792]">
                        No clubs eliminated yet in this round.
                      </p>
                    ) : (
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {round.eliminated.map(({ team, match }) => (
                          <Link
                            key={`${match.id}-l-${team.id}`}
                            to={`/dashboard/matches/${match.id}`}
                            className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50/80 px-2.5 py-1 text-xs font-semibold text-rose-900 transition hover:bg-rose-100"
                          >
                            <TeamCrest team={team} size="xs" />
                            <span>{team.name}</span>
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>

                  {round.pendingCount > 0 && (
                    <p className="text-[11px] font-medium text-[#547792]">
                      {round.pendingCount} match{round.pendingCount === 1 ? '' : 'es'} still pending
                      or undecided.
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 2. Knockout Match Classification Table */}
      <section
        data-testid="knockout-match-classification-table"
        className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs"
      >
        <div className="border-b border-slate-100 bg-slate-50/80 px-5 py-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#547792]">
            Official Elimination Ledger
          </p>
          <h4 className="mt-0.5 text-base font-extrabold text-[#213448] sm:text-lg">
            Knockout Match Classification ({allMatches.length})
          </h4>
        </div>

        <div className="divide-y divide-slate-200">
          {rounds.map((round) => {
            const isFinalStage = round.stage === 'FINAL';
            const isThirdPlaceStage = round.stage === 'PLAYOFF';
            return (
            <div key={round.stage} className="p-4 sm:p-5">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h5 className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#213448]">
                  {isFinalStage && <TrophyIcon className="h-3.5 w-3.5 text-[#b68d40]" />}
                  {isThirdPlaceStage && <MedalIcon rank={3} className="h-3.5 w-3.5 text-[#8f5b34]" />}
                  <span>{round.label}</span>
                </h5>
                <span className="text-[11px] font-semibold text-[#547792]">
                  {round.matches.length} {round.matches.length === 1 ? 'Match' : 'Matches'}
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[620px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-[10px] font-bold uppercase tracking-wider text-[#547792]">
                      <th className="py-2 pr-2">Match</th>
                      <th className="px-2 py-2">Teams</th>
                      <th className="px-2 py-2 text-center">Score</th>
                      <th className="px-2 py-2">Winner</th>
                      <th className="px-2 py-2 text-center">Status</th>
                      <th className="py-2 pl-2 text-right">Date &amp; Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {round.matches.map((match, idx) => {
                      const displayStatus = getMatchDisplayStatus(match);
                      const badge = getMatchStatusBadge(displayStatus);
                      const kickoff = formatMatchKickoff(match.scheduledAt);
                      const winner = resolveMatchWinnerTeam(match);
                      const { homeNameClass, awayNameClass, homeScoreClass, awayScoreClass } =
                        getFinishedMatchWeightClasses(match);
                      const showScore =
                        (displayStatus === 'LIVE' || displayStatus === 'FINISHED') &&
                        match.homeScore !== null &&
                        match.awayScore !== null;

                      return (
                        <tr key={match.id} className="transition hover:bg-slate-50/80">
                          <td className="whitespace-nowrap py-2.5 pr-2 font-extrabold text-[#547792]">
                            <Link
                              to={`/dashboard/matches/${match.id}`}
                              className="hover:text-[#213448] hover:underline"
                            >
                              {round.code} #{idx + 1}
                            </Link>
                          </td>
                          <td className="px-2 py-2.5">
                            <Link
                              to={`/dashboard/matches/${match.id}`}
                              className="flex items-center gap-2 text-[#213448] hover:text-[#547792]"
                            >
                              <TeamCrest team={match.homeTeam} size="xs" />
                              <span className={`truncate ${homeNameClass}`}>
                                {match.homeTeam?.name || 'TBD'}
                              </span>
                              <span className="text-[10px] font-semibold text-[#547792]">vs</span>
                              <TeamCrest team={match.awayTeam} size="xs" />
                              <span className={`truncate ${awayNameClass}`}>
                                {match.awayTeam?.name || 'TBD'}
                              </span>
                            </Link>
                          </td>
                          <td className="whitespace-nowrap px-2 py-2.5 text-center tabular-nums text-[#213448]">
                            {showScore ? (
                              <span className="inline-flex items-center gap-1">
                                <span className={homeScoreClass}>{match.homeScore}</span>
                                <span className="font-normal opacity-80">–</span>
                                <span className={awayScoreClass}>{match.awayScore}</span>
                              </span>
                            ) : (
                              '—'
                            )}
                          </td>
                          <td className="whitespace-nowrap px-2 py-2.5">
                            {winner ? (
                              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-extrabold text-emerald-800">
                                {winner.name}
                              </span>
                            ) : displayStatus === 'FINISHED' ? (
                              <span className="text-[11px] font-medium text-[#547792]">
                                Draw / Undecided
                              </span>
                            ) : (
                              <span className="text-[11px] text-slate-400">—</span>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-2 py-2.5 text-center">
                            <span
                              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold ${badge.lightClasses}`}
                            >
                              {badge.shortLabel}
                            </span>
                          </td>
                          <td className="whitespace-nowrap py-2.5 pl-2 text-right text-[11px] text-[#547792]">
                            {kickoff ? kickoff.full : 'TBD'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
