import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  getMyInvites,
  getMyNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  respondToInvite,
} from '../services/auth';
import { ROLES } from '../utils/permissions';
import { useToast } from '../context/ToastContext';
import { PlayerAvatar, TeamCrest } from './tournament/TournamentVisuals';
import { buildTournamentUrl } from '../utils/tournamentRoutes';

export const INVITES_UPDATED_EVENT = 'athleets:invites-updated';
const POLL_INTERVAL_MS = 15000;

export function dispatchInvitesUpdated(detail = {}) {
  window.dispatchEvent(new CustomEvent(INVITES_UPDATED_EVENT, { detail }));
}

function formatTimestamp(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function BellIcon({ className = 'h-4 w-4' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
      />
    </svg>
  );
}

export function NotificationBell({ user }) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [invites, setInvites] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [unreadMarketCount, setUnreadMarketCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const [error, setError] = useState('');
  const [respondingId, setRespondingId] = useState(null);
  const [markingAllRead, setMarkingAllRead] = useState(false);
  const containerRef = useRef(null);
  const isPlayer = user?.role === ROLES.PLAYER;

  const fetchNotifications = useCallback(
    async ({ silent = false } = {}) => {
      if (!isPlayer) return;
      if (!silent) {
        setLoading(true);
      }
      setError('');
      try {
        const [invitesRes, marketNotifsRes] = await Promise.allSettled([
          getMyInvites(),
          getMyNotifications(),
        ]);

        if (invitesRes.status === 'fulfilled') {
          setInvites(Array.isArray(invitesRes.value?.invites) ? invitesRes.value.invites : []);
        } else if (!silent) {
          setError(invitesRes.reason?.message || 'Could not load notifications.');
        }

        if (marketNotifsRes.status === 'fulfilled') {
          const list = Array.isArray(marketNotifsRes.value?.notifications)
            ? marketNotifsRes.value.notifications
            : [];
          setNotifications(list);
          setUnreadMarketCount(
            typeof marketNotifsRes.value?.unreadCount === 'number'
              ? marketNotifsRes.value.unreadCount
              : list.filter((n) => !n.readAt).length
          );
        }

        setHasLoadedOnce(true);
      } catch (err) {
        if (!silent) {
          setError(err.message || 'Could not load notifications.');
        }
      } finally {
        if (!silent) {
          setLoading(false);
        }
      }
    },
    [isPlayer]
  );

  // Initial fetch + periodic polling + focus/visibility/custom-event sync
  useEffect(() => {
    if (!isPlayer) return undefined;

    fetchNotifications({ silent: false });

    const intervalId = setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchNotifications({ silent: true });
      }
    }, POLL_INTERVAL_MS);

    const handleFocus = () => fetchNotifications({ silent: true });
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        fetchNotifications({ silent: true });
      }
    };
    const handleExternalUpdate = () => fetchNotifications({ silent: true });

    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener(INVITES_UPDATED_EVENT, handleExternalUpdate);

    return () => {
      clearInterval(intervalId);
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener(INVITES_UPDATED_EVENT, handleExternalUpdate);
    };
  }, [isPlayer, fetchNotifications]);

  // Refetch immediately when opening dropdown
  useEffect(() => {
    if (open && isPlayer) {
      fetchNotifications({ silent: hasLoadedOnce });
    }
  }, [open, isPlayer, hasLoadedOnce, fetchNotifications]);

  // Close on click outside or Escape
  useEffect(() => {
    if (!open) return undefined;

    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  if (!isPlayer) {
    return null;
  }

  const unreadCount = invites.length + unreadMarketCount;
  const totalItems = invites.length + notifications.length;

  async function handleRespond(invite, action) {
    setRespondingId(invite.id);
    setError('');
    try {
      const data = await respondToInvite(invite.id, action);
      setInvites((prev) => prev.filter((item) => item.id !== invite.id));
      toast.success(
        data?.message ||
          (action === 'ACCEPT'
            ? `You joined ${invite.team?.name || 'the team'}.`
            : 'Invitation rejected.')
      );
      dispatchInvitesUpdated({
        inviteId: invite.id,
        tournamentId: invite.tournament?.id || invite.tournamentId,
        action,
      });
      await fetchNotifications({ silent: true });
    } catch (err) {
      const msg = err.message || 'Failed to respond to invitation.';
      setError(msg);
      toast.error(msg);
      await fetchNotifications({ silent: true });
    } finally {
      setRespondingId(null);
    }
  }

  async function handleMarkRead(notification) {
    if (!notification?.id || notification.readAt) return;
    try {
      const data = await markNotificationRead(notification.id);
      const readAt = data?.notification?.readAt || new Date().toISOString();
      setNotifications((prev) =>
        prev.map((item) => (item.id === notification.id ? { ...item, readAt } : item))
      );
      if (typeof data?.unreadCount === 'number') {
        setUnreadMarketCount(data.unreadCount);
      } else {
        setUnreadMarketCount((prev) => Math.max(0, prev - 1));
      }
    } catch (err) {
      toast.error(err.message || 'Could not update notification.');
    }
  }

  async function handleMarkAllRead() {
    if (markingAllRead || unreadMarketCount === 0) return;
    setMarkingAllRead(true);
    try {
      await markAllNotificationsRead();
      const nowIso = new Date().toISOString();
      setNotifications((prev) => prev.map((item) => ({ ...item, readAt: item.readAt || nowIso })));
      setUnreadMarketCount(0);
    } catch (err) {
      toast.error(err.message || 'Could not mark notifications as read.');
    } finally {
      setMarkingAllRead(false);
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={unreadCount > 0 ? `Notifications (${unreadCount} unread)` : 'Notifications'}
        aria-expanded={open}
        aria-haspopup="dialog"
        data-testid="notification-bell-button"
        className={`relative flex min-h-[40px] min-w-[40px] cursor-pointer items-center justify-center rounded-xl border transition-colors ${
          open
            ? 'border-[#213448] bg-[#213448] text-[#EAE0CF]'
            : 'border-slate-200 bg-slate-50 text-[#213448] hover:border-[#94B4C1] hover:bg-[#EAE0CF]/30'
        }`}
      >
        <BellIcon className="h-[18px] w-[18px]" />
        {unreadCount > 0 && (
          <span
            data-testid="notification-unread-count"
            className="absolute -right-1.5 -top-1.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-extrabold text-white shadow-sm ring-2 ring-white"
          >
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Player notifications"
          data-testid="notification-dropdown"
          className="fixed left-3 right-3 top-16 z-50 overflow-hidden rounded-2xl border border-[#94B4C1]/35 bg-white shadow-2xl sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[25rem]"
        >
          {/* Dropdown Header */}
          <div className="flex items-center justify-between gap-2 bg-[#213448] px-4 py-3 text-[#EAE0CF]">
            <div className="flex min-w-0 items-center gap-2">
              <BellIcon className="h-4 w-4 shrink-0 text-[#94B4C1]" />
              <h2 className="truncate text-sm font-bold tracking-tight">Notifications</h2>
              <span className="rounded-full bg-[#547792]/50 px-2 py-0.5 text-[11px] font-bold text-[#EAE0CF]">
                {unreadCount}
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {unreadMarketCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  disabled={markingAllRead}
                  className="cursor-pointer rounded-lg px-2 py-1 text-[11px] font-semibold text-[#EAE0CF] transition-colors hover:bg-white/10 disabled:opacity-50"
                >
                  {markingAllRead ? 'Saving...' : 'Mark read'}
                </button>
              )}
              <button
                type="button"
                onClick={() => fetchNotifications({ silent: false })}
                disabled={loading}
                aria-label="Refresh notifications"
                className="cursor-pointer rounded-lg p-1.5 text-[#94B4C1] transition-colors hover:bg-white/10 hover:text-white disabled:opacity-50"
              >
                <svg
                  className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                  />
                </svg>
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close notifications"
                className="cursor-pointer rounded-lg p-1.5 text-[#94B4C1] transition-colors hover:bg-white/10 hover:text-white"
              >
                <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="border-b border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700"
            >
              {error}
            </div>
          )}

          {/* Dropdown Body */}
          <div className="max-h-[65dvh] divide-y divide-slate-100 overflow-y-auto">
            {loading && !hasLoadedOnce ? (
              <div className="flex items-center justify-center gap-2 px-4 py-8 text-xs font-medium text-[#547792]">
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#94B4C1] border-t-[#213448]" />
                Loading notifications...
              </div>
            ) : totalItems === 0 ? (
              <div className="px-5 py-8 text-center">
                <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-[#EAE0CF]/50 text-[#547792]">
                  <BellIcon className="h-5 w-5" />
                </div>
                <p className="text-sm font-bold text-[#213448]">No notifications yet</p>
                <p className="mt-1 text-xs text-[#547792]">
                  Team invitations and tournament market alerts will appear here.
                </p>
              </div>
            ) : (
              <>
                {/* Pending Team Invitations */}
                {invites.map((invite) => {
                  const isBusy = respondingId === invite.id;
                  const teamName = invite.team?.name || 'A team';
                  const tournamentName = invite.tournament?.name || 'a tournament';
                  const tournamentId = invite.tournament?.id || invite.tournamentId;
                  const inviterName = invite.invitedBy
                    ? `${invite.invitedBy.firstName || ''} ${invite.invitedBy.lastName || ''}`.trim() ||
                      invite.invitedBy.intraLogin ||
                      'Team Captain'
                    : 'Team Captain';

                  return (
                    <div
                      key={`invite-${invite.id}`}
                      data-testid={`notification-invite-${invite.id}`}
                      className="bg-amber-50/25 p-4 transition-colors hover:bg-slate-50/80"
                    >
                      <div className="flex items-start gap-3">
                        <TeamCrest team={invite.team} size="sm" />
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <p className="break-words text-xs leading-relaxed text-[#213448]">
                              <span className="font-bold">{teamName}</span> invited you to join their
                              team in{' '}
                              {tournamentId ? (
                                <Link
                                  to={
                                    invite.tournament?.name
                                      ? buildTournamentUrl(invite.tournament)
                                      : `/tournament/${tournamentId}`
                                  }
                                  onClick={() => setOpen(false)}
                                  className="font-bold text-[#213448] underline decoration-[#94B4C1] underline-offset-2 hover:text-[#547792]"
                                >
                                  {tournamentName}
                                </Link>
                              ) : (
                                <span className="font-bold">{tournamentName}</span>
                              )}
                              .
                            </p>
                            <span className="shrink-0 rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-800">
                              {invite.status || 'PENDING'}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#547792]">
                            <span className="inline-flex min-w-0 items-center gap-1.5">
                              {invite.invitedBy && (
                                <PlayerAvatar
                                  key={invite.invitedBy.id}
                                  player={invite.invitedBy}
                                  size="xs"
                                />
                              )}
                              <span className="truncate font-semibold text-[#213448]">
                                {inviterName}
                              </span>
                              {invite.invitedBy?.intraLogin && (
                                <span className="font-mono text-[10px] text-[#547792]">
                                  @{invite.invitedBy.intraLogin}
                                </span>
                              )}
                            </span>
                            {invite.createdAt && (
                              <span className="text-[11px] text-slate-500">
                                {formatTimestamp(invite.createdAt)}
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2 pt-1.5">
                            <button
                              type="button"
                              disabled={isBusy}
                              data-testid={`notification-accept-${invite.id}`}
                              onClick={() => handleRespond(invite, 'ACCEPT')}
                              className="inline-flex min-h-[34px] cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#213448] px-3 py-1.5 text-xs font-bold text-[#EAE0CF] transition-colors hover:bg-[#547792] disabled:opacity-50"
                            >
                              {isBusy ? 'Saving...' : 'Accept'}
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              data-testid={`notification-reject-${invite.id}`}
                              onClick={() => handleRespond(invite, 'DECLINE')}
                              className="inline-flex min-h-[34px] cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#213448] transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
                            >
                              Reject
                            </button>
                            {tournamentId && (
                              <Link
                                to={
                                  invite.tournament?.name
                                    ? buildTournamentUrl(invite.tournament)
                                    : `/tournament/${tournamentId}`
                                }
                                onClick={() => setOpen(false)}
                                className="ml-auto inline-flex items-center gap-1 text-[11px] font-semibold text-[#547792] hover:text-[#213448]"
                              >
                                Tournament &rarr;
                              </Link>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {/* Persisted Tournament Market Notifications */}
                {notifications.map((notif) => {
                  const isUnread = !notif.readAt;
                  const isClosingSoon = notif.type === 'MARKET_CLOSING_SOON';
                  const tournamentId = notif.tournament?.id || notif.tournamentId;

                  return (
                    <div
                      key={`notif-${notif.id}`}
                      data-testid={`notification-market-${notif.id}`}
                      data-notification-type={notif.type}
                      className={`p-4 transition-colors hover:bg-slate-50/90 ${
                        isUnread ? 'bg-[#EAE0CF]/25' : 'bg-white'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <span
                          className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border text-xs font-extrabold ${
                            isClosingSoon
                              ? 'border-amber-300 bg-amber-50 text-amber-800'
                              : 'border-emerald-300 bg-emerald-50 text-emerald-800'
                          }`}
                        >
                          {isClosingSoon ? '15m' : 'MKT'}
                        </span>

                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-xs font-extrabold text-[#213448]">
                              {notif.title}
                            </p>
                            {isUnread && (
                              <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#213448]" />
                            )}
                          </div>

                          <p className="break-words text-xs leading-relaxed text-[#547792]">
                            {notif.message}
                          </p>

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
                            <span className="text-slate-500">
                              {formatTimestamp(notif.createdAt)}
                            </span>
                            <div className="flex items-center gap-2.5">
                              {isUnread && (
                                <button
                                  type="button"
                                  onClick={() => handleMarkRead(notif)}
                                  className="cursor-pointer font-semibold text-[#547792] hover:text-[#213448]"
                                >
                                  Mark read
                                </button>
                              )}
                              {tournamentId && (
                                <Link
                                  to={
                                    notif.tournament?.name
                                      ? buildTournamentUrl(notif.tournament)
                                      : `/tournament/${tournamentId}`
                                  }
                                  onClick={() => {
                                    if (isUnread) handleMarkRead(notif);
                                    setOpen(false);
                                  }}
                                  className="font-bold text-[#213448] hover:text-[#547792]"
                                >
                                  Open Tournament &rarr;
                                </Link>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </>
            )}
          </div>

          {/* Dropdown Footer */}
          <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/80 px-4 py-2.5">
            <Link
              to="/dashboard/invites"
              onClick={() => setOpen(false)}
              className="text-xs font-bold text-[#213448] transition-colors hover:text-[#547792]"
            >
              Open Invitations Center &rarr;
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
