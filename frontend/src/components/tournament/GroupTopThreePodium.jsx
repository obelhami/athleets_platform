import { TeamCrest } from './TournamentVisuals';

function TrophyMiniIcon({ className = 'h-4 w-4' }) {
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

function MedalMiniIcon({ rank, className = 'h-4 w-4' }) {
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

const GROUP_TIERS = {
  1: {
    label: '1st Place',
    orderClass: 'md:order-2',
    cardClasses:
      'border-[#d4af6a]/70 bg-gradient-to-b from-[#1e2c3e] via-[#172434] to-[#111c29] text-white shadow-md ring-1 ring-[#f6dfa8]/30 md:-mt-2.5',
    topBar: 'from-[#b68d40] via-[#fff1cc] to-[#d4af6a]',
    iconWrap: 'border-[#f6dfa8]/50 bg-[#d4af6a]/20 text-[#f6dfa8]',
    rankPill: 'border-[#f6dfa8]/60 bg-[#3a2d12]/80 text-[#f6dfa8]',
    pointsPill: 'border-[#f6dfa8]/40 bg-[#d4af6a]/20 text-[#fff1cc]',
    statBox: 'border-white/10 bg-white/5 text-white',
    statLabel: 'text-[#94B4C1]',
    teamText: 'text-white hover:text-[#f6dfa8]',
  },
  2: {
    label: '2nd Place',
    orderClass: 'md:order-1',
    cardClasses:
      'border-slate-300/80 bg-gradient-to-b from-white via-slate-50 to-slate-100/80 text-[#213448] shadow-xs',
    topBar: 'from-slate-400 via-slate-200 to-slate-400',
    iconWrap: 'border-slate-300 bg-slate-200/70 text-slate-700',
    rankPill: 'border-slate-300 bg-slate-200/80 text-slate-800',
    pointsPill: 'border-slate-300 bg-[#213448] text-[#EAE0CF]',
    statBox: 'border-slate-200/90 bg-white text-[#213448]',
    statLabel: 'text-[#547792]',
    teamText: 'text-[#213448] hover:text-[#547792]',
  },
  3: {
    label: '3rd Place',
    orderClass: 'md:order-3',
    cardClasses:
      'border-[#c48f65]/60 bg-gradient-to-b from-white via-[#fdf8f4] to-[#f7ede4]/85 text-[#213448] shadow-xs',
    topBar: 'from-[#8f5b34] via-[#d9a679] to-[#a66b3f]',
    iconWrap: 'border-[#d4a373]/70 bg-[#f5e3d3] text-[#8f5b34]',
    rankPill: 'border-[#d4a373]/70 bg-[#f5e3d3] text-[#7c471e]',
    pointsPill: 'border-[#c48f65]/50 bg-[#213448] text-[#EAE0CF]',
    statBox: 'border-[#e6d5c7] bg-white text-[#213448]',
    statLabel: 'text-[#547792]',
    teamText: 'text-[#213448] hover:text-[#547792]',
  },
};

/**
 * Compact per-group Top 3 Podium derived strictly from real computed group standings.
 * Preserves qualification indicators separately from 1st/2nd/3rd medal styling.
 */
export function GroupTopThreePodium({
  groupName,
  standings = [],
  finishedCount = 0,
  totalMatches = 0,
  isGroupComplete = false,
  qualifiersPerGroup = 0,
  myTeamId = '',
  onSelectTeam,
}) {
  const topThree = standings.slice(0, 3);

  return (
    <div
      data-testid={`group-podium-${groupName.toLowerCase().replace(/\s+/g, '-')}`}
      data-group-status={finishedCount === 0 ? 'NOT_STARTED' : isGroupComplete ? 'FINAL' : 'CURRENT'}
      className="rounded-2xl border border-slate-200 bg-gradient-to-b from-slate-50/90 to-white p-4 shadow-2xs sm:p-5"
    >
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[10px] font-extrabold uppercase tracking-widest text-[#547792]">
            {groupName} · Top 3 Podium
          </p>
          <h4 className="text-sm font-black tracking-tight text-[#213448] sm:text-base">
            {groupName} Leading Clubs
          </h4>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${
              finishedCount === 0
                ? 'border-slate-200 bg-white text-[#547792]'
                : isGroupComplete
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-[#94B4C1]/60 bg-[#EAE0CF]/50 text-[#213448]'
            }`}
          >
            {finishedCount === 0
              ? 'No Matches Played'
              : isGroupComplete
                ? 'Final Group Standings'
                : 'Current Group Standings'}
          </span>
          {totalMatches > 0 && (
            <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[10px] font-bold text-[#547792]">
              {finishedCount}/{totalMatches} FT
            </span>
          )}
        </div>
      </div>

      {finishedCount === 0 || topThree.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#94B4C1]/70 bg-white px-4 py-5 text-center text-xs text-[#547792]">
          {standings.length === 0
            ? `No clubs assigned to ${groupName} yet.`
            : `No completed matches in ${groupName} yet. Top 3 rankings will appear once official group matches finish.`}
        </div>
      ) : (
        <div
          className={`grid grid-cols-1 gap-3 md:items-end ${
            topThree.length === 1
              ? 'mx-auto max-w-sm'
              : topThree.length === 2
                ? 'mx-auto max-w-2xl md:grid-cols-2'
                : 'md:grid-cols-3 md:pt-2.5'
          }`}
        >
          {topThree.map((row, idx) => {
            const rank = idx + 1;
            const tier = GROUP_TIERS[rank];
            const isQualified = qualifiersPerGroup > 0 && rank <= qualifiersPerGroup;
            const isMine = Boolean(myTeamId && row.teamId === myTeamId);
            const gdStr = row.goalDifference > 0 ? `+${row.goalDifference}` : `${row.goalDifference}`;

            return (
              <article
                key={row.teamId}
                data-testid={`group-podium-rank-${rank}`}
                className={`relative flex min-w-0 flex-col overflow-hidden rounded-xl border ${tier.orderClass} ${tier.cardClasses}`}
              >
                <div className={`h-1 w-full bg-gradient-to-r ${tier.topBar}`} />
                <div className="flex flex-1 flex-col p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wider ${tier.rankPill}`}
                    >
                      {tier.label}
                    </span>

                    {isQualified && (
                      <span
                        className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wider ${
                          isGroupComplete
                            ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-300'
                            : 'border-emerald-300 bg-emerald-50 text-emerald-800'
                        }`}
                      >
                        {isGroupComplete ? 'Qualified' : 'Qualifying Spot'}
                      </span>
                    )}
                  </div>

                  <div className="mt-3 flex items-center gap-2.5">
                    <div
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${tier.iconWrap}`}
                    >
                      {rank === 1 ? <TrophyMiniIcon /> : <MedalMiniIcon rank={rank} />}
                    </div>
                    <TeamCrest team={row.team} size="sm" />
                    <div className="min-w-0 flex-1">
                      {onSelectTeam ? (
                        <button
                          type="button"
                          onClick={() => onSelectTeam(row.teamId)}
                          className={`block max-w-full truncate text-left text-sm font-black tracking-tight transition ${tier.teamText}`}
                        >
                          {row.team?.name || 'Club'}
                        </button>
                      ) : (
                        <p className="truncate text-sm font-black tracking-tight">
                          {row.team?.name || 'Club'}
                        </p>
                      )}
                      {isMine && (
                        <span className="mt-0.5 inline-block rounded bg-[#EAE0CF] px-1.5 py-0.5 text-[9px] font-extrabold uppercase text-[#213448]">
                          My Club
                        </span>
                      )}
                    </div>
                    <div
                      className={`shrink-0 rounded-lg border px-2.5 py-1 text-center ${tier.pointsPill}`}
                    >
                      <span className="text-sm font-black tabular-nums">{row.points}</span>
                      <span className="ml-0.5 text-[9px] font-bold uppercase opacity-80">pts</span>
                    </div>
                  </div>

                  <dl className="mt-3 grid grid-cols-4 gap-1 text-center">
                    {[
                      { label: 'P', val: row.played },
                      { label: 'W', val: row.won },
                      { label: 'D', val: row.drawn },
                      { label: 'L', val: row.lost },
                      { label: 'GF', val: row.goalsFor },
                      { label: 'GA', val: row.goalsAgainst },
                      { label: 'GD', val: gdStr },
                      { label: 'PTS', val: row.points },
                    ].map((s) => (
                      <div key={s.label} className={`rounded-md border px-1 py-1 ${tier.statBox}`}>
                        <dt className={`text-[8px] font-bold uppercase tracking-wider ${tier.statLabel}`}>
                          {s.label}
                        </dt>
                        <dd className="text-[11px] font-extrabold tabular-nums">{s.val}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
