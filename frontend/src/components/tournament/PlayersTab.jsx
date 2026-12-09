import { useMemo, useState } from 'react';
import { Button } from '../Button';
import { Input } from '../Input';
import { isTeamCaptainForUser, isTournamentOrganizer } from '../../utils/permissions';
import { PlayerAvatar } from './TournamentVisuals';
import { TeamSelect } from './selectors/TeamSelect';

export function PlayersTab({
  tournament,
  user,
  teams,
  players = [],
  loadingPlayers = false,
  playersError = '',
  onRetryPlayers,
  captainTeam,
  selectedTeamId,
  setSelectedTeamId,
  resolveGroupName,
  refreshingRoster,
  onRefreshSingleTeam,
  inviteIntraLogin,
  setInviteIntraLogin,
  sendingInvite,
  inviteError,
  inviteSuccess,
  onSendInvite,
  removingUserId,
  rosterActionError,
  rosterActionSuccess,
  onRemoveMember,
  onAddMember,
  onOpenPlayer,
  onGoToManagement,
  eligiblePlayers = [],
  loadingEligiblePlayers = false,
  eligiblePlayersError = '',
  onRefreshEligiblePlayers,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [captainsOnly, setCaptainsOnly] = useState(false);
  const [eligibleSearch, setEligibleSearch] = useState('');
  const [selectedEligibleId, setSelectedEligibleId] = useState('');
  const [addingMember, setAddingMember] = useState(false);

  const isOrganizer = isTournamentOrganizer(user.role);
  const isLeague = tournament?.format === 'LIGA';

  const filteredEligiblePlayers = useMemo(() => {
    const q = eligibleSearch.trim().toLowerCase();
    if (!q) return eligiblePlayers || [];
    return (eligiblePlayers || []).filter((p) => {
      const fullName = `${p.firstName || ''} ${p.lastName || ''}`.toLowerCase();
      const login = (p.intraLogin || '').toLowerCase();
      return fullName.includes(q) || login.includes(q);
    });
  }, [eligiblePlayers, eligibleSearch]);

  const allPlayerEntries = useMemo(() => {
    const teamById = new Map((teams || []).map((t) => [t.id, t]));

    if (Array.isArray(players) && players.length > 0) {
      return players.map((p) => {
        const team = teamById.get(p.teamId) || null;
        return {
          key: `${p.teamId}:${p.memberId || p.id}`,
          memberId: p.memberId,
          userId: p.id,
          role: p.role,
          joinedAt: p.joinedAt,
          teamId: p.teamId,
          teamName: p.teamName || team?.name || 'Club',
          groupName: isLeague ? null : (p.groupName || resolveGroupName(team?.groupId)),
          user: {
            id: p.id,
            firstName: p.firstName,
            lastName: p.lastName,
            intraLogin: p.intraLogin,
            avatarUrl: p.avatarUrl,
            campus: p.campus,
          },
          isCaptainOfThisTeam: team ? isTeamCaptainForUser(team, user) : false,
        };
      });
    }

    const entries = [];
    for (const team of teams) {
      const groupName = isLeague ? null : resolveGroupName(team.groupId);
      for (const member of team.members || []) {
        entries.push({
          key: `${team.id}:${member.id || member.userId}`,
          memberId: member.id,
          userId: member.user?.id || member.userId,
          role: member.role,
          joinedAt: member.joinedAt,
          teamId: team.id,
          teamName: team.name,
          groupName,
          user: member.user,
          isCaptainOfThisTeam: isTeamCaptainForUser(team, user),
        });
      }
    }
    return entries;
  }, [players, teams, resolveGroupName, user, isLeague]);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allPlayerEntries.filter((entry) => {
      if (selectedTeamId && entry.teamId !== selectedTeamId) return false;
      if (captainsOnly && entry.role !== 'CAPTAIN') return false;
      if (!q) return true;
      const fullName = `${entry.user?.firstName || ''} ${entry.user?.lastName || ''}`.toLowerCase();
      const login = (entry.user?.intraLogin || '').toLowerCase();
      const email = (entry.user?.email || '').toLowerCase();
      const teamName = (entry.teamName || '').toLowerCase();
      return (
        fullName.includes(q) ||
        login.includes(q) ||
        email.includes(q) ||
        teamName.includes(q)
      );
    });
  }, [allPlayerEntries, selectedTeamId, captainsOnly, searchQuery]);

  const activeTeam = teams.find((t) => t.id === selectedTeamId) || null;
  const teamAddCandidates = useMemo(() => {
    if (!activeTeam) return [];
    const memberIds = new Set(
      (activeTeam.members || []).map((member) => member.user?.id || member.userId)
    );
    return (eligiblePlayers || []).filter((player) => !memberIds.has(player.id));
  }, [activeTeam, eligiblePlayers]);

  return (
    <div className="space-y-6">
      {/* Filter & Directory Controls */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-6">
        <div className="flex flex-col gap-4 border-b border-slate-100 pb-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#547792]">
                Competition Roster
              </p>
              <h3 className="mt-0.5 text-lg font-extrabold tracking-tight text-[#213448]">
                Tournament Players ({filteredEntries.length})
              </h3>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setCaptainsOnly((prev) => !prev)}
                className={`min-h-[38px] rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                  captainsOnly
                    ? 'border-[#213448] bg-[#213448] text-[#EAE0CF]'
                    : 'border-slate-300 bg-white text-[#547792] hover:border-[#94B4C1] hover:text-[#213448]'
                }`}
              >
                Captains Only
              </button>

              {activeTeam && (
                <Button
                  size="sm"
                  variant="outline"
                  className="!min-h-[38px] !w-auto"
                  loading={refreshingRoster}
                  onClick={() => onRefreshSingleTeam(activeTeam.id)}
                >
                  Sync Club Roster
                </Button>
              )}
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <Input
              id="player-search"
              label="Search player"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by name, @intra login, or club..."
            />

            <TeamSelect
              id="players-team-filter"
              label="Filter by Club"
              teams={teams}
              value={selectedTeamId}
              onChange={(teamId) => setSelectedTeamId(teamId)}
              resolveGroupName={resolveGroupName}
              hideGroupLabels={isLeague}
              allowClear
              emptyMessage="No clubs loaded in this tournament yet."
            />
          </div>
        </div>

        {rosterActionError && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {rosterActionError}
          </div>
        )}
        {rosterActionSuccess && (
          <div
            role="status"
            className="mt-4 rounded-xl border border-[#94B4C1] bg-[#EAE0CF]/40 px-4 py-3 text-sm font-medium text-[#213448]"
          >
            {rosterActionSuccess}
          </div>
        )}

        {loadingPlayers ? (
          <div className="mt-5 flex items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-6 text-sm font-semibold text-[#547792]">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#94B4C1] border-t-[#213448]" />
            Loading tournament players...
          </div>
        ) : playersError ? (
          <div
            role="alert"
            className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            <span>{playersError}</span>
            {onRetryPlayers && (
              <button
                type="button"
                onClick={onRetryPlayers}
                className="text-xs font-bold underline hover:text-red-900"
              >
                Retry
              </button>
            )}
          </div>
        ) : filteredEntries.length === 0 ? (
          <div className="mt-5 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-sm text-[#547792]">
            {teams.length === 0
              ? 'No clubs loaded in this tournament yet. Open the Teams tab to view registered clubs.'
              : allPlayerEntries.length === 0
                ? 'No players are participating in this tournament yet.'
                : 'No players match the current filter.'}
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="mt-4 hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-[#547792]">
                    <th className="py-3 pr-3">Player</th>
                    <th className="py-3 pr-3">42 Intra</th>
                    <th className="py-3 pr-3">Club</th>
                    <th className="py-3 pr-3">Role</th>
                    <th className="py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredEntries.map((entry) => {
                    const p = entry.user;
                    const fullName = p
                      ? `${p.firstName || ''} ${p.lastName || ''}`.trim() || p.intraLogin || 'Player'
                      : 'Player';
                    const canRemove =
                      isOrganizer || (entry.isCaptainOfThisTeam && entry.role !== 'CAPTAIN');

                    return (
                      <tr key={entry.key} className="align-middle transition hover:bg-slate-50/80">
                        <td className="py-3 pr-3">
                          <button
                            type="button"
                            onClick={() => onOpenPlayer(entry)}
                            className="flex items-center gap-3 text-left transition hover:opacity-85"
                          >
                            <PlayerAvatar player={p} size="sm" />
                            <div className="min-w-0">
                              <p className="truncate font-bold text-[#213448] underline-offset-2 hover:underline">
                                {fullName}
                              </p>
                              <p className="truncate text-xs text-[#547792]">
                                {p?.campus || tournament.campus}
                              </p>
                            </div>
                          </button>
                        </td>
                        <td className="py-3 pr-3 font-mono text-xs font-semibold text-[#547792]">
                          {p?.intraLogin ? `@${p.intraLogin}` : '—'}
                        </td>
                        <td className="py-3 pr-3">
                          <p className="font-bold text-[#213448]">{entry.teamName}</p>
                          {entry.groupName && (
                            <p className="text-[11px] text-[#547792]">{entry.groupName}</p>
                          )}
                        </td>
                        <td className="py-3 pr-3">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                              entry.role === 'CAPTAIN'
                                ? 'bg-[#213448] text-[#EAE0CF]'
                                : 'bg-slate-100 text-[#547792]'
                            }`}
                          >
                            {entry.role === 'CAPTAIN' ? 'CAPTAIN' : 'PLAYER'}
                          </span>
                        </td>
                        <td className="py-3 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => onOpenPlayer(entry)}
                              className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-[#213448] transition hover:border-[#94B4C1] hover:bg-white"
                            >
                              Profile
                            </button>
                            {canRemove && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="!w-auto border-red-200 text-red-700 hover:bg-red-50"
                                loading={removingUserId === entry.userId}
                                onClick={() => {
                                  const name = fullName;
                                  if (
                                    window.confirm(
                                      `Remove ${name} from ${entry.teamName}? This removes only the team membership.`
                                    )
                                  ) {
                                    onRemoveMember(entry.teamId, entry.userId);
                                  }
                                }}
                              >
                                Remove
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Player Cards */}
            <div className="mt-4 space-y-3 md:hidden">
              {filteredEntries.map((entry) => {
                const p = entry.user;
                const fullName = p
                  ? `${p.firstName || ''} ${p.lastName || ''}`.trim() || p.intraLogin || 'Player'
                  : 'Player';
                const canRemove =
                  isOrganizer || (entry.isCaptainOfThisTeam && entry.role !== 'CAPTAIN');

                return (
                  <div
                    key={entry.key}
                    className="space-y-3 rounded-xl border border-slate-200 bg-white p-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenPlayer(entry)}
                        className="flex min-w-0 items-center gap-3 text-left"
                      >
                        <PlayerAvatar player={p} size="sm" />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-[#213448]">{fullName}</p>
                          <p className="truncate font-mono text-xs text-[#547792]">
                            {p?.intraLogin ? `@${p.intraLogin}` : p?.email || ''}
                          </p>
                        </div>
                      </button>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          entry.role === 'CAPTAIN'
                            ? 'bg-[#213448] text-[#EAE0CF]'
                            : 'bg-slate-100 text-[#547792]'
                        }`}
                      >
                        {entry.role}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-xs">
                      <span className="font-semibold text-[#213448]">
                        {entry.teamName}
                        {entry.groupName ? ` · ${entry.groupName}` : ''}
                      </span>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenPlayer(entry)}
                          className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-[#213448]"
                        >
                          Profile
                        </button>
                        {canRemove && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="!w-auto border-red-200 text-red-700 hover:bg-red-50"
                            loading={removingUserId === entry.userId}
                            onClick={() => {
                              if (
                                window.confirm(
                                  `Remove ${fullName} from ${entry.teamName}? This removes only the team membership.`
                                )
                              ) {
                                onRemoveMember(entry.teamId, entry.userId);
                              }
                            }}
                          >
                            Remove
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {activeTeam && (isOrganizer || captainTeam?.id === activeTeam.id) && (
        <section className="rounded-2xl border border-[#94B4C1]/70 bg-white p-4 shadow-2xs sm:p-6">
          <div className="border-b border-slate-100 pb-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#547792]">
              Add Player · {activeTeam.name}
            </p>
            <h3 className="mt-0.5 text-base font-extrabold text-[#213448]">
              Select an eligible platform player
            </h3>
          </div>
          {loadingEligiblePlayers ? (
            <p className="mt-4 text-xs font-semibold text-[#547792]">Loading eligible players...</p>
          ) : eligiblePlayersError ? (
            <div role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              {eligiblePlayersError}
            </div>
          ) : teamAddCandidates.length === 0 ? (
            <p className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-5 text-center text-xs text-[#547792]">
              No eligible players are available for this club.
            </p>
          ) : (
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {teamAddCandidates.map((player) => {
                const selected = selectedEligibleId === player.id;
                const name =
                  `${player.firstName || ''} ${player.lastName || ''}`.trim() ||
                  player.intraLogin ||
                  'Player';
                return (
                  <button
                    type="button"
                    key={player.id}
                    onClick={() => setSelectedEligibleId(player.id)}
                    className={`flex items-center gap-3 rounded-xl border p-3 text-left transition ${
                      selected
                        ? 'border-[#213448] bg-[#EAE0CF]/40 ring-2 ring-[#94B4C1]/40'
                        : 'border-slate-200 bg-white hover:border-[#94B4C1]'
                    }`}
                  >
                    <PlayerAvatar player={player} size="sm" />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-bold text-[#213448]">{name}</span>
                      <span className="block truncate font-mono text-xs text-[#547792]">
                        {player.intraLogin ? `@${player.intraLogin}` : '42 player'}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
          {selectedEligibleId && (
            <div className="mt-4 flex flex-col gap-3 rounded-xl border border-[#94B4C1] bg-[#EAE0CF]/30 p-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm font-bold text-[#213448]">
                Confirm adding{' '}
                {teamAddCandidates.find((player) => player.id === selectedEligibleId)
                  ? `${teamAddCandidates.find((player) => player.id === selectedEligibleId).firstName || ''} ${teamAddCandidates.find((player) => player.id === selectedEligibleId).lastName || ''}`.trim()
                  : 'selected player'}{' '}
                to {activeTeam.name}?
              </p>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  className="!w-auto"
                  onClick={() => setSelectedEligibleId('')}
                  disabled={addingMember}
                >
                  Cancel
                </Button>
                <Button
                  size="sm"
                  className="!w-auto"
                  loading={addingMember}
                  onClick={async () => {
                    setAddingMember(true);
                    await onAddMember(activeTeam.id, selectedEligibleId);
                    setSelectedEligibleId('');
                    setAddingMember(false);
                  }}
                >
                  Confirm & Add
                </Button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Captain Own-Team Recruitment Card (ZERO UUID inputs — human-readable 42 Intra Login only!) */}
      {captainTeam && (
        <div className="rounded-2xl border-2 border-[#213448] bg-white p-5 shadow-2xs sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-4">
            <div>
              <span className="inline-block rounded-full bg-[#213448] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#EAE0CF]">
                Captain Recruitment · Own Team Only
              </span>
              <h3 className="mt-1.5 text-base font-extrabold text-[#213448]">
                Invite Eligible Player to {captainTeam.name}
              </h3>
              <p className="mt-0.5 text-xs leading-relaxed text-[#547792]">
                Your club is automatically verified from your captain membership (
                {captainTeam.rosterCount ?? captainTeam.members?.length ?? 0}/
                {captainTeam.maxPlayersPerTeam || tournament.maxPlayersPerTeam} players). Enter a{' '}
                {tournament.campus} student&apos;s 42 Intra username to send an invitation.
              </p>
            </div>
          </div>

          <form onSubmit={(e) => onSendInvite(e, captainTeam.id)} className="mt-4 space-y-4">
            {inviteError && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700"
              >
                {inviteError}
              </div>
            )}
            {inviteSuccess && (
              <div
                role="status"
                className="rounded-xl border border-[#94B4C1] bg-[#EAE0CF]/40 px-4 py-2.5 text-sm font-medium text-[#213448]"
              >
                {inviteSuccess}
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-3 sm:items-end">
              <div className="sm:col-span-2">
                <Input
                  id="players-captain-invite"
                  label="Student 42 Intra Login"
                  hint="Enter Intra username"
                  value={inviteIntraLogin}
                  onChange={(e) => setInviteIntraLogin(e.target.value)}
                  placeholder="e.g. ierrafiy"
                  required
                />
              </div>
              <Button type="submit" loading={sendingInvite}>
                {sendingInvite ? 'Sending...' : 'Send Team Invite'}
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Organizer Live Unassigned Eligible Players Directory (backed by GET /:tournamentId/eligible-players) */}
      {isOrganizer && (
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-6">
          <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#547792]">
                Free Agent Pool · {tournament.campus} Campus
              </p>
              <h3 className="mt-0.5 text-base font-extrabold text-[#213448]">
                Unassigned Eligible Players ({eligiblePlayers.length})
              </h3>
              <p className="mt-0.5 text-xs text-[#547792]">
                Active {tournament.campus} students not yet assigned to a club in{' '}
                <strong>{tournament.name}</strong>. Assign any eligible player as a club captain in
                the{' '}
                <button
                  type="button"
                  onClick={onGoToManagement}
                  className="font-bold text-[#213448] underline"
                >
                  Management tab
                </button>{' '}
                or from a club card.
              </p>
            </div>
            <div className="w-full sm:w-auto">
              <Button
                size="sm"
                variant="outline"
                className="sm:!w-auto"
                loading={loadingEligiblePlayers}
                onClick={onRefreshEligiblePlayers}
              >
                Refresh Pool
              </Button>
            </div>
          </div>

          {eligiblePlayers.length > 0 && (
            <div className="mt-4 max-w-md">
              <Input
                id="eligible-pool-search"
                label="Search unassigned players"
                value={eligibleSearch}
                onChange={(e) => setEligibleSearch(e.target.value)}
                placeholder="Search by name or @intra login..."
              />
            </div>
          )}

          {eligiblePlayersError && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700"
            >
              {eligiblePlayersError}
            </div>
          )}

          {loadingEligiblePlayers ? (
            <p className="mt-4 text-xs font-semibold text-[#547792]">
              Loading eligible players...
            </p>
          ) : eligiblePlayers.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-5 text-center text-xs text-[#547792]">
              No unassigned eligible players found for {tournament.campus} in this tournament.
            </div>
          ) : filteredEligiblePlayers.length === 0 ? (
            <p className="mt-4 text-xs text-[#547792]">
              No unassigned players match &ldquo;{eligibleSearch.trim()}&rdquo;.
            </p>
          ) : (
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {filteredEligiblePlayers.map((player) => (
                <div
                  key={player.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/50 p-3"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <PlayerAvatar player={player} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-[#213448]">
                        {`${player.firstName || ''} ${player.lastName || ''}`.trim() ||
                          player.intraLogin ||
                          'Player'}
                      </p>
                      <p className="truncate font-mono text-xs text-[#547792]">
                        {player.intraLogin ? `@${player.intraLogin}` : player.campus || '42 Student'}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full bg-[#EAE0CF] px-2.5 py-0.5 text-[10px] font-bold text-[#213448]">
                    Eligible
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
