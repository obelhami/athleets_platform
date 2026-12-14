import {
  deriveSeasonLabel,
  formatCompetitionDate,
  getStatusBadgeStyle,
} from '../../utils/tournamentTheme';
import { getNextLifecycleAction, LifecycleActionIcon } from './TournamentLifecyclePanel';
import { CompetitionCrest } from './TournamentVisuals';
import { TournamentSelect } from './selectors/TournamentSelect';

export function TournamentHeader({
  tournament,
  allTournaments = [],
  onSwitchTournament,
  theme,
  tabs,
  activeTab,
  onSelectTab,
  onRefresh,
  refreshing,
  loadedTeamsCount,
  captainTeam,
  canManageLifecycle = false,
  updatingStatus = false,
  onTransitionStatus,
}) {
  const statusInfo = getStatusBadgeStyle(tournament.status);
  const nextLifecycleAction = canManageLifecycle ? getNextLifecycleAction(tournament.status) : null;
  const seasonLabel = deriveSeasonLabel(tournament.startDate);
  const dbTeamCount = tournament._count?.teams ?? loadedTeamsCount;

  const metaParts = [
    `${tournament.campus} Campus`,
    tournament.format === 'GROUPS'
      ? `${tournament.groupCount || 0} Groups · Top ${tournament.qualifiersCount} advance`
      : `Single League · ${tournament.leagueLegs} Leg${tournament.leagueLegs > 1 ? 's' : ''}`,
    `${dbTeamCount}/${tournament.teamCount} clubs`,
    `${tournament.minPlayersPerTeam}–${tournament.maxPlayersPerTeam} squad`,
    `${tournament._count?.matches ?? 0} matches`,
    `Kickoff ${formatCompetitionDate(tournament.startDate)}`,
    seasonLabel,
  ].filter(Boolean);

  return (
    <>
      <section className="w-full bg-[#213448] px-4 py-6 text-white sm:px-6 lg:px-10 xl:px-12">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 items-start gap-3.5 sm:items-center">
            <CompetitionCrest themeId={theme.id} className="h-11 w-11 shrink-0 sm:h-12 sm:w-12" />

            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="break-words text-xl font-bold tracking-tight text-white sm:text-2xl">
                  {tournament.name}
                </h2>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusInfo.classes}`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${statusInfo.dot}`} />
                  {statusInfo.label}
                </span>
                {captainTeam && (
                  <span className="inline-flex items-center rounded-full bg-[#EAE0CF] px-2.5 py-0.5 text-[11px] font-semibold text-[#213448]">
                    Captain · {captainTeam.name}
                  </span>
                )}
              </div>

              <p className="text-xs text-[#94B4C1] sm:text-sm">
                {metaParts.join(' · ')}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
            {canManageLifecycle && nextLifecycleAction && onTransitionStatus && (
              <button
                type="button"
                disabled={updatingStatus}
                onClick={() => onTransitionStatus(nextLifecycleAction)}
                className={`inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition disabled:opacity-60 ${nextLifecycleAction.buttonClasses}`}
              >
                {updatingStatus ? (
                  <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
                ) : (
                  <LifecycleActionIcon kind={nextLifecycleAction.iconKind} className="h-3.5 w-3.5" />
                )}
                <span>{updatingStatus ? 'Updating...' : nextLifecycleAction.label}</span>
              </button>
            )}

            {allTournaments.length > 1 && onSwitchTournament && (
              <TournamentSelect
                compact
                tournaments={allTournaments}
                value={tournament.id}
                onChange={(nextId) => {
                  if (nextId && nextId !== tournament.id) {
                    onSwitchTournament(nextId);
                  }
                }}
              />
            )}

            <button
              type="button"
              onClick={onRefresh}
              disabled={refreshing}
              className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/15 disabled:opacity-60"
            >
              <svg
                className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`}
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                />
              </svg>
              <span>{refreshing ? 'Syncing...' : 'Refresh'}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Sticky Competition Navigation Bar */}
      <nav
        aria-label="Tournament sections"
        className="sticky top-14 z-20 w-full border-b border-slate-200/80 bg-white/95 px-3.5 py-2 backdrop-blur-md sm:px-6 lg:px-10 xl:px-12"
      >
        <div
          role="tablist"
          className="flex items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={(e) => {
                  e.currentTarget.scrollIntoView({
                    behavior: 'smooth',
                    inline: 'center',
                    block: 'nearest',
                  });
                  onSelectTab(tab.id);
                }}
                className={`inline-flex min-h-[38px] shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-xl px-3.5 py-1.5 text-xs font-semibold transition sm:text-sm ${
                  active
                    ? 'bg-[#213448] text-white'
                    : 'text-[#547792] hover:bg-slate-100 hover:text-[#213448]'
                }`}
              >
                <span>{tab.label}</span>
                {tab.badge !== undefined && tab.badge !== null && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                      active
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-100 text-[#547792]'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
