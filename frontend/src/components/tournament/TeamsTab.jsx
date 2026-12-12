import { useMemo, useState } from 'react';
import { Button } from '../Button';
import { Input } from '../Input';
import {
  canAssignCaptain,
  canCreateGroups,
  canCreateTeams,
  isTeamCaptainForUser,
} from '../../utils/permissions';
import { PlayerAvatar, TeamCrest } from './TournamentVisuals';
import { FootballPlayerCard } from './FootballPlayerCard';
import { PlayerSelect } from './selectors/PlayerSelect';

function getTeamCaptainMember(team) {
  return (team?.members || []).find((m) => m.role === 'CAPTAIN') || null;
}

export function TeamsTab({
  tournament,
  theme,
  user,
  teams,
  loadingTeams = false,
  teamsError = '',
  onRetryTeams,
  resolveGroupName,
  teamName,
  setTeamName,
  teamLogoUrl,
  setTeamLogoUrl,
  initialCaptainId,
  setInitialCaptainId,
  eligiblePlayers = [],
  loadingEligiblePlayers = false,
  eligiblePlayersError = '',
  onRefreshEligiblePlayers,
  creatingTeam,
  teamFormError,
  teamFormSuccess,
  onCreateTeam,
  onViewTeamRoster,
  onOpenAssignCaptainModal,
  onRequestRemoveTeamFromGroup,
  onManageOwnCaptainTeam,
  onOpenPlayer,
  playerStatsById = {},
  playerCardThemesById = {},
}) {
  const isLeague = tournament.format === 'LIGA';
  const showCreateTeam = canCreateTeams(user.role);
  const showAssignCaptain = canAssignCaptain(user.role);
  const showGroupActions = canCreateGroups(user.role);
  const [showCreatePanel, setShowCreatePanel] = useState(teams.length === 0);
  const [showInitialCaptainPicker, setShowInitialCaptainPicker] = useState(false);

  const unassignedCandidates = useMemo(
    () =>
      (eligiblePlayers || []).map((p) => ({
        id: p.id,
        firstName: p.firstName || '',
        lastName: p.lastName || '',
        intraLogin: p.intraLogin || '',
        avatarUrl: p.avatarUrl || null,
        campus: p.campus || tournament.campus || '',
        currentTeamName: '',
        teamRole: null,
        disabled: false,
      })),
    [eligiblePlayers, tournament.campus]
  );

  const dbTeamCount = tournament._count?.teams ?? teams.length;

  return (
    <div className="space-y-6">
      {/* Top Toolbar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#547792]">
            {isLeague ? 'Single League · All Participating Clubs' : 'Clubs & Squads'}
          </p>
          <h3 className="mt-0.5 text-lg font-extrabold tracking-tight text-[#213448]">
            {isLeague
              ? `League Teams (${teams.length} / ${tournament.teamCount} slots)`
              : `Registered Teams (${teams.length} displayed · ${dbTeamCount} / ${tournament.teamCount} slots)`}
          </h3>
          {isLeague && (
            <p className="mt-0.5 text-xs text-[#547792]">
              All teams created here belong automatically to the{' '}
              <strong className="text-[#213448]">{tournament.name}</strong> single league.
            </p>
          )}
        </div>

        {showCreateTeam && (
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              className="!w-auto"
              onClick={() => setShowCreatePanel((prev) => !prev)}
            >
              {showCreatePanel ? 'Hide Create Form' : '+ Register Club'}
            </Button>
          </div>
        )}
      </div>

      {/* Create Team Form (SUPER_USER & BDS only — ZERO UUID inputs!) */}
      {showCreateTeam && showCreatePanel && (
        <div className="rounded-2xl border border-[#94B4C1]/60 bg-white p-4 shadow-2xs sm:p-6">
          <div className="mb-4 border-b border-slate-100 pb-3">
            <h4 className="text-base font-extrabold text-[#213448]">
              Create Club in {tournament.name}
            </h4>
            <p className="mt-0.5 text-xs text-[#547792]">
              {isLeague ? (
                <>
                  Automatically belongs to the <strong>{tournament.name}</strong> single league (
                  {tournament.campus} campus) — no group selection required.
                </>
              ) : (
                <>
                  Automatically associated with <strong>{tournament.name}</strong> (
                  {tournament.campus} campus). You can assign a captain from the club card once
                  players are available.
                </>
              )}
            </p>
          </div>

          {teamFormError && (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              {teamFormError}
            </div>
          )}
          {teamFormSuccess && (
            <div
              role="status"
              className="mb-4 rounded-xl border border-[#94B4C1] bg-[#EAE0CF]/40 px-4 py-3 text-sm font-medium text-[#213448]"
            >
              {teamFormSuccess}
            </div>
          )}

          <form onSubmit={onCreateTeam} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                id="teams-tab-name"
                label="Club name"
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
                placeholder="Atlas Lions 1337"
                required
              />
              <Input
                id="teams-tab-logo"
                label="Crest / Logo URL (optional)"
                value={teamLogoUrl}
                onChange={(e) => setTeamLogoUrl(e.target.value)}
                placeholder="https://..."
              />
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold text-[#213448]">
                  Initial Captain (Optional)
                  {initialCaptainId && (
                    <span className="ml-2 rounded-full bg-[#213448] px-2 py-0.5 text-[10px] font-bold text-[#EAE0CF]">
                      1 Selected
                    </span>
                  )}
                </p>
                <button
                  type="button"
                  onClick={() => setShowInitialCaptainPicker((prev) => !prev)}
                  className="text-xs font-semibold text-[#547792] underline hover:text-[#213448]"
                >
                  {showInitialCaptainPicker ? 'Hide player picker' : 'Select from eligible players'}
                </button>
              </div>

              {showInitialCaptainPicker && (
                <div className="mt-3">
                  <PlayerSelect
                    id="teams-tab-initial-captain"
                    label={`Eligible ${tournament.campus} Players`}
                    players={unassignedCandidates}
                    value={initialCaptainId}
                    onChange={(playerId) => setInitialCaptainId(playerId)}
                    loading={loadingEligiblePlayers}
                    error={eligiblePlayersError}
                    onRetry={onRefreshEligiblePlayers}
                    disabled={creatingTeam || tournament.status !== 'REGISTRATION'}
                    emptyTitle={`No unassigned players available for ${tournament.campus}`}
                    emptyDescription="You can still create the club now and assign a captain later once students sign in."
                  />
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="w-full sm:w-48">
                <Button
                  type="submit"
                  loading={creatingTeam}
                  disabled={tournament.status !== 'REGISTRATION'}
                >
                  {creatingTeam ? 'Creating club...' : 'Create Club'}
                </Button>
              </div>
              {tournament.status !== 'REGISTRATION' && (
                <p className="text-xs font-medium text-amber-700">
                  Tournament status is {tournament.status}. Clubs can only be registered during
                  REGISTRATION.
                </p>
              )}
            </div>
          </form>
        </div>
      )}

      {/* Teams Loading / Error / Empty / Grid */}
      {loadingTeams ? (
        <div className="flex items-center justify-center gap-2.5 rounded-2xl border border-slate-200 bg-white p-8 text-sm font-semibold text-[#547792]">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#94B4C1] border-t-[#213448]" />
          Loading tournament clubs...
        </div>
      ) : teamsError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700"
        >
          <span>{teamsError}</span>
          {onRetryTeams && (
            <button
              type="button"
              onClick={onRetryTeams}
              className="text-xs font-bold underline hover:text-red-900"
            >
              Retry
            </button>
          )}
        </div>
      ) : teams.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <p className="text-sm font-bold text-[#213448]">
            {isLeague ? 'No teams added yet.' : 'No clubs registered in this tournament yet'}
          </p>
          <p className="mx-auto mt-1.5 max-w-lg text-xs leading-relaxed text-[#547792]">
            {showCreateTeam
              ? isLeague
                ? 'Use the Create Club form above to add the first team. Every club created here automatically joins this single league and leaderboard.'
                : 'Use the Register Club form above to create the first team for this competition.'
              : 'Check back once your campus BDS coordinator registers clubs for this competition.'}
          </p>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {teams.map((team) => {
            const captain = getTeamCaptainMember(team);
            const groupLabel = isLeague
              ? null
              : team.group?.name || resolveGroupName(team.groupId);
            const members = team.members || [];
            const rosterCount = team.rosterCount ?? members.length;
            const maxPlayers = team.maxPlayersPerTeam || tournament.maxPlayersPerTeam || 10;
            const minPlayers = team.minPlayersPerTeam || tournament.minPlayersPerTeam || 5;
            const isReady = rosterCount >= minPlayers;
            const fillPercent = Math.min(100, Math.round((rosterCount / maxPlayers) * 100));
            const isOwnCaptainTeam = isTeamCaptainForUser(team, user);

            return (
              <article
                key={team.id}
                className={`group flex min-w-0 flex-col justify-between overflow-hidden rounded-2xl border bg-white shadow-2xs transition ${isOwnCaptainTeam
                  ? 'border-[#213448] ring-2 ring-[#94B4C1]/40'
                  : `border-slate-200 ${theme.cardBorderHover} hover:shadow-md`
                  }`}
              >
                {/* Competition ribbon accent */}
                <div className={`h-1.5 w-full bg-gradient-to-r ${theme.cardTopBar}`} />

                <div className="flex flex-1 flex-col justify-between p-5">
                  <div className="space-y-4">
                    {/* Club Identity */}
                    <div className="flex flex-wrap items-start justify-between gap-2.5 sm:flex-nowrap sm:gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <TeamCrest team={team} size="md" />
                        <div className="min-w-0">
                          <h4 className="break-words text-base font-extrabold tracking-tight text-[#213448]">
                            {team.name}
                          </h4>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5">
                            {isLeague ? (
                              <span className="rounded-md border border-[#94B4C1]/50 bg-[#EAE0CF]/40 px-2 py-0.5 text-[11px] font-semibold text-[#213448]">
                                Single League
                              </span>
                            ) : (
                              <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-[#547792]">
                                {groupLabel ? groupLabel : 'Unassigned Group'}
                              </span>
                            )}
                            {isOwnCaptainTeam && (
                              <span className="rounded-md bg-[#213448] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#EAE0CF]">
                                Your Club
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <span
                        className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${isReady
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                          : 'border-[#94B4C1]/50 bg-[#EAE0CF]/60 text-[#213448]'
                          }`}
                      >
                        {isReady ? 'Match Ready' : 'Recruiting'}
                      </span>
                    </div>

                    {/* Squad Capacity Progress */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[#547792]">Squad Capacity</span>
                        <span className="font-bold text-[#213448]">
                          {rosterCount} / {maxPlayers} players
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full transition-all ${theme.progressFill}`}
                          style={{ width: `${fillPercent}%` }}
                        />
                      </div>
                      <p className="text-[11px] text-[#547792]">
                        Minimum {minPlayers} players required{' '}
                        {isLeague ? 'for league kickoff' : 'for draw'}
                      </p>
                    </div>

                    {/* Captain Showcase */}
                    <div>
                      <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-[#547792]">
                        Team Captain
                      </p>
                      {captain?.user ? (
                        <FootballPlayerCard
                          variant="compact"
                          theme={
                            captain.user.id ? playerCardThemesById[captain.user.id] || 'elite' : 'elite'
                          }
                          player={captain.user}
                          role="CAPTAIN"
                          team={team}
                          stats={captain.user.id ? playerStatsById[captain.user.id] || null : null}
                          onClick={() =>
                            onOpenPlayer({
                              user: captain.user,
                              role: 'CAPTAIN',
                              team,
                              teamName: team.name,
                              groupName: groupLabel,
                              joinedAt: captain.joinedAt,
                              stats: captain.user.id ? playerStatsById[captain.user.id] || null : null,
                              cardTheme: captain.user.id
                                ? playerCardThemesById[captain.user.id] || 'elite'
                                : 'elite',
                            })
                          }
                        />
                      ) : (
                        <p className="rounded-xl border border-slate-100 bg-slate-50/80 px-3 py-2.5 text-xs font-medium text-[#547792]">
                          No captain assigned yet
                        </p>
                      )}
                    </div>

                    {/* Squad Members Preview */}
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#547792]">
                        Squad Members ({members.length})
                      </p>
                      {members.length === 0 ? (
                        <p className="mt-1.5 text-xs text-[#547792]">No players on roster yet.</p>
                      ) : (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {members.slice(0, 5).map((member) => {
                            const p = member.user;
                            return (
                              <button
                                key={member.id || member.userId}
                                type="button"
                                onClick={() =>
                                  onOpenPlayer({
                                    user: p,
                                    role: member.role,
                                    teamName: team.name,
                                    groupName: groupLabel,
                                    joinedAt: member.joinedAt,
                                  })
                                }
                                className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-slate-200 bg-white py-0.5 pl-0.5 pr-2.5 text-[11px] font-semibold text-[#213448] transition hover:border-[#547792] hover:bg-[#EAE0CF]/30"
                              >
                                <PlayerAvatar player={p} size="xs" />
                                <span className="truncate">
                                  {p?.intraLogin ? `@${p.intraLogin}` : p?.firstName || 'Player'}
                                </span>
                                {member.role === 'CAPTAIN' && (
                                  <span className="rounded bg-[#213448] px-1 text-[9px] font-bold text-[#EAE0CF]">
                                    C
                                  </span>
                                )}
                              </button>
                            );
                          })}
                          {members.length > 5 && (
                            <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-[#547792]">
                              +{members.length - 5} more
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Role-Based Footer Actions */}
                  <div className="mt-5 flex flex-col gap-2 border-t border-slate-100 pt-3.5 min-[380px]:flex-row min-[380px]:flex-wrap">
                    <Button
                      size="sm"
                      variant="outline"
                      className="min-[380px]:!w-auto min-[380px]:flex-1"
                      onClick={() => onViewTeamRoster(team.id)}
                    >
                      View Squad
                    </Button>

                    {showAssignCaptain && (
                      <Button
                        size="sm"
                        variant="secondary"
                        className="min-[380px]:!w-auto min-[380px]:flex-1"
                        onClick={() => onOpenAssignCaptainModal(team)}
                      >
                        {captain ? 'Change Captain' : 'Assign Captain'}
                      </Button>
                    )}

                    {showGroupActions && !isLeague && team.groupId && onRequestRemoveTeamFromGroup && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="border-[#94B4C1] text-[#213448] hover:bg-[#EAE0CF]/40 min-[380px]:!w-auto min-[380px]:flex-1"
                        onClick={() =>
                          onRequestRemoveTeamFromGroup(
                            { id: team.groupId, name: groupLabel || 'Group' },
                            team
                          )
                        }
                      >
                        Remove from Group
                      </Button>
                    )}

                    {isOwnCaptainTeam && (
                      <Button
                        size="sm"
                        className="min-[380px]:!w-auto min-[380px]:flex-1"
                        onClick={() => onManageOwnCaptainTeam(team.id)}
                      >
                        Manage My Squad
                      </Button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
