import { useMemo, useState } from 'react';
import { Button } from '../Button';
import { Input } from '../Input';
import { canCreateGroups, canManageTournamentForUser } from '../../utils/permissions';
import { GroupStandingsSection } from './GroupStandingsSection';
import { PlayerAvatar, TeamCrest } from './TournamentVisuals';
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
  matches = [],
  loadingGroups = false,
  groupsError = '',
  onRetryGroups,
  loadingMatches = false,
  matchesError = '',
  onRetryMatches,
  generatingMissingGroups = false,
  onGenerateMissingGroups,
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
  onRequestRemoveTeamFromGroup,
  onViewTeamRoster,
  onOpenPlayer,
}) {
  const showGroupActions = canCreateGroups(user.role) && canManageTournamentForUser(user, tournament);
  const targetGroupCount = Number(tournament.groupCount) || 0;
  const groupsComplete = targetGroupCount > 0 && groups.length >= targetGroupCount;
  const missingGroupsCount =
    targetGroupCount > 0 ? Math.max(0, targetGroupCount - groups.length) : 0;
  const unassignedTeams = teams.filter((t) => !t.groupId);
  const [selectedGroupFilter, setSelectedGroupFilter] = useState('ALL');
  const [collapsedGroupIds, setCollapsedGroupIds] = useState(() => new Set());

  const sortedGroups = useMemo(
    () =>
      [...(groups || [])].sort((a, b) =>
        (a?.name || '').localeCompare(b?.name || '', undefined, { numeric: true })
      ),
    [groups]
  );

  const visibleGroups =
    selectedGroupFilter === 'ALL'
      ? sortedGroups
      : sortedGroups.filter((g) => g.id === selectedGroupFilter);

  function toggleGroupExpand(groupId) {
    setCollapsedGroupIds((prev) => {
      const next = new Set(prev);
      if (next.has(groupId)) next.delete(groupId);
      else next.add(groupId);
      return next;
    });
  }

  return (
    <div className="space-y-6">
      {/* Organizer Group Management Panel (SUPER_USER & BDS only — auto-groups aware, ZERO UUID inputs!) */}
      {showGroupActions && (
        <div className={`grid gap-5 ${groupsComplete ? '' : 'lg:grid-cols-2'}`}>
          {/* Auto-Group Status or Missing Group Generator (no manual create once groupCount is reached) */}
          {!groupsComplete && (
            <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:p-6">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#547792]">
                Group Stage Setup
              </p>
              <h3 className="mt-0.5 text-base font-extrabold text-[#213448]">
                {missingGroupsCount > 0
                  ? `Generate Missing Groups (${missingGroupsCount})`
                  : 'Create Group'}
              </h3>
              <p className="mt-1 text-xs text-[#547792]">
                {missingGroupsCount > 0
                  ? `${groups.length} of ${targetGroupCount} configured groups exist for ${tournament.name}. Generate the remaining ${missingGroupsCount} group${missingGroupsCount === 1 ? '' : 's'} automatically.`
                  : `Automatically linked to ${tournament.name}.`}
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

              {missingGroupsCount > 0 && onGenerateMissingGroups ? (
                <div className="mt-4">
                  <Button
                    type="button"
                    loading={generatingMissingGroups}
                    onClick={onGenerateMissingGroups}
                  >
                    {generatingMissingGroups
                      ? 'Generating groups...'
                      : `Generate ${missingGroupsCount} Missing Group${missingGroupsCount === 1 ? '' : 's'}`}
                  </Button>
                </div>
              ) : (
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
              )}
            </div>
          )}

          {/* Assign Team to Group using GroupSelect + TeamSelect */}
          <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#547792]">
                  Competition Draw
                </p>
                <h3 className="mt-0.5 text-base font-extrabold text-[#213448]">
                  Assign Club to Group
                </h3>
                <p className="mt-1 text-xs text-[#547792]">
                  Select a group and an unassigned club by name.
                </p>
              </div>
              {groupsComplete && (
                <span className="rounded-full border border-[#94B4C1]/60 bg-[#EAE0CF]/50 px-3 py-1 text-[11px] font-bold text-[#213448]">
                  All {groups.length} groups configured automatically
                </span>
              )}
            </div>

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

      {/* Competition Groups Navigation & Cards */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-lg font-bold tracking-tight text-[#213448]">
              Group Stage ({groups.length}
              {tournament.groupCount ? ` / ${tournament.groupCount}` : ''})
            </h3>
          </div>
          {tournament.qualifiersCount > 0 && (
            <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-[#547792]">
              Top {tournament.qualifiersCount} advance to Knockouts
            </span>
          )}
        </div>

        {sortedGroups.length > 1 && (
          <div className="flex items-center gap-1.5 overflow-x-auto rounded-2xl border border-slate-200/80 bg-white px-4 py-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <button
              type="button"
              onClick={() => setSelectedGroupFilter('ALL')}
              className={`min-h-[34px] shrink-0 cursor-pointer rounded-full px-3.5 py-1 text-xs font-semibold transition ${
                selectedGroupFilter === 'ALL'
                  ? 'bg-[#213448] text-white'
                  : 'border border-slate-200 bg-[#F7F9FB] text-[#547792] hover:text-[#213448]'
              }`}
            >
              All Groups ({sortedGroups.length})
            </button>
            {sortedGroups.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setSelectedGroupFilter(g.id)}
                className={`min-h-[34px] shrink-0 cursor-pointer rounded-full px-3.5 py-1 text-xs font-semibold transition ${
                  selectedGroupFilter === g.id
                    ? 'bg-[#213448] text-white'
                    : 'border border-slate-200 bg-[#F7F9FB] text-[#547792] hover:text-[#213448]'
                }`}
              >
                {g.name}
              </button>
            ))}
          </div>
        )}

        {loadingGroups ? (
          <div className="flex items-center justify-center gap-2.5 rounded-2xl border border-slate-200 bg-white p-8 text-sm font-semibold text-[#547792]">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#94B4C1] border-t-[#213448]" />
            Loading tournament groups...
          </div>
        ) : groupsError ? (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700"
          >
            <span>{groupsError}</span>
            {onRetryGroups && (
              <button
                type="button"
                onClick={onRetryGroups}
                className="text-xs font-bold underline hover:text-red-900"
              >
                Retry
              </button>
            )}
          </div>
        ) : groups.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
            <p className="text-sm font-bold text-[#213448]">No groups created yet</p>
            <p className="mx-auto mt-1.5 max-w-lg text-xs leading-relaxed text-[#547792]">
              {showGroupActions
                ? 'Generate the configured groups above to begin assigning clubs to groups.'
                : 'Groups will appear here once the tournament organizer finishes the group setup.'}
            </p>
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2">
            {visibleGroups.map((group) => {
              const assignedTeams = (group.teams || [])
                .map((gt) => {
                  const live = teams.find((t) => t.id === gt.id);
                  return live ? { ...gt, ...live } : gt;
                })
                .filter((team) => team.groupId === undefined || team.groupId === group.id);
              const isExpanded = !collapsedGroupIds.has(group.id);

              return (
                <section
                  key={group.id}
                  className="min-w-0 overflow-hidden rounded-2xl border border-slate-200/80 bg-white"
                >
                  <div className="flex items-center justify-between gap-3 border-b border-slate-100 bg-white px-5 py-3.5">
                    <div className="min-w-0">
                      <h4 className="truncate text-base font-bold tracking-tight text-[#213448]">
                        {group.name}
                      </h4>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="rounded-full border border-slate-200 bg-[#F7F9FB] px-2.5 py-0.5 text-[11px] font-semibold text-[#213448]">
                        {assignedTeams.length} {assignedTeams.length === 1 ? 'Club' : 'Clubs'}
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleGroupExpand(group.id)}
                        aria-expanded={isExpanded}
                        className="cursor-pointer rounded-lg px-2 py-1 text-xs font-medium text-[#547792] transition hover:bg-slate-100 hover:text-[#213448]"
                      >
                        {isExpanded ? 'Collapse' : 'Expand'}
                      </button>
                    </div>
                  </div>

                  {isExpanded && (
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

                          const members = team.members || [];

                          return (
                            <div
                              key={team.id}
                              className="space-y-2 py-3 first:pt-1 last:pb-1"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-3">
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

                                <div className="flex shrink-0 flex-wrap items-center gap-2">
                                  <span
                                    className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                                      isReady
                                        ? 'border border-emerald-200 bg-emerald-50 text-emerald-800'
                                        : 'bg-[#EAE0CF]/60 text-[#213448]'
                                    }`}
                                  >
                                    {count}/{maxPlayers}
                                  </span>
                                  {showGroupActions && onRequestRemoveTeamFromGroup && (
                                    <button
                                      type="button"
                                      onClick={() => onRequestRemoveTeamFromGroup(group, team)}
                                      aria-label={`Remove ${team.name} from ${group.name}`}
                                      className="inline-flex min-h-[28px] items-center rounded-lg border border-[#94B4C1] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#213448] transition hover:border-[#213448] hover:bg-[#EAE0CF]/50"
                                    >
                                      Remove from Group
                                    </button>
                                  )}
                                </div>
                              </div>

                              {members.length > 0 && (
                                <div className="flex flex-wrap gap-1.5 sm:pl-9">
                                  {members.slice(0, 6).map((member) => {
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
                                            groupName: group.name,
                                            joinedAt: member.joinedAt,
                                          })
                                        }
                                        className="inline-flex max-w-full items-center gap-1 rounded-full border border-slate-200 bg-slate-50 py-0.5 pl-0.5 pr-2 text-[10px] font-semibold text-[#213448] transition hover:border-[#547792] hover:bg-white"
                                      >
                                        <PlayerAvatar player={p} size="xs" />
                                        <span className="truncate">
                                          {p?.intraLogin
                                            ? `@${p.intraLogin}`
                                            : `${p?.firstName || ''} ${p?.lastName || ''}`.trim() ||
                                              'Player'}
                                        </span>
                                        {member.role === 'CAPTAIN' && (
                                          <span className="rounded bg-[#213448] px-1 text-[8px] font-bold text-[#EAE0CF]">
                                            C
                                          </span>
                                        )}
                                      </button>
                                    );
                                  })}
                                  {members.length > 6 && (
                                    <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-[#547792]">
                                      +{members.length - 6} more
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                  )}
                </section>
              );
            })}
          </div>
        )}
      </div>

      {/* Per-Group Top 3 Podiums, Complete Standings & Group Match Classifications */}
      {groups.length > 0 && (
        <GroupStandingsSection
          tournament={tournament}
          theme={theme}
          groups={groups}
          teams={teams}
          matches={matches}
          loadingGroups={loadingGroups}
          groupsError={groupsError}
          onRetryGroups={onRetryGroups}
          loadingMatches={loadingMatches}
          matchesError={matchesError}
          onRetryMatches={onRetryMatches}
          onSelectTeam={onViewTeamRoster}
        />
      )}

      {/* Unassigned Clubs Pool */}
      {unassignedTeams.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-extrabold text-[#213448]">
              Awaiting Group Draw ({unassignedTeams.length})
            </h4>
            {showGroupActions && (
              <p className="text-xs text-[#547792]">
                Available for assignment to any group above.
              </p>
            )}
          </div>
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
