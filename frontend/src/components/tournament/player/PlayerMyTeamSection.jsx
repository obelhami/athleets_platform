import { useMemo, useState } from 'react';
import { Button } from '../../Button';
import { formatCompetitionDate } from '../../../utils/tournamentTheme';
import { TeamCrest } from '../TournamentVisuals';
import { FootballPlayerCard } from '../FootballPlayerCard';
import { CaptainInvitePlayerPanel } from './CaptainInvitePlayerPanel';
import { useToast } from '../../../context/ToastContext';

const INVITE_STATUS_STYLES = {
  PENDING: 'border-amber-300 bg-amber-50 text-amber-800',
  ACCEPTED: 'border-emerald-300 bg-emerald-50 text-emerald-800',
  DECLINED: 'border-slate-300 bg-slate-100 text-slate-600',
  CANCELLED: 'border-red-200 bg-red-50 text-red-700',
};

export function PlayerMyTeamSection({
  tournament,
  theme,
  user,
  myTeam,
  isCaptain,
  groupName,
  refreshingRoster,
  onRefreshRoster,
  sendingInvite,
  inviteError,
  inviteSuccess,
  onClearInviteFeedback,
  onSendInvite,
  teamInvites = [],
  loadingTeamInvites = false,
  teamInvitesError = '',
  onRefreshTeamInvites,
  cancellingInviteId = null,
  onCancelTeamInvite,
  removingUserId,
  rosterActionError,
  rosterActionSuccess,
  onRemoveMember,
  onOpenPlayer,
  playerStatsById = {},
  playerCardThemesById = {},
  isMarketOpen = false,
  marketSession = null,
  marketRemainingMs = 0,
  loadingMarketStatus = false,
  onRefreshMarketStatus,
}) {
  const { confirm } = useToast();
  const [showInviteHistory, setShowInviteHistory] = useState(false);

  const pendingInvitesList = useMemo(
    () => (teamInvites || []).filter((inv) => inv.status === 'PENDING'),
    [teamInvites]
  );

  const pastInvitesList = useMemo(
    () => (teamInvites || []).filter((inv) => inv.status !== 'PENDING'),
    [teamInvites]
  );

  if (!myTeam) return null;

  const members = myTeam.members || [];
  const rosterCount = myTeam.rosterCount ?? members.length;
  const minPlayers = myTeam.minPlayersPerTeam || tournament.minPlayersPerTeam || 5;
  const maxPlayers = myTeam.maxPlayersPerTeam || tournament.maxPlayersPerTeam || 10;
  const isReady = rosterCount >= minPlayers;
  const fillPct = Math.min(100, Math.round((rosterCount / maxPlayers) * 100));

  return (
    <div className="space-y-6">
      {/* My Team Locker Room Banner */}
      <section className={`relative overflow-hidden rounded-2xl border border-slate-200 p-5 text-white shadow-sm sm:p-6 ${theme.heroBg}`}>
        <div className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${theme.heroAccentBar}`} />

        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-4">
            <TeamCrest team={myTeam} size="lg" />
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-[#EAE0CF] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#213448]">
                  {isCaptain ? 'Team Captain' : 'Squad Member'}
                </span>
                {groupName && (
                  <span className="rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-[10px] font-bold text-[#EAE0CF]">
                    {groupName}
                  </span>
                )}
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${isReady
                    ? 'border-emerald-300/60 bg-emerald-500/20 text-emerald-100'
                    : 'border-white/25 bg-white/10 text-[#EAE0CF]'
                    }`}
                >
                  {isReady ? 'Match Ready' : `Need ${Math.max(0, minPlayers - rosterCount)} more`}
                </span>
              </div>

              <h3 className="break-words text-2xl font-extrabold tracking-tight text-white">
                {myTeam.name}
              </h3>
              <p className="text-xs text-[#94B4C1]">
                {tournament.name} · {rosterCount} / {maxPlayers} squad spots filled
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={refreshingRoster}
            onClick={() => onRefreshRoster(myTeam.id)}
            className="inline-flex min-h-[38px] shrink-0 items-center justify-center rounded-lg border border-white/25 bg-white/10 px-4 py-2 text-xs font-bold text-white transition hover:bg-white/20 disabled:opacity-60"
          >
            {refreshingRoster ? 'Syncing...' : 'Refresh Squad'}
          </button>
        </div>

        {/* Squad Readiness Bar */}
        <div className="mt-5 space-y-1.5 border-t border-white/10 pt-4">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[#94B4C1]">Squad Capacity</span>
            <span className="font-bold text-[#EAE0CF]">
              {rosterCount} / {maxPlayers} (Min {minPlayers})
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-white/15">
            <div
              className={`h-full rounded-full ${theme.progressFill}`}
              style={{ width: `${fillPct}%` }}
            />
          </div>
        </div>
      </section>

      {/* Captain Own-Team Recruitment (Strictly for Verified CAPTAIN of this team) */}
      {isCaptain && (
        <CaptainInvitePlayerPanel
          tournament={tournament}
          myTeam={myTeam}
          isCaptain={isCaptain}
          isMarketOpen={isMarketOpen}
          marketSession={marketSession}
          marketRemainingMs={marketRemainingMs}
          loadingMarketStatus={loadingMarketStatus}
          onRefreshMarketStatus={onRefreshMarketStatus}
          teamInvites={teamInvites}
          sendingInvite={sendingInvite}
          inviteError={inviteError}
          inviteSuccess={inviteSuccess}
          onClearFeedback={onClearInviteFeedback}
          onSendInvite={onSendInvite}
          onOpenPlayer={onOpenPlayer}
        />
      )}

      {/* Captain Sent & Pending Team Invitations */}
      {isCaptain && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#547792]">
                Team Invitations
              </p>
              <h4 className="mt-0.5 text-base font-extrabold text-[#213448]">
                Pending Invitations ({pendingInvitesList.length})
              </h4>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {pastInvitesList.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowInviteHistory((prev) => !prev)}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#547792] transition hover:border-[#94B4C1] hover:text-[#213448]"
                >
                  {showInviteHistory
                    ? 'Hide Past Invites'
                    : `Show History (${pastInvitesList.length})`}
                </button>
              )}
              {onRefreshTeamInvites && (
                <button
                  type="button"
                  disabled={loadingTeamInvites}
                  onClick={() => onRefreshTeamInvites(myTeam.id)}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#213448] transition hover:border-[#94B4C1] hover:bg-slate-50 disabled:opacity-60"
                >
                  {loadingTeamInvites ? 'Syncing...' : 'Refresh'}
                </button>
              )}
            </div>
          </div>

          {teamInvitesError && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700"
            >
              {teamInvitesError}
            </div>
          )}

          {loadingTeamInvites && teamInvites.length === 0 ? (
            <p className="mt-4 text-xs font-semibold text-[#547792]">
              Loading team invitations...
            </p>
          ) : pendingInvitesList.length === 0 && !showInviteHistory ? (
            <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-5 text-center text-xs text-[#547792]">
              No pending invitations. Click <strong>+ Invite Player</strong> above to search and
              invite eligible {tournament.campus} students.
            </div>
          ) : (
            <div className="mt-4 space-y-2.5">
              {(showInviteHistory ? teamInvites : pendingInvitesList).map((inv) => {
                const invitedUser = inv.user;
                const invitedName = invitedUser
                  ? `${invitedUser.firstName || ''} ${invitedUser.lastName || ''}`.trim() ||
                  invitedUser.intraLogin ||
                  'Player'
                  : 'Player';
                const statusBadge =
                  INVITE_STATUS_STYLES[inv.status] ||
                  'border-slate-200 bg-slate-100 text-slate-700';

                return (
                  <FootballPlayerCard
                    key={inv.id}
                    variant="compact"
                    player={invitedUser}
                    role="PLAYER"
                    team={myTeam}
                    subtitle={
                      inv.createdAt ? `Sent ${formatCompetitionDate(inv.createdAt)}` : undefined
                    }
                    onClick={() =>
                      onOpenPlayer &&
                      onOpenPlayer({
                        user: invitedUser,
                        role: 'PLAYER',
                        team: myTeam,
                        teamName:
                          inv.status === 'PENDING'
                            ? `Invited to ${myTeam.name}`
                            : myTeam.name,
                        groupName,
                      })
                    }
                    badge={
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${statusBadge}`}
                      >
                        {inv.status}
                      </span>
                    }
                    actions={
                      inv.status === 'PENDING' && onCancelTeamInvite ? (
                        <button
                          type="button"
                          disabled={cancellingInviteId === inv.id}
                          onClick={async () => {
                            const ok = await confirm({
                              title: 'Cancel Pending Invitation',
                              message: `Cancel the pending squad invitation sent to ${invitedName}?`,
                              confirmLabel: 'Cancel Invite',
                              tone: 'warning',
                            });
                            if (ok) {
                              onCancelTeamInvite(inv.id, myTeam.id);
                            }
                          }}
                          className="rounded-lg border border-red-400/60 bg-red-500/20 px-2.5 py-1 text-[11px] font-bold text-red-100 transition hover:bg-red-500/35 disabled:opacity-60"
                        >
                          {cancellingInviteId === inv.id ? 'Cancelling...' : 'Cancel'}
                        </button>
                      ) : null
                    }
                  />
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Squad Roster */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:p-6">
        <div className="border-b border-slate-100 pb-3">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#547792]">
            Confirmed Roster
          </p>
          <h4 className="mt-0.5 text-base font-extrabold text-[#213448]">
            Squad Members ({members.length})
          </h4>
        </div>

        {rosterActionError && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700"
          >
            {rosterActionError}
          </div>
        )}
        {rosterActionSuccess && (
          <div
            role="status"
            className="mt-4 rounded-xl border border-[#94B4C1] bg-[#EAE0CF]/40 px-4 py-2.5 text-sm font-medium text-[#213448]"
          >
            {rosterActionSuccess}
          </div>
        )}

        <div className="mt-5 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {members.map((member) => {
            const p = member.user;
            const uid = p?.id || member.userId;
            const isSelf = uid === user.id;
            const displayName = p
              ? `${p.firstName || ''} ${p.lastName || ''}`.trim() || p.intraLogin || 'Player'
              : 'Player';
            const memberStats = uid ? playerStatsById[uid] || null : null;
            const memberCardTheme = uid ? playerCardThemesById[uid] || 'elite' : 'elite';

            return (
              <FootballPlayerCard
                key={member.id || uid}
                variant="full"
                theme={memberCardTheme}
                player={p}
                role={member.role}
                team={myTeam}
                teamName={myTeam.name}
                groupName={groupName}
                stats={memberStats}
                isSelf={isSelf}
                subtitle={
                  member.joinedAt ? `Joined ${formatCompetitionDate(member.joinedAt)}` : ''
                }
                testId={`my-team-player-card-${uid}`}
                onClick={() =>
                  onOpenPlayer({
                    user: p,
                    role: member.role,
                    team: myTeam,
                    teamName: myTeam.name,
                    groupName,
                    joinedAt: member.joinedAt,
                    stats: memberStats,
                    cardTheme: memberCardTheme,
                  })
                }
                actions={
                  isCaptain && member.role !== 'CAPTAIN' && !isSelf ? (
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#547792]">
                        Squad Action
                      </span>
                      <button
                        type="button"
                        disabled={removingUserId === uid}
                        onClick={async () => {
                          const ok = await confirm({
                            title: 'Remove Squad Member',
                            message: `Remove ${displayName} from ${myTeam.name}? This removes only their team membership.`,
                            confirmLabel: 'Remove Player',
                            tone: 'danger',
                          });
                          if (ok) {
                            onRemoveMember(myTeam.id, uid);
                          }
                        }}
                        className="rounded-lg border border-red-200 bg-red-50 px-3 py-1 text-xs font-bold text-red-700 transition hover:border-red-300 hover:bg-red-100 disabled:opacity-60"
                      >
                        {removingUserId === uid ? 'Removing...' : 'Remove'}
                      </button>
                    </div>
                  ) : null
                }
              />
            );
          })}
        </div>
      </section>
    </div>
  );
}
