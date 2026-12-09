import { Button } from '../../Button';
import { Input } from '../../Input';
import { formatCompetitionDate } from '../../../utils/tournamentTheme';
import { PlayerAvatar, TeamCrest } from '../TournamentVisuals';

export function PlayerMyTeamSection({
  tournament,
  theme,
  user,
  myTeam,
  isCaptain,
  groupName,
  refreshingRoster,
  onRefreshRoster,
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
  onOpenPlayer,
}) {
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
                  className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${
                    isReady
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
        <section className="rounded-2xl border-2 border-[#213448] bg-white p-5 shadow-2xs sm:p-6">
          <div className="border-b border-slate-100 pb-3">
            <span className="inline-block rounded-full bg-[#213448] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#EAE0CF]">
              Captain Controls · Own Team Only
            </span>
            <h4 className="mt-1.5 text-base font-extrabold text-[#213448]">
              Add Eligible Player to {myTeam.name}
            </h4>
            <p className="mt-0.5 text-xs text-[#547792]">
              Add active {tournament.campus} students by their 42 Intra username. The player must not already belong to another team in this tournament.
            </p>
          </div>

          <form onSubmit={(e) => onSendInvite(e, myTeam.id)} className="mt-4 space-y-3">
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
                  id="my-team-captain-invite"
                  label="Student 42 Intra Login"
                  hint="Enter Intra username"
                  value={inviteIntraLogin}
                  onChange={(e) => setInviteIntraLogin(e.target.value)}
                  placeholder="e.g. ierrafiy"
                  required
                />
              </div>
              <Button type="submit" loading={sendingInvite}>
                {sendingInvite ? 'Adding player...' : 'Add Player'}
              </Button>
            </div>
          </form>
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

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {members.map((member) => {
            const p = member.user;
            const uid = p?.id || member.userId;
            const isSelf = uid === user.id;
            const displayName = p
              ? `${p.firstName || ''} ${p.lastName || ''}`.trim() || p.intraLogin || 'Player'
              : 'Player';

            return (
              <div
                key={member.id || uid}
                className={`flex items-center justify-between gap-3 rounded-xl border p-3.5 ${
                  isSelf ? 'border-[#547792] bg-[#EAE0CF]/25' : 'border-slate-200 bg-slate-50/60'
                }`}
              >
                <button
                  type="button"
                  onClick={() =>
                    onOpenPlayer({
                      user: p,
                      role: member.role,
                      teamName: myTeam.name,
                      groupName,
                      joinedAt: member.joinedAt,
                    })
                  }
                  className="flex min-w-0 items-center gap-3 text-left transition hover:opacity-85"
                >
                  <PlayerAvatar player={p} size="md" />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="truncate text-sm font-bold text-[#213448]">{displayName}</p>
                      {isSelf && (
                        <span className="rounded bg-[#547792] px-1.5 py-0.5 text-[9px] font-bold uppercase text-white">
                          You
                        </span>
                      )}
                    </div>
                    <p className="truncate font-mono text-xs text-[#547792]">
                      {p?.intraLogin ? `@${p.intraLogin}` : p?.campus || tournament.campus}
                    </p>
                    {member.joinedAt && (
                      <p className="mt-0.5 text-[10px] text-[#547792]">
                        Joined {formatCompetitionDate(member.joinedAt)}
                      </p>
                    )}
                  </div>
                </button>

                <div className="flex shrink-0 flex-col items-end gap-1.5">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                      member.role === 'CAPTAIN'
                        ? 'bg-[#213448] text-[#EAE0CF]'
                        : 'bg-slate-200/70 text-[#547792]'
                    }`}
                  >
                    {member.role}
                  </span>

                  {isCaptain && member.role !== 'CAPTAIN' && !isSelf && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="!w-auto border-red-200 px-2.5 py-1 text-[11px] text-red-700 hover:bg-red-50"
                      loading={removingUserId === uid}
                      onClick={() => {
                        if (
                          window.confirm(
                            `Remove ${displayName} from ${myTeam.name}? This removes only the team membership.`
                          )
                        ) {
                          onRemoveMember(myTeam.id, uid);
                        }
                      }}
                    >
                      Remove
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
