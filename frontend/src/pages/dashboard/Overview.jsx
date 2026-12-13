import { useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { Button } from '../../components/Button';
import { getAdminOverview, getMyInvites, getTournaments } from '../../services/auth';
import { getRoleLabel, ROLES } from '../../utils/permissions';
import { getStatusBadgeStyle } from '../../utils/tournamentTheme';

function StatCard({ label, value, hint, to, highlight = false }) {
  const cardContent = (
    <div
      className={`h-full rounded-2xl border p-5 transition-colors ${
        highlight
          ? 'border-[#94B4C1]/70 bg-[#EAE0CF]/30 hover:border-[#547792]'
          : 'border-slate-200/80 bg-white hover:border-[#94B4C1]'
      }`}
    >
      <p className="text-xs font-medium text-[#547792]">{label}</p>
      <p className="mt-2 text-2xl font-bold tracking-tight text-[#213448] sm:text-3xl">
        {value}
      </p>
      {hint && <p className="mt-1.5 text-xs text-[#547792]">{hint}</p>}
    </div>
  );

  if (to) {
    return (
      <Link to={to} className="block focus:outline-none">
        {cardContent}
      </Link>
    );
  }

  return cardContent;
}

export function Overview() {
  const { user } = useOutletContext();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [adminOverview, setAdminOverview] = useState(null);
  const [tournaments, setTournaments] = useState([]);
  const [invites, setInvites] = useState([]);

  async function loadOverview() {
    setError('');
    setLoading(true);
    try {
      if (user.role === ROLES.SUPER_USER) {
        const data = await getAdminOverview();
        setAdminOverview(data);
      } else if (user.role === ROLES.BDS) {
        const data = await getTournaments();
        setTournaments(data?.tournaments || []);
      } else {
        const [tournamentData, inviteData] = await Promise.all([
          getTournaments(),
          getMyInvites(),
        ]);
        setTournaments(tournamentData?.tournaments || []);
        setInvites(inviteData?.invites || []);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadOverview();
  }, [user.role]);

  const fullName = `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.email;
  const stats = adminOverview?.stats;
  const recentTournaments =
    user.role === ROLES.SUPER_USER
      ? adminOverview?.recentTournaments || []
      : tournaments.slice(0, 6);

  const pendingInvitesCount = invites.filter((inv) => inv.status === 'PENDING').length;

  const quickActions =
    user.role === ROLES.SUPER_USER
      ? [
          {
            title: 'Review BDS Requests',
            subtitle: 'Approve or decline pending campus coordinator requests.',
            to: '/dashboard/bds-requests',
          },
          {
            title: 'Manage Tournaments',
            subtitle: 'Create leagues or group competitions across campuses.',
            to: '/dashboard/tournaments',
          },
          {
            title: 'Transfer Market',
            subtitle: 'Open and monitor tournament roster transfer windows.',
            to: '/dashboard/market',
          },
        ]
      : user.role === ROLES.BDS
        ? [
            {
              title: 'Manage Tournaments',
              subtitle: `Organize competitions, teams, and fixtures in ${user.campus || 'your campus'}.`,
              to: '/dashboard/tournaments',
            },
            {
              title: 'Match Center',
              subtitle: 'Open scheduled or live matches and record match events.',
              to: '/dashboard/matches',
            },
            {
              title: 'Transfer Market',
              subtitle: 'Configure market duration windows for your tournaments.',
              to: '/dashboard/market',
            },
          ]
        : [
            {
              title: 'Browse Tournaments',
              subtitle: `Explore standings, groups, teams, and fixtures in ${user.campus || 'your campus'}.`,
              to: '/dashboard/tournaments',
            },
            {
              title: 'Team Invitations',
              subtitle:
                pendingInvitesCount > 0
                  ? `${pendingInvitesCount} pending invitation${pendingInvitesCount === 1 ? '' : 's'} awaiting response.`
                  : 'Check captain squad invitations and updates.',
              to: '/dashboard/invites',
            },
            {
              title: 'Follow Matches',
              subtitle: 'Track live scores, match timelines, and recent results.',
              to: '/dashboard/matches',
            },
          ];

  return (
    <div className="space-y-6">
      {/* Calm Welcome Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="min-w-0">
          <h2 className="truncate text-xl font-bold tracking-tight text-[#213448] sm:text-2xl">
            Welcome back, {user.firstName || fullName}
          </h2>
          <p className="mt-1 text-sm text-[#547792]">
            {user.role === ROLES.SUPER_USER
              ? 'Platform-wide overview across all 1337 campuses.'
              : user.role === ROLES.BDS
                ? `Campus competition summary for ${user.campus || 'your campus'}.`
                : `Your active competitions and team invitations in ${user.campus || 'your campus'}.`}
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap gap-2">
          <Link to="/dashboard/tournaments">
            <Button size="sm" className="!w-auto">
              {user.role === ROLES.PLAYER ? 'Explore Tournaments' : 'Open Tournaments'}
            </Button>
          </Link>
          {user.role === ROLES.SUPER_USER && (
            <Link to="/dashboard/bds-requests">
              <Button variant="outline" size="sm" className="!w-auto">
                BDS Requests
              </Button>
            </Link>
          )}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={loadOverview}
            className="cursor-pointer font-semibold underline hover:text-red-900"
          >
            Retry
          </button>
        </div>
      )}

      {/* Role KPI Cards */}
      {user.role === ROLES.SUPER_USER && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Pending BDS Requests"
            value={loading ? '—' : stats?.pendingBDSRequests ?? 0}
            hint="Waiting for review"
            to="/dashboard/bds-requests"
            highlight={Boolean(stats?.pendingBDSRequests > 0)}
          />
          <StatCard
            label="Awaiting Activation"
            value={loading ? '—' : stats?.awaitingActivationBDS ?? 0}
            hint="Invitation sent"
            to="/dashboard/bds-requests"
          />
          <StatCard
            label="Approved BDS Accounts"
            value={loading ? '—' : stats?.totalBDSAccounts ?? 0}
            hint="Active campus coordinators"
            to="/dashboard/bds-accounts"
          />
          <StatCard
            label="Total Tournaments"
            value={loading ? '—' : stats?.totalTournaments ?? 0}
            hint="All campuses combined"
            to="/dashboard/tournaments"
          />
        </div>
      )}

      {user.role === ROLES.BDS && (
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard
            label="Campus Tournaments"
            value={loading ? '—' : tournaments.length}
            hint={user.campus || 'Your campus'}
            to="/dashboard/tournaments"
          />
          <StatCard
            label="Open Registration"
            value={
              loading
                ? '—'
                : tournaments.filter((item) => item.status === 'REGISTRATION').length
            }
            hint="Accepting teams & rosters"
            to="/dashboard/tournaments"
          />
          <StatCard
            label="In Progress"
            value={
              loading ? '—' : tournaments.filter((item) => item.status === 'ONGOING').length
            }
            hint={`${tournaments.filter((item) => item.status === 'READY_TO_START').length} ready to start`}
            to="/dashboard/tournaments"
          />
        </div>
      )}

      {user.role === ROLES.PLAYER && (
        <div className="grid gap-4 sm:grid-cols-2">
          <StatCard
            label="Campus Competitions"
            value={loading ? '—' : tournaments.length}
            hint={`Active in ${user.campus || 'your campus'}`}
            to="/dashboard/tournaments"
          />
          <StatCard
            label="Pending Team Invites"
            value={loading ? '—' : pendingInvitesCount}
            hint="Captain roster requests"
            to="/dashboard/invites"
            highlight={pendingInvitesCount > 0}
          />
        </div>
      )}

      {/* Primary Workspace Split: Recent Tournaments + Quick Actions & Account */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="min-w-0 rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 lg:col-span-7">
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h3 className="text-base font-bold text-[#213448]">Recent Tournaments</h3>
              <p className="mt-0.5 text-xs text-[#547792]">
                {user.role === ROLES.SUPER_USER
                  ? 'Latest competitions across all campuses.'
                  : `Competitions in ${user.campus || 'your campus'}.`}
              </p>
            </div>
            <Link
              to="/dashboard/tournaments"
              className="text-xs font-semibold text-[#547792] transition-colors hover:text-[#213448]"
            >
              View all &rarr;
            </Link>
          </div>

          {loading ? (
            <p className="mt-5 text-sm text-[#547792]">Loading tournaments...</p>
          ) : recentTournaments.length === 0 ? (
            <p className="mt-5 text-sm text-[#547792]">
              No tournaments have been created yet.
            </p>
          ) : (
            <div className="mt-3 divide-y divide-slate-100">
              {recentTournaments.map((item) => {
                const statusStyle = getStatusBadgeStyle(item.status);
                return (
                  <Link
                    key={item.id}
                    to={`/dashboard/tournaments/${item.id}`}
                    className="flex flex-col justify-between gap-2 rounded-xl px-2.5 py-3 transition-colors hover:bg-[#F7F9FB] sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#213448]">
                        {item.name}
                      </p>
                      <p className="mt-0.5 text-xs text-[#547792]">
                        {item.campus} · {item.format === 'LIGA' ? 'League' : 'Groups'} ·{' '}
                        {item.teamCount} teams · {new Date(item.startDate).toLocaleDateString()}
                      </p>
                    </div>
                    <span
                      className={`w-fit shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusStyle.lightClasses}`}
                    >
                      {statusStyle.label}
                    </span>
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        <div className="space-y-5 lg:col-span-5">
          {/* Quick Actions */}
          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6">
            <h3 className="text-base font-bold text-[#213448]">Quick Actions</h3>
            <div className="mt-3 space-y-2">
              {quickActions.map((action) => (
                <Link
                  key={action.to + action.title}
                  to={action.to}
                  className="group flex items-center justify-between gap-3 rounded-xl border border-slate-200/75 bg-[#F7F9FB]/60 px-3.5 py-3 transition-colors hover:border-[#94B4C1] hover:bg-white"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#213448]">{action.title}</p>
                    <p className="mt-0.5 text-xs text-[#547792]">{action.subtitle}</p>
                  </div>
                  <span className="shrink-0 text-sm text-[#547792] transition-transform group-hover:translate-x-0.5 group-hover:text-[#213448]">
                    &rarr;
                  </span>
                </Link>
              ))}
            </div>
          </section>

          {/* Compact Account Details */}
          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6">
            <h3 className="text-sm font-bold text-[#213448]">Account Summary</h3>
            <dl className="mt-3 space-y-2 border-t border-slate-100 pt-3 text-xs">
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-[#547792]">Email</dt>
                <dd className="min-w-0 truncate font-medium text-[#213448]">{user.email}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-[#547792]">Role</dt>
                <dd className="font-semibold text-[#213448]">{getRoleLabel(user.role)}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-[#547792]">Campus</dt>
                <dd className="font-medium text-[#213448]">{user.campus || 'All Campuses'}</dd>
              </div>
              {user.intraLogin && (
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-[#547792]">42 Intra</dt>
                  <dd className="font-medium text-[#213448]">@{user.intraLogin}</dd>
                </div>
              )}
            </dl>
          </section>
        </div>
      </div>
    </div>
  );
}
