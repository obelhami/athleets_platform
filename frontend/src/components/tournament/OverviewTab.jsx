import { Button } from '../Button';
import { formatCompetitionDate, getStatusBadgeStyle } from '../../utils/tournamentTheme';
import { PlayerAvatar, TeamCrest } from './TournamentVisuals';

function getTeamCaptain(team) {
  return (team?.members || []).find((m) => m.role === 'CAPTAIN') || null;
}

export function OverviewTab({
  tournament,
  theme,
  teams,
  groups,
  isOrganizer,
  captainTeam,
  onSelectTab,
  onSelectTeamRoster,
  onOpenPlayer,
}) {
  const statusInfo = getStatusBadgeStyle(tournament.status);
  const readyTeamsCount = teams.filter(
    (t) => (t.rosterCount ?? t.members?.length ?? 0) >= (tournament.minPlayersPerTeam || 5)
  ).length;
  const totalLoadedPlayers = teams.reduce(
    (sum, t) => sum + (t.members?.length ?? t.rosterCount ?? 0),
    0
  );

  return (
    <div className="space-y-6">
      {/* Competition Key Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#547792]">
            Registered Clubs
          </p>
          <p className="mt-2 text-2xl font-extrabold tracking-tight text-[#213448]">
            {tournament._count?.teams ?? 0}
            <span className="text-base font-semibold text-[#547792]"> / {tournament.teamCount}</span>
          </p>
          <p className="mt-1 text-xs text-[#547792]">
            {teams.length} synced in workspace · {readyTeamsCount} match-ready
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#547792]">
            Squad Regulations
          </p>
          <p className="mt-2 text-2xl font-extrabold tracking-tight text-[#213448]">
            {tournament.minPlayersPerTeam}–{tournament.maxPlayersPerTeam}
          </p>
          <p className="mt-1 text-xs text-[#547792]">
            Players per club · {totalLoadedPlayers} players loaded
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#547792]">
            Competition Stage
          </p>
          <p className="mt-2 text-2xl font-extrabold tracking-tight text-[#213448]">
            {tournament.format === 'GROUPS'
              ? `${tournament.groupCount || groups.length || '—'} Groups`
              : `${tournament.leagueLegs} Leg${tournament.leagueLegs > 1 ? 's' : ''}`}
          </p>
          <p className="mt-1 text-xs text-[#547792]">
            {tournament.format === 'GROUPS'
              ? `Top ${tournament.qualifiersCount} advance (${tournament.bracketLegs} leg bracket)`
              : 'All clubs compete in round-robin league'}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#547792]">
            Transfer Window
          </p>
          <p className="mt-2 text-xl font-extrabold tracking-tight text-[#213448]">
            {tournament.activeMarketType
              ? tournament.activeMarketType.replace('_', ' ')
              : tournament.status === 'REGISTRATION'
                ? 'Initial Registration'
                : 'Closed'}
          </p>
          <p className="mt-1 text-xs text-[#547792]">
            {tournament.marketClosesAt
              ? `Closes ${formatCompetitionDate(tournament.marketClosesAt)}`
              : `Kickoff ${formatCompetitionDate(tournament.startDate)}`}
          </p>
        </div>
      </div>

      {/* Format Rules & Officials */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#547792]">
                Competition Dossier
              </p>
              <h3 className="mt-0.5 text-lg font-extrabold tracking-tight text-[#213448]">
                Format &amp; Matchday Regulations
              </h3>
            </div>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${statusInfo.lightClasses}`}
            >
              {statusInfo.label}
            </span>
          </div>

          <dl className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3.5">
              <dt className="text-[11px] font-semibold uppercase tracking-wider text-[#547792]">
                Competition Structure
              </dt>
              <dd className="mt-1 text-sm font-bold text-[#213448]">
                {tournament.format} ({theme.competitionLabel})
              </dd>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3.5">
              <dt className="text-[11px] font-semibold uppercase tracking-wider text-[#547792]">
                Host Campus
              </dt>
              <dd className="mt-1 text-sm font-bold text-[#213448]">{tournament.campus}</dd>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3.5">
              <dt className="text-[11px] font-semibold uppercase tracking-wider text-[#547792]">
                Kickoff Date
              </dt>
              <dd className="mt-1 text-sm font-bold text-[#213448]">
                {formatCompetitionDate(tournament.startDate)}
              </dd>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3.5">
              <dt className="text-[11px] font-semibold uppercase tracking-wider text-[#547792]">
                League Legs
              </dt>
              <dd className="mt-1 text-sm font-bold text-[#213448]">
                {tournament.leagueLegs === 2 ? '2 Legs (Home & Away)' : '1 Leg (Single Round)'}
              </dd>
            </div>
            {tournament.format === 'GROUPS' && (
              <>
                <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3.5">
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-[#547792]">
                    Group Stage
                  </dt>
                  <dd className="mt-1 text-sm font-bold text-[#213448]">
                    {tournament.groupCount ?? '—'} Groups Configured
                  </dd>
                </div>
                <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3.5">
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-[#547792]">
                    Knockout Progression
                  </dt>
                  <dd className="mt-1 text-sm font-bold text-[#213448]">
                    Top {tournament.qualifiersCount} Qualify · {tournament.bracketLegs} Bracket Leg
                    {tournament.bracketLegs > 1 ? 's' : ''}
                  </dd>
                </div>
              </>
            )}
          </dl>
        </div>

        <div className="flex min-w-0 flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:p-6 lg:col-span-5">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#547792]">
              Governance &amp; Actions
            </p>
            <h3 className="mt-0.5 text-lg font-extrabold tracking-tight text-[#213448]">
              Competition Coordinator
            </h3>

            <div className="mt-4 rounded-xl border border-[#94B4C1]/40 bg-[#EAE0CF]/30 p-4">
              <p className="text-sm font-extrabold text-[#213448]">
                {tournament.bds
                  ? `${tournament.bds.firstName} ${tournament.bds.lastName}`
                  : 'Assigned BDS Coordinator'}
              </p>
              <p className="mt-0.5 break-all text-xs text-[#547792]">
                {tournament.bds?.email || '—'}
              </p>
              <p className="mt-2 text-[11px] font-semibold text-[#213448]">
                {tournament.campus} Bureau des Sports
              </p>
            </div>
          </div>

          <div className="mt-5 space-y-2 border-t border-slate-100 pt-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#547792]">
              Quick Access
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              <Button size="sm" onClick={() => onSelectTab('teams')}>
                Browse Clubs
              </Button>
              <Button size="sm" variant="outline" onClick={() => onSelectTab('players')}>
                Squad Directory
              </Button>
              {isOrganizer && (
                <>
                  <Button size="sm" variant="secondary" onClick={() => onSelectTab('groups')}>
                    Groups &amp; Draw
                  </Button>
                  <Button size="sm" variant="cream" onClick={() => onSelectTab('management')}>
                    Management Hub
                  </Button>
                </>
              )}
              {!isOrganizer && captainTeam && (
                <Button
                  size="sm"
                  variant="cream"
                  className="sm:col-span-2"
                  onClick={() => onSelectTab('management')}
                >
                  Manage My Team ({captainTeam.name})
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Participating Clubs Snapshot */}
      {teams.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#547792]">
                Competition Lineup
              </p>
              <h3 className="mt-0.5 text-lg font-extrabold tracking-tight text-[#213448]">
                Participating Clubs ({teams.length})
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onSelectTab('teams')}
              className="text-xs font-bold text-[#547792] transition hover:text-[#213448]"
            >
              View all clubs &rarr;
            </button>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {teams.slice(0, 6).map((team) => {
              const captain = getTeamCaptain(team);
              const count = team.rosterCount ?? team.members?.length ?? 0;
              return (
                <div
                  key={team.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/50 p-3.5 transition hover:border-[#94B4C1] hover:bg-white"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <TeamCrest team={team} size="sm" />
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => onSelectTeamRoster(team.id)}
                        className="block max-w-full truncate text-left text-sm font-bold text-[#213448] hover:text-[#547792]"
                      >
                        {team.name}
                      </button>
                      {captain?.user ? (
                        <button
                          type="button"
                          onClick={() =>
                            onOpenPlayer({
                              user: captain.user,
                              role: 'CAPTAIN',
                              teamName: team.name,
                              joinedAt: captain.joinedAt,
                            })
                          }
                          className="mt-0.5 flex items-center gap-1.5 text-xs text-[#547792] hover:text-[#213448]"
                        >
                          <PlayerAvatar player={captain.user} size="xs" />
                          <span className="truncate">
                            C: {captain.user.firstName} {captain.user.lastName}
                          </span>
                        </button>
                      ) : (
                        <p className="mt-0.5 text-xs text-[#547792]">No captain assigned</p>
                      )}
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full bg-[#EAE0CF] px-2.5 py-0.5 text-[11px] font-bold text-[#213448]">
                    {count}/{tournament.maxPlayersPerTeam}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
