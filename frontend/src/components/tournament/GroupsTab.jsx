import { Button } from '../Button';
import { Input } from '../Input';
import { canCreateGroups } from '../../utils/permissions';
import { TeamCrest } from './TournamentVisuals';
import { GroupSelect } from './selectors/GroupSelect';
import { TeamSelect } from './selectors/TeamSelect';

function getTeamCaptainMember(team) {
  return (team?.members || []).find((m) => m.role === 'CAPTAIN') || null;
}

export function GroupsTab({
  tournament,
  theme,
  user,
  teams,
  groups,
  resolveGroupName,
  groupName,
  setGroupName,
  creatingGroup,
  groupFormError,
  groupFormSuccess,
  onCreateGroup,
  assignGroupId,
  setAssignGroupId,
  assignTeamId,
  setAssignTeamId,
  assigningGroupTeam,
  assignGroupError,
  assignGroupSuccess,
  onAssignTeamToGroup,
  onViewTeamRoster,
  onOpenPlayer,
}) {
  const showGroupActions = canCreateGroups(user.role);
  const unassignedTeams = teams.filter((t) => !t.groupId);

  return (
    <div className="space-y-6">
      {/* Organizer Group Management Panel (SUPER_USER & BDS only — ZERO UUID inputs!) */}
      {showGroupActions && (
        <div className="grid gap-5 lg:grid-cols-2">
          {/* Create Group */}
          <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:p-6">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#547792]">
              Group Stage Setup
            </p>
            <h3 className="mt-0.5 text-base font-extrabold text-[#213448]">Create Group</h3>
            <p className="mt-1 text-xs text-[#547792]">
              Automatically linked to{' '}
              <span className="font-semibold text-[#213448]">{tournament.name}</span>.
            </p>

            {groupFormError && (
              <div
                role="alert"
                className="mt-3 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700"
              >
                {groupFormError}
              </div>
            )}
            {groupFormSuccess && (
              <div
                role="status"
                className="mt-3 rounded-xl border border-[#94B4C1] bg-[#EAE0CF]/40 px-4 py-2.5 text-sm font-medium text-[#213448]"
              >
                {groupFormSuccess}
              </div>
            )}

            <form onSubmit={onCreateGroup} className="mt-4 space-y-4">
              <Input
                id="groups-tab-name"
                label="Group name"
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                placeholder="Group A"
                required
              />
              <Button type="submit" loading={creatingGroup}>
                {creatingGroup ? 'Creating group...' : 'Create Group'}
              </Button>
            </form>
          </div>

          {/* Assign Team to Group using GroupSelect + TeamSelect */}
          <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:p-6">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#547792]">
              Competition Draw
            </p>
            <h3 className="mt-0.5 text-base font-extrabold text-[#213448]">Assign Club to Group</h3>
            <p className="mt-1 text-xs text-[#547792]">
              Select a group and an unassigned club by name.
            </p>

            {assignGroupError && (
              <div
                role="alert"
                className="mt-3 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700"
              >
                {assignGroupError}
              </div>
            )}
            {assignGroupSuccess && (
              <div
                role="status"
                className="mt-3 rounded-xl border border-[#94B4C1] bg-[#EAE0CF]/40 px-4 py-2.5 text-sm font-medium text-[#213448]"
              >
                {assignGroupSuccess}
              </div>
            )}

            <form onSubmit={onAssignTeamToGroup} className="mt-4 space-y-4">
              <GroupSelect
                id="groups-tab-target-group"
                label="Target Group"
                groups={groups}
                value={assignGroupId}
                onChange={(groupId) => setAssignGroupId(groupId)}
                emptyMessage="Create a group on the left first to assign clubs."
              />

              <TeamSelect
                id="groups-tab-target-team"
                label="Unassigned Club"
                teams={teams}
                value={assignTeamId}
                onChange={(teamId) => setAssignTeamId(teamId)}
                resolveGroupName={resolveGroupName}
                disableAssignedToGroup
                allowClear
                emptyMessage="Register a club in the Teams tab before assigning it to a group."
              />

              <Button
                type="submit"
                loading={assigningGroupTeam}
                disabled={!assignGroupId || !assignTeamId}
              >
                {assigningGroupTeam ? 'Assigning...' : 'Add Club to Group'}
              </Button>
            </form>
          </div>
        </div>
      )}

      {/* Professional Competition Groups Grid */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#547792]">
              Official Competition Groups
            </p>
            <h3 className="text-lg font-extrabold tracking-tight text-[#213448]">
              Group Stage ({groups.length}
              {tournament.groupCount ? ` / ${tournament.groupCount}` : ''})
            </h3>
          </div>
          <p className="text-xs text-[#547792]">
            Standings metrics will appear once match results APIs are enabled.
          </p>
        </div>

        {groups.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
            <p className="text-sm font-bold text-[#213448]">No groups created yet</p>
            <p className="mx-auto mt-1.5 max-w-lg text-xs leading-relaxed text-[#547792]">
              {showGroupActions
                ? 'Use the Create Group form above to set up Group A, Group B, Group C, etc. Note: the backend does not expose a GET /api/groups list endpoint yet, so groups created here are cached locally per tournament.'
                : 'Groups will appear here once the tournament organizer runs the group stage setup.'}
            </p>
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2">
            {groups.map((group) => {
              const assignedTeams = (group.teams || []).map((gt) => {
                const live = teams.find((t) => t.id === gt.id);
                return live ? { ...gt, ...live } : gt;
              });

              return (
                <section
                  key={group.id}
                  className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs"
                >
                  <div
                    className={`flex items-center justify-between gap-3 px-5 py-3.5 text-white ${theme.groupHeaderBg}`}
                  >
                    <div className="min-w-0">
                      <h4 className="truncate text-base font-extrabold tracking-tight">
                        {group.name}
                      </h4>
                      <p className="truncate text-[11px] text-[#94B4C1]">{tournament.name}</p>
                    </div>
                    <span className="shrink-0 rounded-full border border-white/25 bg-white/10 px-2.5 py-0.5 text-[11px] font-bold text-[#EAE0CF]">
                      {assignedTeams.length} {assignedTeams.length === 1 ? 'Club' : 'Clubs'}
                    </span>
                  </div>

                  <div className="p-4">
                    {assignedTeams.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-5 text-center text-xs text-[#547792]">
                        No clubs drawn into {group.name} yet.
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-100">
                        {assignedTeams.map((team, idx) => {
                          const captain = getTeamCaptainMember(team);
                          const count = team.rosterCount ?? team.members?.length ?? 0;
                          const minPlayers = tournament.minPlayersPerTeam || 5;
                          const maxPlayers = tournament.maxPlayersPerTeam || 10;
                          const isReady = count >= minPlayers;

                          return (
                            <div
                              key={team.id}
                              className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
                            >
                              <div className="flex min-w-0 items-center gap-3">
                                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-slate-100 text-xs font-extrabold text-[#213448]">
                                  {idx + 1}
                                </span>
                                <TeamCrest team={team} size="sm" />
                                <div className="min-w-0">
                                  <button
                                    type="button"
                                    onClick={() => onViewTeamRoster(team.id)}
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
                                          groupName: group.name,
                                          joinedAt: captain.joinedAt,
                                        })
                                      }
                                      className="truncate text-[11px] text-[#547792] hover:text-[#213448]"
                                    >
                                      Captain: {captain.user.firstName} {captain.user.lastName}
                                    </button>
                                  ) : (
                                    <p className="text-[11px] text-[#547792]">Captain unassigned</p>
                                  )}
                                </div>
                              </div>

                              <div className="flex shrink-0 items-center gap-2">
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                                    isReady
                                      ? 'border border-emerald-200 bg-emerald-50 text-emerald-800'
                                      : 'bg-[#EAE0CF]/60 text-[#213448]'
                                  }`}
                                >
                                  {count}/{maxPlayers}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </div>

      {/* Unassigned Clubs Pool */}
      {unassignedTeams.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <h4 className="text-sm font-extrabold text-[#213448]">
            Awaiting Group Draw ({unassignedTeams.length})
          </h4>
          <div className="mt-3 flex flex-wrap gap-2">
            {unassignedTeams.map((team) => (
              <button
                key={team.id}
                type="button"
                onClick={() => onViewTeamRoster(team.id)}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-[#213448] transition hover:border-[#94B4C1] hover:bg-white"
              >
                <TeamCrest team={team} size="sm" />
                <span>{team.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
