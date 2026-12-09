import { formatCompetitionDate } from '../../../utils/tournamentTheme';

export function PlayerStatsSection({
  tournament,
  theme,
  teams = [],
  players = [],
  loadingPlayers = false,
  playersError = '',
  onRetryPlayers,
}) {
  const dbTeamsCount = tournament._count?.teams ?? teams.length;
  const dbMatchesCount = tournament._count?.matches ?? 0;
  const maxClubs = tournament.teamCount || 0;
  const clubFillPct = maxClubs > 0 ? Math.min(100, Math.round((dbTeamsCount / maxClubs) * 100)) : 0;

  // Derived strictly from real database teams & confirmed tournament players
  const loadedTeamsCount = teams.length;
  const confirmedPlayersCount =
    Array.isArray(players) && players.length > 0
      ? players.length
      : teams.reduce((sum, t) => sum + (t.members?.length ?? t.rosterCount ?? 0), 0);
  const readyClubsCount = teams.filter(
    (t) => (t.rosterCount ?? t.members?.length ?? 0) >= (tournament.minPlayersPerTeam || 5)
  ).length;
  const captainsAssignedCount = teams.filter((t) =>
    (t.members || []).some((m) => m.role === 'CAPTAIN')
  ).length;
  const avgSquadSize =
    loadedTeamsCount > 0 ? (confirmedPlayersCount / loadedTeamsCount).toFixed(1) : null;

  return (
    <div className="space-y-6">
      {/* Official Competition Numbers (100% from GET /api/tournaments) */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
        <div className={`px-5 py-4 text-white ${theme.groupHeaderBg}`}>
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#94B4C1]">
            Official Competition Data
          </p>
          <h3 className="mt-0.5 text-base font-extrabold tracking-tight sm:text-lg">
            Tournament Overview Metrics
          </h3>
        </div>

        <div className="grid gap-4 p-5 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#547792]">
              Registered Clubs
            </p>
            <p className="mt-2 text-2xl font-extrabold text-[#213448]">
              {dbTeamsCount}
              <span className="text-sm font-semibold text-[#547792]"> / {maxClubs}</span>
            </p>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className={`h-full rounded-full ${theme.progressFill}`}
                style={{ width: `${clubFillPct}%` }}
              />
            </div>
            <p className="mt-1 text-[11px] text-[#547792]">{clubFillPct}% slot capacity filled</p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#547792]">
              Scheduled Matches
            </p>
            <p className="mt-2 text-2xl font-extrabold text-[#213448]">{dbMatchesCount}</p>
            <p className="mt-1 text-[11px] text-[#547792]">
              Recorded in database · {tournament.leagueLegs} league leg
              {tournament.leagueLegs > 1 ? 's' : ''}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#547792]">
              Squad Capacity Range
            </p>
            <p className="mt-2 text-2xl font-extrabold text-[#213448]">
              {tournament.minPlayersPerTeam}–{tournament.maxPlayersPerTeam}
            </p>
            <p className="mt-1 text-[11px] text-[#547792]">
              Allowed players per club ({tournament.campus})
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#547792]">
              Competition Format
            </p>
            <p className="mt-2 text-2xl font-extrabold text-[#213448]">{tournament.format}</p>
            <p className="mt-1 text-[11px] text-[#547792]">
              {tournament.format === 'GROUPS'
                ? `${tournament.groupCount || '—'} groups · Top ${tournament.qualifiersCount} qualify`
                : `Kickoff ${formatCompetitionDate(tournament.startDate)}`}
            </p>
          </div>
        </div>
      </section>

      {/* Loaded Roster Metrics (only shown when real rosters have been loaded) */}
      {loadedTeamsCount > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:p-6">
          <div className="border-b border-slate-100 pb-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#547792]">
              Loaded Squad Telemetry
            </p>
            <h4 className="mt-0.5 text-base font-extrabold text-[#213448]">
              Based on {loadedTeamsCount} Loaded Club Roster{loadedTeamsCount > 1 ? 's' : ''}
            </h4>
          </div>

          {playersError && (
            <div
              role="alert"
              className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700"
            >
              <span>{playersError}</span>
              {onRetryPlayers && (
                <button type="button" onClick={onRetryPlayers} className="font-bold underline">
                  Retry
                </button>
              )}
            </div>
          )}

          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#547792]">
                Participating Players
              </p>
              <p className="mt-1.5 text-xl font-extrabold text-[#213448]">
                {loadingPlayers ? '…' : confirmedPlayersCount}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#547792]">
                Average Squad Size
              </p>
              <p className="mt-1.5 text-xl font-extrabold text-[#213448]">{avgSquadSize}</p>
            </div>
            <div className="rounded-xl border border-slate-200 p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#547792]">
                Match-Ready Clubs
              </p>
              <p className="mt-1.5 text-xl font-extrabold text-[#213448]">
                {readyClubsCount} / {loadedTeamsCount}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#547792]">
                Captains Assigned
              </p>
              <p className="mt-1.5 text-xl font-extrabold text-[#213448]">
                {captainsAssignedCount} / {loadedTeamsCount}
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Match & Player Performance Statistics (Honest Unavailable State — Zero Fake Data!) */}
      <section className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center">
        <span className="inline-block rounded-full bg-[#EAE0CF] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#213448]">
          Match &amp; Player Performance Stats
        </span>
        <h4 className="mt-3 text-base font-extrabold text-[#213448]">
          Detailed Match Statistics Are Not Yet Available
        </h4>
        <p className="mx-auto mt-1.5 max-w-xl text-xs leading-relaxed text-[#547792]">
          Standings (points, wins, draws, losses, goal difference) and individual player leaderboards
          (goals, assists, yellow/red cards) require match result and match event data that is not
          currently exposed by the existing backend API. No placeholder or estimated figures are
          displayed.
        </p>
      </section>
    </div>
  );
}
