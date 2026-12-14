import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../../components/Button';
import {
  PlayerAvatar,
  PlayerProfileModal,
  TeamCrest,
} from '../../components/tournament/TournamentVisuals';
import { getMyInvites, getTournamentTeams, respondToInvite } from '../../services/auth';
import { useToast } from '../../context/ToastContext';
import {
  dispatchInvitesUpdated,
  INVITES_UPDATED_EVENT,
} from '../../components/NotificationBell';
import { buildTournamentUrl } from '../../utils/tournamentRoutes';

const INVITE_STATUS_BADGES = {
  PENDING: 'border-amber-300 bg-amber-50 text-amber-800',
  ACCEPTED: 'border-emerald-300 bg-emerald-50 text-emerald-800',
  DECLINED: 'border-slate-300 bg-slate-100 text-slate-600',
  CANCELLED: 'border-red-200 bg-red-50 text-red-700',
};

export function Invites() {
  const { toast } = useToast();
  const [invites, setInvites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [respondingId, setRespondingId] = useState(null);
  const [success, setSuccess] = useState('');
  const [activePlayerEntry, setActivePlayerEntry] = useState(null);

  async function loadInvites() {
    setError('');
    setLoading(true);
    try {
      const data = await getMyInvites();
      const rawInvites = data?.invites || [];

      // Enrich invitedBy with real 42 Intra avatarUrl from existing tournament teams endpoint when omitted by /invites/me
      const tournamentIds = Array.from(
        new Set(
          rawInvites
            .filter((inv) => inv.invitedBy?.id && !inv.invitedBy.avatarUrl && (inv.tournament?.id || inv.tournamentId))
            .map((inv) => inv.tournament?.id || inv.tournamentId)
        )
      );

      if (tournamentIds.length > 0) {
        const avatarByUserId = new Map();
        const teamResults = await Promise.allSettled(
          tournamentIds.map((tId) => getTournamentTeams(tId))
        );
        for (const result of teamResults) {
          if (result.status !== 'fulfilled') continue;
          for (const team of result.value?.teams || []) {
            for (const member of team.members || []) {
              const u = member.user;
              if (u?.id && u.avatarUrl) {
                avatarByUserId.set(u.id, u.avatarUrl);
              }
            }
          }
        }

        setInvites(
          rawInvites.map((inv) =>
            inv.invitedBy?.id && !inv.invitedBy.avatarUrl && avatarByUserId.has(inv.invitedBy.id)
              ? {
                  ...inv,
                  invitedBy: {
                    ...inv.invitedBy,
                    avatarUrl: avatarByUserId.get(inv.invitedBy.id),
                  },
                }
              : inv
          )
        );
      } else {
        setInvites(rawInvites);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadInvites();
    const handleSync = () => loadInvites();
    window.addEventListener(INVITES_UPDATED_EVENT, handleSync);
    return () => window.removeEventListener(INVITES_UPDATED_EVENT, handleSync);
  }, []);

  async function handleInviteAction(inviteId, action) {
    setError('');
    setSuccess('');
    setRespondingId(inviteId);
    try {
      const data = await respondToInvite(inviteId, action);
      const message =
        data?.message || (action === 'ACCEPT' ? 'Invitation accepted.' : 'Invitation declined.');
      setSuccess(message);
      toast.success(message);
      dispatchInvitesUpdated({ inviteId, action });
      await loadInvites();
    } catch (err) {
      setError(err.message);
      toast.error(err.message || 'Failed to respond to invitation.');
    } finally {
      setRespondingId(null);
    }
  }

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6">
      <div className="mb-5 flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-lg font-bold tracking-tight text-[#213448]">
            Team Invitations
          </h2>
          <p className="mt-0.5 text-sm text-[#547792]">
            Invitations from team captains. Accept an invitation to join the squad.
          </p>
        </div>
        <div className="w-full sm:w-auto">
          <Button variant="outline" size="sm" className="sm:!w-auto" onClick={loadInvites} disabled={loading}>
            {loading ? 'Refreshing...' : 'Refresh'}
          </Button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}
      {success && (
        <div
          role="status"
          className="mb-4 rounded-lg border border-[#94B4C1] bg-[#EAE0CF]/40 px-4 py-3 text-sm text-[#213448]"
        >
          {success}
        </div>
      )}

      {loading ? (
        <p className="text-sm text-[#547792]">Loading invitations...</p>
      ) : invites.length === 0 ? (
        <p className="text-sm text-[#547792]">
          You have no team invitations yet.
        </p>
      ) : (
        <div className="space-y-3">
          {invites.map((invite) => {
            const statusClasses =
              INVITE_STATUS_BADGES[invite.status] ||
              'border-slate-200 bg-slate-100 text-slate-700';
            const inviterName = invite.invitedBy
              ? `${invite.invitedBy.firstName || ''} ${invite.invitedBy.lastName || ''}`.trim() ||
                invite.invitedBy.intraLogin ||
                'Team Captain'
              : 'Team Captain';

            return (
              <div
                key={invite.id}
                className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50/40 p-4 sm:flex-row sm:items-center"
              >
                <div className="flex min-w-0 items-start gap-3.5">
                  <TeamCrest team={invite.team} size="md" />
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-sm font-extrabold text-[#213448]">
                        {invite.team?.name || 'Team Invitation'}
                      </p>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${statusClasses}`}
                      >
                        {invite.status}
                      </span>
                    </div>

                    <p className="break-words text-xs text-[#547792]">
                      {invite.tournament?.id ? (
                        <Link
                          to={buildTournamentUrl(invite.tournament)}
                          className="font-semibold text-[#213448] underline-offset-2 hover:underline"
                        >
                          {invite.tournament.name}
                        </Link>
                      ) : (
                        <span>{invite.tournament?.name || 'Tournament'}</span>
                      )}
                      {invite.createdAt
                        ? ` · Sent ${new Date(invite.createdAt).toLocaleDateString()}`
                        : ''}
                    </p>

                    <div className="flex flex-wrap items-center gap-2 pt-0.5 text-xs text-[#547792]">
                      <span>Invited by</span>
                      {invite.invitedBy ? (
                        <button
                          type="button"
                          onClick={() =>
                            setActivePlayerEntry({
                              user: invite.invitedBy,
                              role: 'CAPTAIN',
                              teamName: invite.team?.name || 'Team',
                            })
                          }
                          className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-slate-200 bg-white py-0.5 pl-0.5 pr-2.5 text-xs font-semibold text-[#213448] transition hover:border-[#94B4C1]"
                        >
                          <PlayerAvatar key={invite.invitedBy.id} player={invite.invitedBy} size="xs" />
                          <span className="truncate">{inviterName}</span>
                          {invite.invitedBy.intraLogin && (
                            <span className="truncate font-mono text-[11px] text-[#547792]">
                              @{invite.invitedBy.intraLogin}
                            </span>
                          )}
                        </button>
                      ) : (
                        <span className="font-semibold text-[#213448]">{inviterName}</span>
                      )}
                    </div>
                  </div>
                </div>

                {invite.status === 'PENDING' && (
                  <div className="flex flex-col gap-2 min-[360px]:flex-row sm:shrink-0">
                    <div className="flex-1 sm:w-24 sm:flex-none">
                      <Button
                        size="sm"
                        loading={respondingId === invite.id}
                        onClick={() => handleInviteAction(invite.id, 'ACCEPT')}
                      >
                        Accept
                      </Button>
                    </div>
                    <div className="flex-1 sm:w-24 sm:flex-none">
                      <Button
                        size="sm"
                        variant="outline"
                        loading={respondingId === invite.id}
                        onClick={() => handleInviteAction(invite.id, 'DECLINE')}
                      >
                        Decline
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <PlayerProfileModal
        entry={activePlayerEntry}
        onClose={() => setActivePlayerEntry(null)}
      />
    </div>
  );
}
