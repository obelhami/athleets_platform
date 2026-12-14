import { useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { Button } from '../../components/Button';
import { getAdminOverview, getMyInvites, getTournaments } from '../../services/auth';
import { getRoleLabel, ROLES } from '../../utils/permissions';
import { getStatusBadgeStyle } from '../../utils/tournamentTheme';
import { buildTournamentUrl } from '../../utils/tournamentRoutes';

function StatCard({ label, value, to, highlight = false }) {
  const cardContent = (
    <div
      className={`rounded-2xl border px-5 py-4 transition-colors ${
        highlight
          ? 'border-[#94B4C1] bg-[#EAE0CF]/30 hover:border-[#547792]'
          : 'border-slate-200/80 bg-white hover:border-[#94B4C1]'
      }`}
    >
      <p className="text-xs font-medium text-[#547792]">{label}</p>
      <p className="mt-1.5 text-2xl font-bold tracking-tight text-[#213448]">
        {value}
      </p>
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

  return (
    <div className="min-w-0 space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="min-w-0">
          <h2 className="truncate text-xl font-bold tracking-tight text-[#213448]">
            Welcome, {user.firstName || fullName}
          </h2>
          <p className="mt-0.5 text-sm text-[#547792]">
            {user.role === ROLES.SUPER_USER
              ? 'Platform summary across 1337 campuses.'
              : `${user.campus || 'Campus'} competitions and updates.`}
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap gap-2">
          <Link to="/tournaments">
            <Button size="sm" className="!w-auto">
              {user.role === ROLES.PLAYER ? 'Browse Tournaments' : 'Tournaments'}
            </Button>
          </Link>
          {user.role === ROLES.SUPER_USER && (stats?.pendingBDSRequests ?? 0) > 0 && (
            <Link to="/dashboard/bds-requests">
              <Button variant="outline" size="sm" className="!w-auto">
                Review Requests ({stats.pendingBDSRequests})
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

      {/* Role KPI Row */}
      {user.role === ROLES.SUPER_USER && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Pending BDS Requests"
            value={loading ? '—' : stats?.pendingBDSRequests ?? 0}
            to="/dashboard/bds-requests"
            highlight={Boolean(stats?.pendingBDSRequests > 0)}
          />
          <StatCard
            label="Awaiting Activation"
            value={loading ? '—' : stats?.awaitingActivationBDS ?? 0}
            to="/dashboard/bds-requests"
          />
          <StatCard
            label="Approved BDS Accounts"
            value={loading ? '—' : stats?.totalBDSAccounts ?? 0}
            to="/dashboard/bds-accounts"
          />
          <StatCard
            label="Tournaments"
            value={loading ? '—' : stats?.totalTournaments ?? 0}
            to="/tournaments"
          />
        </div>
      )}

      {user.role === ROLES.BDS && (
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard
            label="Campus Tournaments"
            value={loading ? '—' : tournaments.length}
            to="/tournaments"
          />
          <StatCard
            label="Open Registration"
            value={
              loading
                ? '—'
                : tournaments.filter((item) => item.status === 'REGISTRATION').length
            }
            to="/tournaments"
          />
          <StatCard
            label="In Progress"
            value={
              loading ? '—' : tournaments.filter((item) => item.status === 'ONGOING').length
            }
            to="/tournaments"
          />
        </div>
      )}

      {user.role === ROLES.PLAYER && (
        <div className="grid gap-4 sm:grid-cols-2">
          <StatCard
            label="Campus Tournaments"
            value={loading ? '—' : tournaments.length}
            to="/tournaments"
          />
          <StatCard
            label="Pending Team Invites"
            value={loading ? '—' : pendingInvitesCount}
            to="/dashboard/invites"
            highlight={pendingInvitesCount > 0}
          />
        </div>
      )}

      {/* Recent Tournaments + Account */}
      <div className="grid min-w-0 gap-6 lg:grid-cols-12">
        <section className="min-w-0 rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 lg:col-span-8">
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
            <h3 className="text-base font-bold text-[#213448]">Recent Tournaments</h3>
            <Link
              to="/tournaments"
              className="text-xs font-semibold text-[#547792] transition-colors hover:text-[#213448]"
            >
              View all &rarr;
            </Link>
          </div>

          {loading ? (
            <p className="mt-5 text-sm text-[#547792]">Loading tournaments...</p>
          ) : recentTournaments.length === 0 ? (
            <p className="mt-5 text-sm text-[#547792]">
              No tournaments available yet.
            </p>
          ) : (
            <div className="mt-2 divide-y divide-slate-100">
              {recentTournaments.map((item) => {
                const statusStyle = getStatusBadgeStyle(item.status);
                return (
                  <Link
                    key={item.id}
                    to={buildTournamentUrl(item, '', tournaments)}
                    className="flex min-w-0 flex-col justify-between gap-2 rounded-xl px-2 py-3 transition-colors hover:bg-[#F7F9FB] sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="break-words [overflow-wrap:anywhere] text-sm font-semibold text-[#213448]">
                        {item.name}
                      </p>
                      <p className="mt-0.5 break-words text-xs text-[#547792]">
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

        <section className="h-fit min-w-0 rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 lg:col-span-4">
          <h3 className="text-base font-bold text-[#213448]">Account</h3>
          <dl className="mt-3.5 space-y-2.5 border-t border-slate-100 pt-3.5 text-xs">
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-[#547792]">Name</dt>
              <dd className="min-w-0 truncate font-semibold text-[#213448]">{fullName}</dd>
            </div>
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
  );
}
