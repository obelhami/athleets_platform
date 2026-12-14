import { useMemo, useState } from 'react';
import { Button } from '../Button';
import { Input } from '../Input';
import {
  canManageTeamRoster,
  canManageTournamentForUser,
  isTeamCaptainForUser,
} from '../../utils/permissions';
import { FootballPlayerCard } from './FootballPlayerCard';
import { TeamSelect } from './selectors/TeamSelect';
import { useToast } from '../../context/ToastContext';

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
  playerStatsById = {},
  playerCardThemesById = {},
  isMarketOpen = false,
  loadingMarketStatus = false,
  onRefreshMarketStatus,
}) {
  const { confirm } = useToast();
  const [searchQuery, setSearchQuery] = useState('');
  const [captainsOnly, setCaptainsOnly] = useState(false);
  const [eligibleSearch, setEligibleSearch] = useState('');
  const [addPlayerSearch, setAddPlayerSearch] = useState('');
  const [selectedEligibleId, setSelectedEligibleId] = useState('');
  const [addingMember, setAddingMember] = useState(false);

  const isOrganizer = canManageTournamentForUser(user, tournament);
  const isLeague = tournament?.format === 'LIGA';
  const isTerminalStatus =
    tournament?.status === 'COMPLETED' || tournament?.status === 'CANCELLED';
  const isRegistrationOpen = tournament?.status === 'REGISTRATION';
  const isAuthorizedCaptain = Boolean(captainTeam && isTeamCaptainForUser(captainTeam, user));
  const canCaptainAddPlayer =
    isAuthorizedCaptain && !isTerminalStatus && (isRegistrationOpen || isMarketOpen);
  const isRosterAdditionWindowOpen =
    !isTerminalStatus && (isRegistrationOpen || isMarketOpen);
  const canManageAnyTeam = canManageTeamRoster(user, null, tournament);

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
        const team =
          teamById.get(p.teamId) ||
          (p.teamName || p.teamLogoUrl
            ? {
                id: p.teamId,
                name: p.teamName || 'Club',
                logoUrl: p.teamLogoUrl || null,
                groupId: p.groupId || null,
              }
            : null);
        return {
          key: `${p.teamId}:${p.memberId || p.id}`,
          memberId: p.memberId,
          userId: p.id,
          role: p.role,
          joinedAt: p.joinedAt,
          teamId: p.teamId,
          team,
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
          team,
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
  const canAddToActiveTeam = Boolean(
    activeTeam && canManageTeamRoster(user, activeTeam, tournament) && isRosterAdditionWindowOpen
  );
  const teamAddCandidates = useMemo(() => {
    if (!activeTeam) return [];
    const memberIds = new Set(
      (activeTeam.members || []).map((member) => member.user?.id || member.userId)
    );
    return (eligiblePlayers || []).filter((player) => !memberIds.has(player.id));
  }, [activeTeam, eligiblePlayers]);
  const filteredTeamAddCandidates = useMemo(() => {
    const q = addPlayerSearch.trim().replace(/^@+/, '').toLowerCase();
    if (!q) return teamAddCandidates;
    return teamAddCandidates.filter((p) => {
      const fullName = `${p.firstName || ''} ${p.lastName || ''}`.toLowerCase();
      const login = (p.intraLogin || '').toLowerCase();
      return fullName.includes(q) || login.includes(q);
    });
  }, [teamAddCandidates, addPlayerSearch]);

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5">
        <div className="flex flex-col gap-4 border-b border-slate-100 pb-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-lg font-bold tracking-tight text-[#213448]">
                Players ({filteredEntries.length})
              </h3>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setCaptainsOnly((prev) => !prev)}
                className={`min-h-[38px] rounded-lg border px-3 py-1.5 text-xs font-bold transition ${captainsOnly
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
          /* Collectible Football Player Cards Grid (Mobile through Desktop) */
          <div className="mt-5 grid justify-items-center gap-6 sm:grid-cols-2 sm:justify-items-stretch lg:grid-cols-3 xl:grid-cols-4">
            {filteredEntries.map((entry) => {
              const p = entry.user;
              const fullName = p
                ? `${p.firstName || ''} ${p.lastName || ''}`.trim() || p.intraLogin || 'Player'
                : 'Player';
              const canRemove =
                isOrganizer || (entry.isCaptainOfThisTeam && entry.role !== 'CAPTAIN');
              const entryStats = entry.userId ? playerStatsById[entry.userId] || null : null;
              const entryCardTheme = entry.userId
                ? playerCardThemesById[entry.userId] || 'elite'
                : 'elite';

              return (
                <FootballPlayerCard
                  key={entry.key}
                  variant="full"
                  theme={entryCardTheme}
                  player={p}
                  role={entry.role}
                  team={entry.team}
                  teamName={entry.teamName}
                  groupName={entry.groupName}
                  stats={entryStats}
                  testId={`players-tab-card-${entry.userId}`}
                  onClick={() =>
                    onOpenPlayer({ ...entry, stats: entryStats, cardTheme: entryCardTheme })
                  }
                  actions={
                    <div className="flex w-full items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          onOpenPlayer({ ...entry, stats: entryStats, cardTheme: entryCardTheme })
                        }
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-bold text-[#213448] transition hover:border-[#547792] hover:bg-[#EAE0CF]/30"
                      >
                        Profile
                      </button>
                      {canRemove && (
                        <button
                          type="button"
                          disabled={removingUserId === entry.userId}
                          onClick={async () => {
                            const ok = await confirm({
                              title: 'Remove Squad Member',
                              message: `Remove ${fullName} from ${entry.teamName}? This removes only their team membership.`,
                              confirmLabel: 'Remove Player',
                              tone: 'danger',
                            });
                            if (ok) {
                              onRemoveMember(entry.teamId, entry.userId);
                            }
                          }}
                          className="rounded-lg border border-red-200 bg-red-50 px-3 py-1 text-xs font-bold text-red-700 transition hover:border-red-300 hover:bg-red-100 disabled:opacity-60"
                        >
                          {removingUserId === entry.userId ? 'Removing...' : 'Remove'}
                        </button>
                      )}
                    </div>
                  }
                />
              );
            })}
          </div>
        )}
      </div>

      {((activeTeam && canManageTeamRoster(user, activeTeam, tournament)) ||
        (canManageAnyTeam && teams.length > 0)) && (
        <section
          id="add-player-panel"
          data-testid="add-player-panel"
          className="rounded-2xl border border-[#94B4C1]/70 bg-white p-4 shadow-2xs sm:p-6"
        >
          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#547792]">
                {activeTeam ? `Add Player · ${activeTeam.name}` : 'Add Player to Club'}
              </p>
              <h3 className="mt-0.5 text-base font-extrabold text-[#213448]">
                {activeTeam
                  ? 'Select an eligible platform player'
                  : 'Choose a club to add players to its squad'}
              </h3>
            </div>
            {!isRegistrationOpen && isMarketOpen && !isTerminalStatus && (
              <span className="rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-emerald-800">
                Market Open
              </span>
            )}
          </div>

          {!activeTeam ? (
            <div className="mt-4 max-w-md">
              <TeamSelect
                id="players-add-team-select"
                label="Target Club"
                teams={teams}
                value={selectedTeamId}
                onChange={(teamId) => {
                  setSelectedTeamId(teamId);
                  setSelectedEligibleId('');
                }}
                resolveGroupName={resolveGroupName}
                hideGroupLabels={isLeague}
                allowClear
                emptyMessage="No clubs registered in this tournament yet."
              />
            </div>
          ) : !isRosterAdditionWindowOpen && !loadingMarketStatus ? (
            <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-[#547792]">
              {isTerminalStatus
                ? `Player additions are disabled because this tournament is ${tournament.status}.`
                : 'Tournament registration is closed and the tournament market is currently CLOSED. Open the market to allow player additions.'}
            </div>
          ) : loadingEligiblePlayers ? (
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
            <>
              {teamAddCandidates.length > 0 && (
                <div className="mt-4 max-w-md">
                  <Input
                    id="add-player-search"
                    label="Search eligible players"
                    value={addPlayerSearch}
                    onChange={(e) => setAddPlayerSearch(e.target.value)}
                    placeholder="Search by name or @intra login..."
                  />
                </div>
              )}
              {filteredTeamAddCandidates.length === 0 ? (
                <p className="mt-4 text-xs text-[#547792]">
                  No eligible players match &ldquo;{addPlayerSearch.trim()}&rdquo;.
                </p>
              ) : (
                <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredTeamAddCandidates.map((player) => {
                    const selected = selectedEligibleId === player.id;
                    return (
                      <FootballPlayerCard
                        key={player.id}
                        variant="compact"
                        player={player}
                        selected={selected}
                        subtitle={player.campus ? `${player.campus} Campus` : '42 Player'}
                        onClick={() => setSelectedEligibleId(player.id)}
                        badge={
                          selected ? (
                            <span className="rounded-full bg-[#EAE0CF] px-2 py-0.5 text-[10px] font-extrabold text-[#213448]">
                              Selected
                            </span>
                          ) : null
                        }
                      />
                    );
                  })}
                </div>
              )}
            </>
          )}
          {selectedEligibleId && canAddToActiveTeam && (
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
                    disabled={!canAddToActiveTeam}
                    onClick={async () => {
                      if (!canAddToActiveTeam) return;
                      setAddingMember(true);
                      await onAddMember(activeTeam.id, selectedEligibleId);
                      setSelectedEligibleId('');
                      setAddingMember(false);
                    }}
                  >
                    Confirm &amp; Add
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
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-block rounded-full bg-[#213448] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#EAE0CF]">
                  Captain Recruitment · Own Team Only
                </span>
                {!isRegistrationOpen && isMarketOpen && !isTerminalStatus && (
                  <span className="rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-emerald-800">
                    Market Open
                  </span>
                )}
              </div>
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
            {onRefreshMarketStatus && !isRegistrationOpen && !isTerminalStatus && (
              <button
                type="button"
                disabled={loadingMarketStatus}
                onClick={onRefreshMarketStatus}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#547792] hover:border-[#94B4C1] hover:text-[#213448] disabled:opacity-60"
              >
                {loadingMarketStatus ? 'Checking...' : 'Check Market'}
              </button>
            )}
          </div>

          {!canCaptainAddPlayer && !loadingMarketStatus && (
            <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-[#547792]">
              {isTerminalStatus
                ? `Player additions are closed because this tournament is ${tournament.status}.`
                : 'Tournament registration is closed and the tournament market is currently CLOSED. Player additions will unlock while the market is open.'}
            </div>
          )}

          <form
            onSubmit={(e) => {
              if (!canCaptainAddPlayer) {
                e.preventDefault();
                return;
              }
              onSendInvite(e, captainTeam.id);
            }}
            className="mt-4 space-y-4"
          >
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
                  disabled={!canCaptainAddPlayer || loadingMarketStatus}
                  required
                />
              </div>
              <Button
                type="submit"
                loading={sendingInvite}
                disabled={!canCaptainAddPlayer || loadingMarketStatus}
              >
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
                <FootballPlayerCard
                  key={player.id}
                  variant="compact"
                  player={player}
                  subtitle={player.campus ? `${player.campus} Campus` : '42 Student'}
                  onClick={() =>
                    onOpenPlayer({
                      user: player,
                      role: 'PLAYER',
                      teamName: 'Unassigned (Eligible)',
                    })
                  }
                  badge={
                    <span className="shrink-0 rounded-full bg-[#EAE0CF] px-2.5 py-0.5 text-[10px] font-extrabold text-[#213448]">
                      Eligible
                    </span>
                  }
                />
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
