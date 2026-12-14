import { useMemo, useState } from 'react';
import { formatCompetitionDate, getStatusBadgeStyle } from '../../utils/tournamentTheme';
import { MatchdaySection } from './MatchdaySection';
import { TournamentLifecyclePanel } from './TournamentLifecyclePanel';
import { TournamentMarketBanner } from './TournamentMarketBanner';
import { TeamCrest } from './TournamentVisuals';

function getTeamCaptain(team) {
  return (team?.members || []).find((m) => m.role === 'CAPTAIN') || null;
}

export function OverviewTab({
  tournament,
  theme,
  teams = [],
  groups = [],
  matches = [],
  loadingMatches = false,
  canManageLifecycle = false,
  updatingStatus = false,
  onTransitionStatus,
  captainTeam = null,
  onSelectTab,
  onSelectTeamRoster,
}) {
  const isLeague = tournament.format === 'LIGA';
  const statusInfo = getStatusBadgeStyle(tournament.status);
  const [expandedGroupId, setExpandedGroupId] = useState(null);

  const dbTeamsCount = tournament._count?.teams ?? teams.length;
  const totalPlayers = useMemo(() => {
    const unique = new Set();
    let countSum = 0;
    for (const t of teams) {
      if (Array.isArray(t.members) && t.members.length > 0) {
        for (const m of t.members) {
          const uid = m.user?.id || m.userId;
          if (uid) unique.add(uid);
        }
      } else {
        countSum += t.rosterCount ?? 0;
      }
    }
    return unique.size > 0 ? unique.size : countSum;
  }, [teams]);

  const progress = useMemo(() => {
    const activeMatches = (matches || []).filter((m) => m.status !== 'CANCELLED');
    const finishedMatches = activeMatches.filter((m) => m.status === 'FINISHED').length;
    if (activeMatches.length > 0) {
      const pct = Math.round((finishedMatches / activeMatches.length) * 100);
      return {
        label: `${finishedMatches} of ${activeMatches.length} matches completed`,
        pct,
      };
    }
    const stagePctMap = {
      REGISTRATION: 25,
      READY_TO_START: 50,
      ONGOING: 75,
      COMPLETED: 100,
    };
    return {
      label: `${statusInfo.label} stage`,
      pct: stagePctMap[tournament.status] ?? 0,
    };
  }, [matches, tournament.status, statusInfo.label]);

  const sortedGroups = useMemo(
    () =>
      [...(groups || [])].sort((a, b) =>
        (a?.name || '').localeCompare(b?.name || '', undefined, { numeric: true })
      ),
    [groups]
  );

  return (
    <div className="space-y-6">
      <TournamentLifecyclePanel
        tournament={tournament}
        canManageLifecycle={canManageLifecycle}
        updatingStatus={updatingStatus}
        onTransitionStatus={onTransitionStatus}
      />

      <TournamentMarketBanner
        tournament={tournament}
        canManage={canManageLifecycle}
        enabled={Boolean(tournament?.id)}
      />

      <MatchdaySection
        matches={matches}
        loadingMatches={loadingMatches}
        isLeague={isLeague}
        myTeamId={captainTeam?.id || ''}
        onViewAllMatches={() => onSelectTab?.('matches')}
      />

      {/* Focused Tournament Introduction */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 max-w-2xl space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-lg font-bold tracking-tight text-[#213448] sm:text-xl">
                {tournament.name}
              </h3>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusInfo.lightClasses}`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${statusInfo.dot}`} />
                {statusInfo.label}
              </span>
            </div>

            {tournament.description ? (
              <p className="text-sm leading-relaxed text-[#547792]">{tournament.description}</p>
            ) : (
              <p className="text-sm leading-relaxed text-[#547792]">
                {isLeague
                  ? `${tournament.campus} single-division football league (${tournament.leagueLegs} leg${tournament.leagueLegs > 1 ? 's' : ''}).`
                  : `${tournament.campus} group-stage competition with ${tournament.groupCount || sortedGroups.length} groups and knockout rounds.`}
              </p>
            )}
          </div>

          {/* Competition Progress Indicator */}
          <div className="w-full shrink-0 rounded-xl border border-slate-200/80 bg-[#F7F9FB] p-4 lg:w-72">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[#213448]">Competition Progress</span>
              <span className="font-bold text-[#213448]">{progress.pct}%</span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full rounded-full bg-[#213448] transition-all duration-300"
                style={{ width: `${progress.pct}%` }}
              />
            </div>
            <p className="mt-1.5 text-[11px] text-[#547792]">{progress.label}</p>
          </div>
        </div>

        {/* Clean Essential Facts Row */}
        <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-slate-100 pt-5 text-sm sm:grid-cols-3 lg:grid-cols-6">
          <div>
            <dt className="text-xs text-[#547792]">Format</dt>
            <dd className="mt-0.5 font-semibold text-[#213448]">
              {isLeague ? 'League' : 'Groups + Knockouts'}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#547792]">Start Date</dt>
            <dd className="mt-0.5 font-semibold text-[#213448]">
              {formatCompetitionDate(tournament.startDate)}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#547792]">Teams</dt>
            <dd className="mt-0.5 font-semibold text-[#213448]">
              {dbTeamsCount} / {tournament.teamCount}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#547792]">Players</dt>
            <dd className="mt-0.5 font-semibold text-[#213448]">{totalPlayers}</dd>
          </div>
          {!isLeague && (
            <div>
              <dt className="text-xs text-[#547792]">Groups</dt>
              <dd className="mt-0.5 font-semibold text-[#213448]">
                {tournament.groupCount || sortedGroups.length}
              </dd>
            </div>
          )}
          <div>
            <dt className="text-xs text-[#547792]">
              {tournament.endDate ? 'End Date' : tournament.marketClosesAt ? 'Market Closes' : 'Squad Size'}
            </dt>
            <dd className="mt-0.5 font-semibold text-[#213448]">
              {tournament.endDate
                ? formatCompetitionDate(tournament.endDate)
                : tournament.marketClosesAt
                  ? formatCompetitionDate(tournament.marketClosesAt)
                  : `${tournament.minPlayersPerTeam}–${tournament.maxPlayersPerTeam} players`}
            </dd>
          </div>
        </dl>
      </section>

      {/* Group Tournaments: Clean Summary of Groups & Participating Teams */}
      {!isLeague ? (
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
            <div>
              <h3 className="text-base font-bold text-[#213448]">Groups Summary</h3>
              <p className="mt-0.5 text-xs text-[#547792]">
                Top {tournament.qualifiersCount} teams per group advance to Knockouts.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
              <button
                type="button"
                onClick={() => onSelectTab('groups')}
                className="cursor-pointer text-[#547792] transition-colors hover:text-[#213448]"
              >
                Explore Groups &rarr;
              </button>
              <button
                type="button"
                onClick={() => onSelectTab('standings')}
                className="cursor-pointer text-[#213448] transition-colors hover:text-[#547792]"
              >
                View Standings &rarr;
              </button>
            </div>
          </div>

          {sortedGroups.length === 0 ? (
            <p className="mt-4 text-sm text-[#547792]">No groups created yet.</p>
          ) : (
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {sortedGroups.map((group) => {
                const groupTeams = (group.teams || [])
                  .map((gt) => teams.find((t) => t.id === gt.id) || gt)
                  .filter((t) => t.groupId === undefined || t.groupId === group.id);
                const isCollapsed = expandedGroupId && expandedGroupId !== group.id;

                return (
                  <div
                    key={group.id}
                    className="rounded-xl border border-slate-200/80 bg-[#F7F9FB]/50 p-4 transition-colors hover:border-[#94B4C1]"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedGroupId((prev) => (prev === group.id ? null : group.id))
                      }
                      className="flex w-full cursor-pointer items-center justify-between gap-2 text-left"
                    >
                      <span className="text-sm font-bold text-[#213448]">{group.name}</span>
                      <span className="text-xs font-medium text-[#547792]">
                        {groupTeams.length} {groupTeams.length === 1 ? 'team' : 'teams'}
                      </span>
                    </button>

                    {!isCollapsed && (
                      <ul className="mt-3 space-y-2 border-t border-slate-200/70 pt-3">
                        {groupTeams.length === 0 ? (
                          <li className="text-xs text-[#547792]">No teams assigned yet</li>
                        ) : (
                          groupTeams.map((team) => (
                            <li key={team.id}>
                              <button
                                type="button"
                                onClick={() => onSelectTeamRoster(team.id)}
                                className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-1.5 py-1 text-left transition-colors hover:bg-white"
                              >
                                <TeamCrest team={team} size="sm" />
                                <span className="truncate text-xs font-semibold text-[#213448]">
                                  {team.name}
                                </span>
                              </button>
                            </li>
                          ))
                        )}
                      </ul>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      ) : (
        /* League Tournaments: Simple Summary of Participating Teams (No standings table!) */
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
            <div>
              <h3 className="text-base font-bold text-[#213448]">
                Participating Teams ({teams.length} / {tournament.teamCount})
              </h3>
              <p className="mt-0.5 text-xs text-[#547792]">
                All clubs compete in one {tournament.leagueLegs === 2 ? 'home & away' : 'single-leg'} league.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
              <button
                type="button"
                onClick={() => onSelectTab('teams')}
                className="cursor-pointer text-[#547792] transition-colors hover:text-[#213448]"
              >
                All Teams &rarr;
              </button>
              <button
                type="button"
                onClick={() => onSelectTab('standings')}
                className="cursor-pointer text-[#213448] transition-colors hover:text-[#547792]"
              >
                View Standings &rarr;
              </button>
            </div>
          </div>

          {teams.length === 0 ? (
            <p className="mt-4 text-sm text-[#547792]">No teams registered yet.</p>
          ) : (
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {teams.map((team) => {
                const captain = getTeamCaptain(team);
                const count = team.rosterCount ?? team.members?.length ?? 0;
                return (
                  <button
                    key={team.id}
                    type="button"
                    onClick={() => onSelectTeamRoster(team.id)}
                    className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-[#F7F9FB]/60 p-3 text-left transition-colors hover:border-[#94B4C1] hover:bg-white"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <TeamCrest team={team} size="sm" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#213448]">{team.name}</p>
                        <p className="truncate text-xs text-[#547792]">
                          {captain?.user
                            ? `Captain: ${captain.user.firstName} ${captain.user.lastName}`
                            : 'No captain assigned'}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 text-xs font-semibold text-[#547792]">
                      {count} players
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
