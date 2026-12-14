import { useMemo, useState } from 'react';
import { Button } from '../Button';
import { Input } from '../Input';
import {
  canAssignCaptain,
  canCreateGroups,
  canCreateTeams,
  canManageTeamRoster,
  canManageTournamentForUser,
  isTeamCaptainForUser,
} from '../../utils/permissions';
import { TeamCrest } from './TournamentVisuals';
import { FootballPlayerCard } from './FootballPlayerCard';
import { PlayerSelect } from './selectors/PlayerSelect';
import { TeamLogoPicker } from './selectors/TeamLogoPicker';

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
  takenLogos = [],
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
  onAddPlayerToTeam,
  onOpenAssignCaptainModal,
  onOpenEditTeamModal,
  onRequestDeleteTeam,
  onRequestRemoveTeamFromGroup,
  onManageOwnCaptainTeam,
  onOpenPlayer,
  playerStatsById = {},
  playerCardThemesById = {},
}) {
  const isLeague = tournament.format === 'LIGA';
  const canManageTournament = canManageTournamentForUser(user, tournament);
  const showCreateTeam = canCreateTeams(user.role) && canManageTournament;
  const canManageTeamLeadership = canAssignCaptain(user.role) && canManageTournament;
  const showAssignCaptain = canManageTeamLeadership && tournament.status !== 'CANCELLED';
  const showGroupActions = canCreateGroups(user.role) && canManageTournament;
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
            <Input
              id="teams-tab-name"
              label="Club name"
              value={teamName}
              onChange={(e) => setTeamName(e.target.value)}
              placeholder="Atlas Lions 1337"
              required
            />

            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-[#213448]">Club Crest / Logo</p>
              <TeamLogoPicker
                idPrefix="teams-tab-logo"
                teamName={teamName}
                value={teamLogoUrl}
                onChange={setTeamLogoUrl}
                takenLogos={takenLogos}
                disabled={creatingTeam || tournament.status !== 'REGISTRATION'}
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
            const canAddPlayersToClub = canManageTeamRoster(user, team, tournament);

            return (
              <article
                key={team.id}
                className={`group flex min-w-0 flex-col justify-between rounded-2xl border bg-white p-5 transition ${isOwnCaptainTeam
                  ? 'border-[#213448] ring-2 ring-[#94B4C1]/35'
                  : 'border-slate-200/80 hover:border-[#94B4C1]'
                  }`}
              >
                <div className="space-y-4">
                  {/* Club Identity + Compact Capacity */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <TeamCrest team={team} size="md" />
                      <div className="min-w-0">
                        <h4 className="break-words text-base font-bold tracking-tight text-[#213448]">
                          {team.name}
                        </h4>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-[#547792]">
                          <span>
                            {isLeague ? 'League' : groupLabel || 'Unassigned'}
                          </span>
                          <span>·</span>
                          <span>
                            {rosterCount}/{maxPlayers} players
                          </span>
                          {isOwnCaptainTeam && (
                            <span className="rounded-md bg-[#213448] px-1.5 py-0.5 text-[10px] font-semibold text-[#EAE0CF]">
                              My Club
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <span
                      className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${isReady
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : 'border-slate-200 bg-[#F7F9FB] text-[#547792]'
                        }`}
                    >
                      {isReady ? 'Ready' : `${minPlayers}+ needed`}
                    </span>
                  </div>

                  {/* Team Captain */}
                  <div>
                    <p className="mb-1.5 text-xs font-medium text-[#547792]">Captain</p>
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
                      <p className="rounded-xl bg-[#F7F9FB] px-3 py-2 text-xs text-[#547792]">
                        No captain assigned
                      </p>
                    )}
                  </div>
                </div>

                {/* Clean Non-Cramped Footer Actions */}
                <div className="mt-4 space-y-2 border-t border-slate-100 pt-3.5">
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => onViewTeamRoster(team.id)}
                    >
                      View Squad
                    </Button>

                    {canAddPlayersToClub && onAddPlayerToTeam && !isOwnCaptainTeam ? (
                      <Button
                        size="sm"
                        onClick={() => onAddPlayerToTeam(team.id)}
                      >
                        Add Player
                      </Button>
                    ) : isOwnCaptainTeam ? (
                      <Button
                        size="sm"
                        onClick={() => onManageOwnCaptainTeam(team.id)}
                      >
                        My Squad
                      </Button>
                    ) : showAssignCaptain ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => onOpenAssignCaptainModal(team)}
                      >
                        {captain ? 'Change Captain' : 'Assign Captain'}
                      </Button>
                    ) : (
                      <div />
                    )}
                  </div>

                  {(canManageTournament || (showGroupActions && !isLeague && team.groupId && onRequestRemoveTeamFromGroup)) && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-xs">
                      <div className="flex flex-wrap items-center gap-3">
                        {canManageTournament && onOpenEditTeamModal && (
                          <button
                            type="button"
                            data-testid={`edit-team-btn-${team.id}`}
                            onClick={() => onOpenEditTeamModal(team)}
                            className="cursor-pointer font-semibold text-[#547792] transition-colors hover:text-[#213448]"
                          >
                            Edit Club &amp; Logo
                          </button>
                        )}
                        {showAssignCaptain && (canAddPlayersToClub && onAddPlayerToTeam && !isOwnCaptainTeam || isOwnCaptainTeam) && (
                          <button
                            type="button"
                            onClick={() => onOpenAssignCaptainModal(team)}
                            className="cursor-pointer font-semibold text-[#547792] transition-colors hover:text-[#213448]"
                          >
                            {captain ? 'Change Captain' : 'Assign Captain'}
                          </button>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-3">
                        {showGroupActions && !isLeague && team.groupId && onRequestRemoveTeamFromGroup && (
                          <button
                            type="button"
                            onClick={() =>
                              onRequestRemoveTeamFromGroup(
                                { id: team.groupId, name: groupLabel || 'Group' },
                                team
                              )
                            }
                            className="cursor-pointer font-medium text-[#547792] transition-colors hover:text-red-600"
                          >
                            Remove from Group
                          </button>
                        )}
                        {canManageTournament && onRequestDeleteTeam && (
                          <button
                            type="button"
                            data-testid={`delete-team-btn-${team.id}`}
                            onClick={() => onRequestDeleteTeam(team)}
                            className="cursor-pointer font-semibold text-red-600 transition-colors hover:text-red-700"
                          >
                            Delete Team
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
