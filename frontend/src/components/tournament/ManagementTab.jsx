import { useMemo, useState } from 'react';
import { Button } from '../Button';
import { Input } from '../Input';
import {
  ROLES,
  canAssignCaptain,
  canCreateGroups,
  canCreateTeams,
  canManageTournamentConfig,
  canManageTournamentForUser,
  isTeamCaptainForUser,
  isTournamentOrganizer,
} from '../../utils/permissions';
import { PlayerAvatar, TeamCrest } from './TournamentVisuals';
import { FootballPlayerCard } from './FootballPlayerCard';
import { TournamentLifecyclePanel } from './TournamentLifecyclePanel';
import { buildCaptainCandidatesForTeam } from './selectors/AssignCaptainModal';
import { GroupSelect } from './selectors/GroupSelect';
import { PlayerSelect } from './selectors/PlayerSelect';
import { TeamSelect } from './selectors/TeamSelect';
import { TeamLogoPicker } from './selectors/TeamLogoPicker';

const MATCH_STAGES = [
  'LIGA',
  'GROUP',
  'ROUND_OF_16',
  'QUARTER_FINAL',
  'SEMI_FINAL',
  'PLAYOFF',
  'FINAL',
];

const LEAGUE_MATCH_STAGES = ['LIGA', 'PLAYOFF', 'FINAL'];

function getTeamCaptainMember(team) {
  return (team?.members || []).find((m) => m.role === 'CAPTAIN') || null;
}

export function ManagementTab({
  tournament,
  user,
  teams,
  groups,
  matches,
  captainTeam,
  isTournamentOwner,
  canManageLifecycle = false,
  updatingStatus = false,
  onTransitionStatus,
  resolveGroupName,
  // Create Team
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
  // Create Group & Assign Team to Group
  groupName,
  setGroupName,
  creatingGroup,
  generatingMissingGroups = false,
  onGenerateMissingGroups,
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
  onOpenEditTeamModal,
  onRequestDeleteTeam,
  // Assign Captain
  captainTeamId,
  setCaptainTeamId,
  captainCandidateId,
  setCaptainCandidateId,
  loadingCaptainTeam,
  onRefreshCaptainTeam,
  assigningCaptain,
  captainError,
  captainSuccess,
  onAssignCaptain,
  // Captain Invite / Remove (own team only)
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
  // Market
  marketType,
  setMarketType,
  marketClosesAt,
  setMarketClosesAt,
  updatingMarket,
  marketError,
  marketSuccess,
  onMarketUpdate,
  // Match creation
  matchForm,
  setMatchForm,
  creatingMatch,
  matchError,
  matchSuccess,
  onCreateMatch,
  onRequestDeleteMatch,
  onOpenPlayer,
  playerStatsById = {},
  playerCardThemesById = {},
  isMarketOpen = false,
  loadingMarketStatus = false,
  onRefreshMarketStatus,
}) {
  const [confirmingCaptain, setConfirmingCaptain] = useState(false);
  const [showInitialCaptainPicker, setShowInitialCaptainPicker] = useState(false);

  const isLeague = tournament?.format === 'LIGA';
  const stageOptions = isLeague ? LEAGUE_MATCH_STAGES : MATCH_STAGES;
  const targetGroupCount = Number(tournament?.groupCount) || 0;
  const groupsComplete = !isLeague && targetGroupCount > 0 && groups.length >= targetGroupCount;
  const missingGroupsCount =
    !isLeague && targetGroupCount > 0 ? Math.max(0, targetGroupCount - groups.length) : 0;
  const canManageThisTournament = canManageTournamentForUser(user, tournament);
  const isOrganizer = isTournamentOrganizer(user.role);
  const allowCreateTeams = canCreateTeams(user.role) && canManageThisTournament;
  const allowCreateGroups = canCreateGroups(user.role) && canManageThisTournament && !isLeague;
  const allowAssignCaptain = canAssignCaptain(user.role) && canManageThisTournament;
  const allowConfig = canManageTournamentConfig(user.role) && canManageThisTournament;
  const isCancelledTournament = tournament?.status === 'CANCELLED';

  const captainTargetTeam = teams.find((t) => t.id === captainTeamId) || null;
  const currentCaptain = getTeamCaptainMember(captainTargetTeam);

  const unassignedCandidates = useMemo(
    () =>
      (eligiblePlayers || []).map((p) => ({
        id: p.id,
        firstName: p.firstName || '',
        lastName: p.lastName || '',
        intraLogin: p.intraLogin || '',
        avatarUrl: p.avatarUrl || null,
        campus: p.campus || tournament?.campus || '',
        currentTeamName: '',
        teamRole: null,
        disabled: false,
      })),
    [eligiblePlayers, tournament?.campus]
  );

  const captainCandidates = useMemo(
    () => buildCaptainCandidatesForTeam(captainTargetTeam, tournament?.campus),
    [captainTargetTeam, tournament?.campus]
  );

  const selectedCaptainPlayer = useMemo(
    () => captainCandidates.find((p) => p.id === captainCandidateId) || null,
    [captainCandidates, captainCandidateId]
  );

  // Strictly Captain-only view (not SUPER_USER / BDS)
  if (!isOrganizer) {
    if (!captainTeam) {
      return (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-2xs">
          <h3 className="text-base font-extrabold text-[#213448]">Management Access Restricted</h3>
          <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-[#547792]">
            Only SUPER_USER, BDS coordinators, or a team&apos;s designated CAPTAIN (for their own
            team) can access management controls.
          </p>
        </div>
      );
    }

    const rosterMembers = captainTeam.members || [];
    const isAuthorizedCaptain = isTeamCaptainForUser(captainTeam, user);
    const isTerminalStatus =
      tournament?.status === 'COMPLETED' || tournament?.status === 'CANCELLED';
    const isRegistrationOpen = tournament?.status === 'REGISTRATION';
    const canAddPlayer =
      isAuthorizedCaptain && !isTerminalStatus && (isRegistrationOpen || isMarketOpen);

    return (
      <div className="space-y-6">
        <div className="rounded-2xl border-2 border-[#213448] bg-white p-5 shadow-2xs sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-block rounded-full bg-[#213448] px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#EAE0CF]">
                  Team Captain Management
                </span>
                {!isRegistrationOpen && isMarketOpen && !isTerminalStatus && (
                  <span className="rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-emerald-800">
                    Market Open
                  </span>
                )}
              </div>
              <h3 className="mt-2 text-lg font-extrabold text-[#213448]">
                {captainTeam.name} — Squad Management
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#547792]">
                Your club (<strong className="text-[#213448]">{captainTeam.name}</strong>) is
                verified automatically from your account membership. Invite eligible{' '}
                {tournament.campus} campus students by their 42 Intra username or manage current
                squad members.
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

          {!canAddPlayer && !loadingMarketStatus && (
            <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-[#547792]">
              {isTerminalStatus
                ? `Player additions are disabled because this tournament is ${tournament.status}.`
                : 'Tournament registration is closed and the tournament market is currently CLOSED. Player additions will unlock automatically while the market is open.'}
            </div>
          )}

          <form
            onSubmit={(e) => {
              if (!canAddPlayer) {
                e.preventDefault();
                return;
              }
              onSendInvite(e, captainTeam.id);
            }}
            className="mt-5 space-y-4"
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
                  id="mgmt-captain-invite"
                  label="Student 42 Intra Login"
                  hint="Enter Intra username"
                  value={inviteIntraLogin}
                  onChange={(e) => setInviteIntraLogin(e.target.value)}
                  placeholder="e.g. ierrafiy"
                  disabled={!canAddPlayer || loadingMarketStatus}
                  required
                />
              </div>
              <Button
                type="submit"
                loading={sendingInvite}
                disabled={!canAddPlayer || loadingMarketStatus}
              >
                {sendingInvite ? 'Sending invite...' : 'Invite Player'}
              </Button>
            </div>
          </form>

          {/* Current Own-Team Squad */}
          <div className="mt-6 border-t border-slate-100 pt-5">
            <h4 className="text-sm font-extrabold text-[#213448]">
              Your Current Squad ({rosterMembers.length} / {tournament.maxPlayersPerTeam})
            </h4>

            {rosterActionError && (
              <div
                role="alert"
                className="mt-3 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700"
              >
                {rosterActionError}
              </div>
            )}
            {rosterActionSuccess && (
              <div
                role="status"
                className="mt-3 rounded-xl border border-[#94B4C1] bg-[#EAE0CF]/40 px-4 py-2.5 text-sm font-medium text-[#213448]"
              >
                {rosterActionSuccess}
              </div>
            )}

            <div className="mt-3 space-y-2.5">
              {rosterMembers.map((member) => {
                const p = member.user;
                const uid = p?.id || member.userId;
                const memberStats = uid ? playerStatsById[uid] || null : null;
                const memberCardTheme = uid ? playerCardThemesById[uid] || 'elite' : 'elite';

                return (
                  <FootballPlayerCard
                    key={member.id || uid}
                    variant="compact"
                    theme={memberCardTheme}
                    player={p}
                    role={member.role}
                    team={captainTeam}
                    stats={memberStats}
                    onClick={() =>
                      onOpenPlayer({
                        user: p,
                        role: member.role,
                        team: captainTeam,
                        teamName: captainTeam.name,
                        joinedAt: member.joinedAt,
                        stats: memberStats,
                        cardTheme: memberCardTheme,
                      })
                    }
                    actions={
                      member.role !== 'CAPTAIN' ? (
                        <button
                          type="button"
                          disabled={removingUserId === uid}
                          onClick={() => onRemoveMember(captainTeam.id, uid)}
                          className="rounded-lg border border-red-400/60 bg-red-500/20 px-2.5 py-1 text-[11px] font-bold text-red-100 transition hover:bg-red-500/35 disabled:opacity-60"
                        >
                          {removingUserId === uid ? 'Removing...' : 'Remove'}
                        </button>
                      ) : null
                    }
                  />
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Organizer Management Hub (SUPER_USER & BDS — ZERO manual UUID inputs!)
  return (
    <div className="space-y-6">
      <TournamentLifecyclePanel
        tournament={tournament}
        canManageLifecycle={canManageLifecycle}
        updatingStatus={updatingStatus}
        onTransitionStatus={onTransitionStatus}
      />

      {!isTournamentOwner && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50/80 px-4 py-3.5 text-xs leading-relaxed text-amber-950">
          <span className="font-bold">Campus Access Restriction:</span> This tournament belongs to{' '}
          <strong>{tournament?.campus || 'another campus'}</strong>. As BDS, you can view it and
          fully manage all tournaments, clubs, logos, groups, matches, and markets within your own
          campus ({user?.campus || 'your campus'}).
        </div>
      )}

      {/* Row 1: Create Team + Assign Captain */}
      <div className="grid gap-6 lg:grid-cols-2">
        {allowCreateTeams && (
          <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:p-6">
            <div className="border-b border-slate-100 pb-3">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#547792]">
                1 · Club Registration
              </p>
              <h3 className="mt-0.5 text-base font-extrabold text-[#213448]">Create Club</h3>
              <p className="mt-0.5 text-xs text-[#547792]">
                {isLeague ? (
                  <>
                    Automatically added to the <strong>{tournament.name}</strong> single league (
                    {tournament.campus}) — no group assignment required.
                  </>
                ) : (
                  <>
                    Automatically linked to <strong>{tournament.name}</strong> ({tournament.campus}
                    ).
                  </>
                )}
              </p>
            </div>

            {teamFormError && (
              <div
                role="alert"
                className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700"
              >
                {teamFormError}
              </div>
            )}
            {teamFormSuccess && (
              <div
                role="status"
                className="mt-4 rounded-xl border border-[#94B4C1] bg-[#EAE0CF]/40 px-4 py-2.5 text-sm font-medium text-[#213448]"
              >
                {teamFormSuccess}
              </div>
            )}

            <form onSubmit={onCreateTeam} className="mt-4 space-y-4">
              <Input
                id="mgmt-team-name"
                label="Club name"
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
                placeholder="Atlas Lions 1337"
                required
              />
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-[#213448]">Club Crest / Logo</p>
                <TeamLogoPicker
                  idPrefix="mgmt-team-logo"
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
                    {showInitialCaptainPicker ? 'Hide player picker' : 'Select eligible player'}
                  </button>
                </div>

                {showInitialCaptainPicker && (
                  <div className="mt-3">
                    <PlayerSelect
                      id="mgmt-initial-captain-select"
                      label={`Eligible ${tournament.campus} Players`}
                      players={unassignedCandidates}
                      value={initialCaptainId}
                      onChange={(playerId) => setInitialCaptainId(playerId)}
                      loading={loadingEligiblePlayers}
                      error={eligiblePlayersError}
                      onRetry={onRefreshEligiblePlayers}
                      disabled={creatingTeam || tournament.status !== 'REGISTRATION'}
                      emptyTitle={`No unassigned players available for ${tournament.campus}`}
                      emptyDescription="You can create the club now and assign a captain later."
                    />
                  </div>
                )}
              </div>

              <Button
                type="submit"
                loading={creatingTeam}
                disabled={tournament.status !== 'REGISTRATION'}
              >
                {creatingTeam ? 'Creating club...' : 'Create Club'}
              </Button>
            </form>
          </section>
        )}

        {allowAssignCaptain && (
          <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:p-6">
            <div className="border-b border-slate-100 pb-3">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#547792]">
                2 · Leadership
              </p>
              <h3 className="mt-0.5 text-base font-extrabold text-[#213448]">
                Assign or Replace Team Captain
              </h3>
              <p className="mt-0.5 text-xs text-[#547792]">
                Choose a club and pick an eligible player by name &amp; avatar.
              </p>
            </div>

            {captainError && (
              <div
                role="alert"
                className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700"
              >
                {captainError}
              </div>
            )}
            {captainSuccess && (
              <div
                role="status"
                className="mt-4 rounded-xl border border-[#94B4C1] bg-[#EAE0CF]/40 px-4 py-2.5 text-sm font-medium text-[#213448]"
              >
                {captainSuccess}
              </div>
            )}

            <div className="mt-4 space-y-4">
              <TeamSelect
                id="mgmt-captain-team"
                label="Select Club"
                teams={teams}
                value={captainTeamId}
                onChange={(teamId) => {
                  setCaptainTeamId(teamId);
                  setCaptainCandidateId('');
                  setConfirmingCaptain(false);
                  if (teamId && onRefreshCaptainTeam) {
                    onRefreshCaptainTeam(teamId);
                  }
                }}
                resolveGroupName={resolveGroupName}
                hideGroupLabels={isLeague}
                emptyMessage="Create a club first to assign its captain."
              />

              {captainTargetTeam && (
                <>
                  <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <PlayerAvatar player={currentCaptain?.user} size="sm" />
                    <div className="min-w-0 text-xs">
                      <p className="font-semibold text-[#547792]">Current Captain</p>
                      <p className="truncate font-bold text-[#213448]">
                        {currentCaptain?.user
                          ? `${currentCaptain.user.firstName} ${currentCaptain.user.lastName}${
                              currentCaptain.user.intraLogin
                                ? ` (@${currentCaptain.user.intraLogin})`
                                : ''
                            }`
                          : 'No captain assigned yet'}
                      </p>
                    </div>
                  </div>

                  <PlayerSelect
                    id="mgmt-captain-player-select"
                    label="Select Eligible Team Member"
                    helperText={`Only existing active members of ${captainTargetTeam.name} can be designated as captain.`}
                    players={captainCandidates}
                    value={captainCandidateId}
                    onChange={(playerId) => {
                      setCaptainCandidateId(playerId);
                      setConfirmingCaptain(false);
                    }}
                    loading={loadingCaptainTeam}
                    error={eligiblePlayersError}
                    onRetry={onRefreshEligiblePlayers}
                    disabled={isCancelledTournament || assigningCaptain}
                    emptyTitle={`No eligible members in ${captainTargetTeam.name}`}
                    emptyDescription="Add an eligible player to this team's squad first before assigning or changing its captain."
                  />

                  {confirmingCaptain && selectedCaptainPlayer && (
                    <div className="rounded-xl border-2 border-[#547792] bg-[#EAE0CF]/40 p-3.5 text-xs text-[#213448]">
                      <p className="font-bold uppercase tracking-wider">
                        {currentCaptain ? 'Confirm Captain Replacement' : 'Confirm Assignment'}
                      </p>
                      <p className="mt-1 text-sm">
                        {currentCaptain ? 'Replace current captain with' : 'Assign'}{' '}
                        <strong>
                          {`${selectedCaptainPlayer.firstName || ''} ${selectedCaptainPlayer.lastName || ''}`.trim() ||
                            selectedCaptainPlayer.intraLogin}
                        </strong>{' '}
                        as captain of <strong>{captainTargetTeam.name}</strong>?
                      </p>
                      {currentCaptain?.user && (
                        <p className="mt-1 text-xs text-[#547792]">
                          {currentCaptain.user.firstName} {currentCaptain.user.lastName} will remain
                          on the squad as a regular player.
                        </p>
                      )}
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          className="!w-auto"
                          loading={assigningCaptain}
                          onClick={async (e) => {
                            await onAssignCaptain(e);
                            setConfirmingCaptain(false);
                          }}
                        >
                          {assigningCaptain
                            ? 'Updating...'
                            : currentCaptain
                              ? 'Confirm Change Captain'
                              : 'Confirm Assign Captain'}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="!w-auto"
                          disabled={assigningCaptain}
                          onClick={() => setConfirmingCaptain(false)}
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  )}

                  {!confirmingCaptain && (
                    <Button
                      type="button"
                      disabled={
                        !captainCandidateId ||
                        isCancelledTournament ||
                        assigningCaptain
                      }
                      onClick={() => setConfirmingCaptain(true)}
                    >
                      {currentCaptain ? 'Review & Change Captain' : 'Review & Assign Captain'}
                    </Button>
                  )}
                </>
              )}
            </div>
          </section>
        )}
      </div>

      {/* Registered Clubs Management (Edit Club & Logo / Remove Team for LIGA & GROUPS) */}
      {allowCreateTeams && teams.length > 0 && (onOpenEditTeamModal || onRequestDeleteTeam) && (
        <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:p-6">
          <div className="border-b border-slate-100 pb-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#547792]">
              Club Directory Control
            </p>
            <h3 className="mt-0.5 text-base font-extrabold text-[#213448]">
              Manage Registered Clubs ({teams.length})
            </h3>
            <p className="mt-0.5 text-xs text-[#547792]">
              Edit club names, update unique tournament crests, or remove a club from{' '}
              {tournament?.name || 'this tournament'}.
            </p>
          </div>

          <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {teams.map((t) => {
              const captainMember = getTeamCaptainMember(t);
              const groupLabel = !isLeague && resolveGroupName ? resolveGroupName(t.groupId) : '';
              return (
                <div
                  key={t.id}
                  className="flex min-w-0 items-center justify-between gap-2.5 rounded-xl border border-slate-200 bg-[#F7F9FB] px-3 py-2.5"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-2.5">
                    <TeamCrest team={t} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-extrabold text-[#213448]">{t.name}</p>
                      <p className="truncate text-[11px] text-[#547792]">
                        {t._count?.members ?? t.members?.length ?? 0} players
                        {groupLabel ? ` · ${groupLabel}` : ''}
                        {captainMember?.user
                          ? ` · Capt: ${captainMember.user.firstName || captainMember.user.intraLogin}`
                          : ''}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {onOpenEditTeamModal && (
                      <button
                        type="button"
                        onClick={() => onOpenEditTeamModal(t)}
                        className="cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#213448] transition hover:border-[#94B4C1]"
                      >
                        Edit
                      </button>
                    )}
                    {onRequestDeleteTeam && (
                      <button
                        type="button"
                        data-testid={`mgmt-delete-team-btn-${t.id}`}
                        onClick={() => onRequestDeleteTeam(t)}
                        className="cursor-pointer rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-700 transition hover:bg-red-100"
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Row 2: Group Draw (Auto-groups complete -> hide manual Create Group form) */}
      {allowCreateGroups && (
        <div className={`grid gap-6 ${groupsComplete ? '' : 'lg:grid-cols-2'}`}>
          {!groupsComplete && (
            <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:p-6">
              <div className="border-b border-slate-100 pb-3">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#547792]">
                  3 · Group Stage
                </p>
                <h3 className="mt-0.5 text-base font-extrabold text-[#213448]">
                  {missingGroupsCount > 0
                    ? `Generate Missing Groups (${missingGroupsCount})`
                    : 'Create Group'}
                </h3>
                <p className="mt-0.5 text-xs text-[#547792]">
                  {missingGroupsCount > 0
                    ? `${groups.length} of ${targetGroupCount} configured groups exist for ${tournament.name}.`
                    : `Automatically linked to ${tournament.name}.`}
                </p>
              </div>

              {groupFormError && (
                <div
                  role="alert"
                  className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700"
                >
                  {groupFormError}
                </div>
              )}
              {groupFormSuccess && (
                <div
                  role="status"
                  className="mt-4 rounded-xl border border-[#94B4C1] bg-[#EAE0CF]/40 px-4 py-2.5 text-sm font-medium text-[#213448]"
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
                    id="mgmt-group-name"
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
            </section>
          )}

          <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#547792]">
                  {groupsComplete ? '3' : '4'} · Group Draw
                </p>
                <h3 className="mt-0.5 text-base font-extrabold text-[#213448]">
                  Assign Club to Group
                </h3>
                <p className="mt-0.5 text-xs text-[#547792]">
                  Select both group and club by name.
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
                className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700"
              >
                {assignGroupError}
              </div>
            )}
            {assignGroupSuccess && (
              <div
                role="status"
                className="mt-4 rounded-xl border border-[#94B4C1] bg-[#EAE0CF]/40 px-4 py-2.5 text-sm font-medium text-[#213448]"
              >
                {assignGroupSuccess}
              </div>
            )}

            <form onSubmit={onAssignTeamToGroup} className="mt-4 space-y-4">
              <GroupSelect
                id="mgmt-assign-group"
                label="Group"
                groups={groups}
                value={assignGroupId}
                onChange={(groupId) => setAssignGroupId(groupId)}
                emptyMessage="Create a group first before assigning clubs."
              />

              <TeamSelect
                id="mgmt-assign-team"
                label="Unassigned Club"
                teams={teams}
                value={assignTeamId}
                onChange={(teamId) => setAssignTeamId(teamId)}
                resolveGroupName={resolveGroupName}
                disableAssignedToGroup
                allowClear
                emptyMessage="Create a club first before assigning it to a group."
              />

              <Button
                type="submit"
                loading={assigningGroupTeam}
                disabled={!assignGroupId || !assignTeamId}
              >
                {assigningGroupTeam ? 'Assigning...' : 'Add Club to Group'}
              </Button>
            </form>

            {onRequestRemoveTeamFromGroup && groups.some((g) => (g.teams || []).length > 0) && (
              <div className="mt-5 space-y-3 border-t border-slate-100 pt-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#547792]">
                  Current Group Assignments
                </p>
                <div className="space-y-2.5">
                  {groups.map((group) => {
                    const assigned = (group.teams || [])
                      .map((gt) => {
                        const live = teams.find((t) => t.id === gt.id);
                        return live ? { ...gt, ...live } : gt;
                      })
                      .filter((team) => team.groupId === undefined || team.groupId === group.id);
                    if (assigned.length === 0) return null;

                    return (
                      <div
                        key={group.id}
                        className="rounded-xl border border-slate-200 bg-slate-50/70 p-3"
                      >
                        <div className="mb-2 flex items-center justify-between gap-2">
                          <span className="text-xs font-extrabold text-[#213448]">{group.name}</span>
                          <span className="rounded-full bg-[#EAE0CF]/70 px-2 py-0.5 text-[10px] font-bold text-[#213448]">
                            {assigned.length} {assigned.length === 1 ? 'club' : 'clubs'}
                          </span>
                        </div>
                        <div className="space-y-1.5">
                          {assigned.map((team) => (
                            <div
                              key={team.id}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200/80 bg-white px-3 py-2"
                            >
                              <span className="truncate text-xs font-bold text-[#213448]">
                                {team.name}
                              </span>
                              <button
                                type="button"
                                onClick={() => onRequestRemoveTeamFromGroup(group, team)}
                                className="inline-flex min-h-[28px] shrink-0 items-center rounded-md border border-[#94B4C1] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#213448] transition hover:border-[#213448] hover:bg-[#EAE0CF]/45"
                              >
                                Remove from Group
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {/* Row 3: Schedule Match (using TeamSelect + GroupSelect) & Transfer Market */}
      {allowConfig && (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:p-6">
            <div className="border-b border-slate-100 pb-3">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#547792]">
                {isLeague ? '3' : groupsComplete ? '4' : '5'} · Matchday Fixtures
              </p>
              <h3 className="mt-0.5 text-base font-extrabold text-[#213448]">
                {isLeague ? 'Schedule League Match' : 'Schedule Fixture'}
              </h3>
              <p className="mt-0.5 text-xs text-[#547792]">
                Select home and away clubs by name; club IDs are resolved automatically.
              </p>
            </div>

            {matchError && (
              <div
                role="alert"
                className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700"
              >
                {matchError}
              </div>
            )}
            {matchSuccess && (
              <div
                role="status"
                className="mt-4 rounded-xl border border-[#94B4C1] bg-[#EAE0CF]/40 px-4 py-2.5 text-sm font-medium text-[#213448]"
              >
                {matchSuccess}
              </div>
            )}

            {teams.length < 2 ? (
              <p className="mt-4 text-xs text-[#547792]">
                Register at least 2 clubs in this tournament to schedule fixtures.
              </p>
            ) : (
              <form onSubmit={onCreateMatch} className="mt-4 space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <TeamSelect
                    id="match-home"
                    label="Home Club"
                    teams={teams}
                    value={matchForm.homeTeamId}
                    excludeTeamId={matchForm.awayTeamId}
                    resolveGroupName={resolveGroupName}
                    hideGroupLabels={isLeague}
                    allowClear
                    onChange={(teamId) =>
                      setMatchForm((prev) => ({ ...prev, homeTeamId: teamId }))
                    }
                  />

                  <TeamSelect
                    id="match-away"
                    label="Away Club"
                    teams={teams}
                    value={matchForm.awayTeamId}
                    excludeTeamId={matchForm.homeTeamId}
                    resolveGroupName={resolveGroupName}
                    hideGroupLabels={isLeague}
                    allowClear
                    onChange={(teamId) =>
                      setMatchForm((prev) => ({ ...prev, awayTeamId: teamId }))
                    }
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="match-stage"
                      className="block text-xs font-semibold text-[#213448]"
                    >
                      Stage
                    </label>
                    <select
                      id="match-stage"
                      value={matchForm.stage}
                      onChange={(e) => setMatchForm((prev) => ({ ...prev, stage: e.target.value }))}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-[#213448]"
                    >
                      {stageOptions.map((stage) => (
                        <option key={stage} value={stage}>
                          {stage}
                        </option>
                      ))}
                    </select>
                  </div>

                  <Input
                    id="match-round"
                    label="Round"
                    type="number"
                    min={1}
                    value={matchForm.roundNumber}
                    onChange={(e) =>
                      setMatchForm((prev) => ({ ...prev, roundNumber: e.target.value }))
                    }
                    required
                  />
                </div>

                {!isLeague && groups.length > 0 && (
                  <GroupSelect
                    id="match-group"
                    label="Group (optional)"
                    groups={groups}
                    value={matchForm.groupId}
                    optional
                    onChange={(groupId) => setMatchForm((prev) => ({ ...prev, groupId }))}
                  />
                )}

                <Input
                  id="match-scheduled-at"
                  label="Kickoff Date & Time (optional)"
                  type="datetime-local"
                  value={matchForm.scheduledAt}
                  onChange={(e) =>
                    setMatchForm((prev) => ({ ...prev, scheduledAt: e.target.value }))
                  }
                />

                <Button
                  type="submit"
                  loading={creatingMatch}
                  disabled={!matchForm.homeTeamId || !matchForm.awayTeamId}
                >
                  {creatingMatch ? 'Scheduling...' : 'Schedule Match'}
                </Button>
              </form>
            )}

            {matches.length > 0 && (
              <div className="mt-4 space-y-2 border-t border-slate-100 pt-3">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#547792]">
                  Recently Scheduled Fixtures ({matches.length})
                </p>
                {matches.map((m) => (
                  <div
                    key={m.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-xs"
                  >
                    <span className="font-bold text-[#213448]">
                      {m.homeTeam?.name || 'Home'} vs {m.awayTeam?.name || 'Away'}
                    </span>
                    <div className="flex items-center gap-2.5">
                      <span className="text-[#547792]">
                        {m.stage} · Rd {m.roundNumber}
                      </span>
                      {canManageConfig && typeof onRequestDeleteMatch === 'function' && (
                        <button
                          type="button"
                          onClick={() => onRequestDeleteMatch(m)}
                          data-testid={`mgmt-delete-match-${m.id}`}
                          className="cursor-pointer rounded-md border border-red-200 bg-red-50 px-2 py-0.5 text-[11px] font-bold text-red-700 transition hover:border-red-300 hover:bg-red-100"
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:p-6">
            <div className="border-b border-slate-100 pb-3">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#547792]">
                {isLeague ? '4' : groupsComplete ? '5' : '6'} · Transfer Window
              </p>
              <h3 className="mt-0.5 text-base font-extrabold text-[#213448]">
                Transfer Market Control
              </h3>
              <p className="mt-0.5 text-xs text-[#547792]">
                Manage Winter and Summer transfer windows while the competition is active.
              </p>
            </div>

            {marketError && (
              <div
                role="alert"
                className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700"
              >
                {marketError}
              </div>
            )}
            {marketSuccess && (
              <div
                role="status"
                className="mt-4 rounded-xl border border-[#94B4C1] bg-[#EAE0CF]/40 px-4 py-2.5 text-sm font-medium text-[#213448]"
              >
                {marketSuccess}
              </div>
            )}

            <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
              <p className="font-bold text-[#213448]">
                Current Market Status:{' '}
                <span className="text-[#547792]">
                  {tournament.activeMarketType || 'Closed'}
                </span>
              </p>
              <p className="mt-1 text-[#547792]">
                {tournament.status === 'ONGOING'
                  ? 'Open a Winter or Summer market window to allow mid-season captain transfers.'
                  : `Tournament is currently in ${tournament.status} status. Transfer markets can only be opened while a tournament is ONGOING.`}
              </p>
            </div>

            {tournament.status === 'ONGOING' && (
              <div className="mt-4 space-y-3.5">
                <div className="space-y-1.5">
                  <label
                    htmlFor="mgmt-market-type"
                    className="block text-xs font-semibold text-[#213448]"
                  >
                    Market Window
                  </label>
                  <select
                    id="mgmt-market-type"
                    value={marketType}
                    onChange={(e) => setMarketType(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#213448]"
                  >
                    <option value="WINTER_MARKET">WINTER_MARKET</option>
                    <option value="SUMMER_MARKET">SUMMER_MARKET</option>
                  </select>
                </div>

                <Input
                  id="mgmt-market-closes"
                  label="Closes at (optional)"
                  type="datetime-local"
                  value={marketClosesAt}
                  onChange={(e) => setMarketClosesAt(e.target.value)}
                />

                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    className="!w-auto flex-1"
                    loading={updatingMarket}
                    onClick={() => onMarketUpdate(marketType)}
                  >
                    Open Market
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="!w-auto flex-1"
                    disabled={updatingMarket}
                    onClick={() => onMarketUpdate(null)}
                  >
                    Close Market
                  </Button>
                </div>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
