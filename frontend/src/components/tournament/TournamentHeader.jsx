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
  loadedPlayersCount,
  captainTeam,
  isOrganizer,
  canManageLifecycle = false,
  updatingStatus = false,
  onTransitionStatus,
}) {
  const statusInfo = getStatusBadgeStyle(tournament.status);
  const nextLifecycleAction = canManageLifecycle ? getNextLifecycleAction(tournament.status) : null;
  const seasonLabel = deriveSeasonLabel(tournament.startDate);
  const dbTeamCount = tournament._count?.teams ?? loadedTeamsCount;
  const teamFillPercent = tournament.teamCount
    ? Math.min(100, Math.round((dbTeamCount / tournament.teamCount) * 100))
    : 0;

  return (
    <>
      <section className="w-full bg-white">
        {/* Full-Width Competition Hero */}
        <div className="relative w-full bg-[#213448] px-4 pb-6 pt-5 text-white sm:px-6 sm:pb-7 sm:pt-6 lg:px-10 xl:px-12">
          <div className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${theme.heroAccentBar}`} />

          <div className="relative space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-xs font-medium text-[#94B4C1]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#EAE0CF]" />
                {tournament.campus} Campus
              </span>

            <div className="flex flex-wrap items-center gap-2">
              {captainTeam && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#EAE0CF]/50 bg-[#EAE0CF] px-3 py-1 text-[11px] font-extrabold text-[#213448]">
                  Captain · {captainTeam.name}
                </span>
              )}
              {canManageLifecycle && nextLifecycleAction && onTransitionStatus && (
                <button
                  type="button"
                  disabled={updatingStatus}
                  onClick={() => onTransitionStatus(nextLifecycleAction)}
                  className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-extrabold shadow-xs transition disabled:opacity-60 cursor-pointer ${nextLifecycleAction.buttonClasses}`}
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
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/20 disabled:opacity-60"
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

          {/* Competition Identity Block */}
          <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex min-w-0 items-start gap-3 sm:items-center sm:gap-4">
              <div className="shrink-0 rounded-2xl border border-white/15 bg-white/5 p-1.5 shadow-lg">
                <CompetitionCrest themeId={theme.id} className="h-11 w-11 sm:h-16 sm:w-16" />
              </div>

              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider sm:text-[11px] ${theme.badgeClasses}`}
                  >
                    {theme.competitionLabel}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold sm:text-[11px] ${statusInfo.classes}`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${statusInfo.dot}`} />
                    {statusInfo.label}
                  </span>
                  {tournament.activeMarketType && (
                    <span className="inline-flex items-center rounded-full border border-amber-300/60 bg-amber-400/20 px-2.5 py-0.5 text-[10px] font-semibold text-amber-100 sm:text-[11px]">
                      {tournament.activeMarketType.replace('_', ' ')} Open
                    </span>
                  )}
                </div>

                <h2 className="break-words text-xl font-extrabold tracking-tight text-white sm:text-3xl">
                  {tournament.name}
                </h2>

                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#94B4C1] sm:gap-x-3">
                  <span className="font-semibold text-[#EAE0CF]">{tournament.campus} Campus</span>
                  <span aria-hidden="true">&bull;</span>
                  <span>{theme.subtitle}</span>
                  {seasonLabel && (
                    <>
                      <span aria-hidden="true">&bull;</span>
                      <span>{seasonLabel}</span>
                    </>
                  )}
                  <span aria-hidden="true">&bull;</span>
                  <span>Kickoff {formatCompetitionDate(tournament.startDate)}</span>
                </div>
              </div>
            </div>

            {/* Compact Broadcast Stat Strip */}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-2.5 xl:w-auto xl:shrink-0 xl:grid-cols-2 2xl:grid-cols-4">
              <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 backdrop-blur-xs">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#94B4C1]">
                  Clubs
                </p>
                <p className="mt-0.5 text-base font-extrabold text-white">
                  {dbTeamCount}
                  <span className="text-xs font-medium text-[#94B4C1]"> / {tournament.teamCount}</span>
                </p>
                <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-white/15">
                  <div
                    className={`h-full rounded-full ${theme.progressFill}`}
                    style={{ width: `${teamFillPercent}%` }}
                  />
                </div>
              </div>

              <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 backdrop-blur-xs">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#94B4C1]">
                  Squad Limit
                </p>
                <p className="mt-0.5 text-base font-extrabold text-white">
                  {tournament.minPlayersPerTeam}–{tournament.maxPlayersPerTeam}
                </p>
                <p className="mt-0.5 text-[10px] text-[#94B4C1]">
                  {loadedPlayersCount} loaded
                </p>
              </div>

              <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 backdrop-blur-xs">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#94B4C1]">
                  Format
                </p>
                <p className="mt-0.5 text-base font-extrabold text-[#EAE0CF]">
                  {tournament.format === 'LIGA' ? 'LEAGUE' : tournament.format}
                </p>
                <p className="mt-0.5 text-[10px] text-[#94B4C1]">
                  {tournament.format === 'GROUPS'
                    ? `${tournament.groupCount || 0} groups`
                    : `Single League · ${tournament.leagueLegs} leg${tournament.leagueLegs > 1 ? 's' : ''}`}
                </p>
              </div>

              <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 backdrop-blur-xs">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#94B4C1]">
                  Matches
                </p>
                <p className="mt-0.5 text-base font-extrabold text-white">
                  {tournament._count?.matches ?? 0}
                </p>
                <p className="mt-0.5 text-[10px] text-[#94B4C1]">
                  {isOrganizer ? 'Official' : 'Scheduled'}
                </p>
              </div>
            </div>
          </div>
          </div>
        </div>
      </section>

      {/* Sticky Full-Width Competition Navigation Bar */}
      <nav
        aria-label="Tournament sections"
        className="sticky top-14 z-20 w-full border-b border-slate-200 bg-white/95 px-3.5 py-2.5 shadow-2xs backdrop-blur-md sm:px-6 lg:px-10 xl:px-12"
      >
        <div
          role="tablist"
          className="flex items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onSelectTab(tab.id)}
                className={`inline-flex min-h-[40px] shrink-0 items-center gap-2 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-bold tracking-tight transition sm:px-4 sm:text-sm ${
                  active
                    ? theme.activeTabClasses
                    : 'text-[#547792] hover:bg-white hover:text-[#213448]'
                }`}
              >
                <span>{tab.label}</span>
                {tab.badge !== undefined && tab.badge !== null && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                      active
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-200/80 text-[#213448]'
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
