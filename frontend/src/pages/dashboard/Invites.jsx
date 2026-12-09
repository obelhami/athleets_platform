import { useEffect, useState } from 'react';
import { Button } from '../../components/Button';
import { getMyInvites, respondToInvite } from '../../services/auth';

export function Invites() {
  const [invites, setInvites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [respondingId, setRespondingId] = useState(null);
  const [success, setSuccess] = useState('');

  async function loadInvites() {
    setError('');
    setLoading(true);
    try {
      const data = await getMyInvites();
      setInvites(data?.invites || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadInvites();
  }, []);

  async function handleInviteAction(inviteId, action) {
    setError('');
    setSuccess('');
    setRespondingId(inviteId);
    try {
      const data = await respondToInvite(inviteId, action);
      setSuccess(data?.message || (action === 'ACCEPT' ? 'Invitation accepted.' : 'Invitation declined.'));
      await loadInvites();
    } catch (err) {
      setError(err.message);
    } finally {
      setRespondingId(null);
    }
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6">
      <div className="mb-4 flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-lg font-bold tracking-tight text-[#213448]">
            Your Team Invitations
          </h2>
          <p className="text-sm text-[#547792]">
            Invitations received from team captains.
          </p>
        </div>
        <div className="w-full sm:w-28">
          <Button variant="outline" size="sm" onClick={loadInvites} disabled={loading}>
            Refresh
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
          {invites.map((invite) => (
            <div
              key={invite.id}
              className="flex flex-col justify-between gap-3 rounded-lg border border-slate-200 p-4 sm:flex-row sm:items-center"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-[#213448]">
                  {invite.team?.name || 'Team Invitation'}
                </p>
                <p className="break-words text-xs text-[#547792]">
                  Tournament: {invite.tournament?.name || 'Tournament'} · Status:{' '}
                  {invite.status}
                </p>
                {invite.team?.logoUrl && (
                  <p className="mt-1 truncate text-xs text-[#547792]">
                    Team crest available
                  </p>
                )}
                <p className="mt-1 text-xs text-[#547792]">
                  Invited by:{' '}
                  {invite.invitedBy
                    ? `${invite.invitedBy.firstName || ''} ${invite.invitedBy.lastName || ''}`.trim() ||
                      invite.invitedBy.intraLogin ||
                      'Team manager'
                    : 'Team manager'}
                  {invite.createdAt
                    ? ` · ${new Date(invite.createdAt).toLocaleDateString()}`
                    : ''}
                </p>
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
          ))}
        </div>
      )}
    </div>
  );
}
