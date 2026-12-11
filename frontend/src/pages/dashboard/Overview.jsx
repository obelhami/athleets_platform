import { useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { Button } from '../../components/Button';
import { getAdminOverview, getMyInvites, getTournaments } from '../../services/auth';
import { getRoleLabel, ROLES } from '../../utils/permissions';
import { getStatusBadgeStyle } from '../../utils/tournamentTheme';

function StatCard({ label, value, hint, to, highlight = false }) {
  const cardContent = (
    <div
      className={`h-full rounded-xl border p-5 transition ${
        highlight
          ? 'border-[#94B4C1] bg-[#EAE0CF]/35 hover:border-[#547792]'
          : 'border-slate-200 bg-white hover:border-slate-300'
      }`}
    >
      <p className="text-xs font-semibold uppercase tracking-wider text-[#547792]">
        {label}
      </p>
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
      : tournaments.slice(0, 5);

  const pendingInvitesCount = invites.filter((inv) => inv.status === 'PENDING').length;

  return (
    <div className="space-y-6">
      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={loadOverview}
            className="font-semibold underline hover:text-red-900"
          >
            Retry
          </button>
        </div>
      )}

      {/* Role-specific KPI cards */}
      {user.role === ROLES.SUPER_USER && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Pending BDS Requests"
            value={loading ? '—' : stats?.pendingBDSRequests ?? 0}
            hint="Waiting for Super User review"
            to="/dashboard/bds-requests"
            highlight={Boolean(stats?.pendingBDSRequests > 0)}
          />
          <StatCard
            label="Awaiting Activation"
            value={loading ? '—' : stats?.awaitingActivationBDS ?? 0}
            hint="Invitation sent, password pending"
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
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <StatCard
            label="Campus Tournaments"
            value={loading ? '—' : tournaments.length}
            hint={`Scoped to ${user.campus || 'your campus'}`}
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
            hint={`Open tournaments in ${user.campus || 'your campus'}`}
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

      {/* Account Summary + Module Card */}
      <div className="grid gap-5 md:grid-cols-2">
        <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#547792]">
            Authenticated Account
          </p>
          <h2 className="mt-1 truncate text-xl font-bold tracking-tight text-[#213448]">
            {fullName}
          </h2>
          <dl className="mt-4 space-y-2.5 border-t border-slate-100 pt-4 text-sm">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <dt className="text-[#547792]">Email</dt>
              <dd className="min-w-0 break-all font-medium text-[#213448]">{user.email}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-4">
              <dt className="text-[#547792]">Role</dt>
              <dd className="font-semibold text-[#213448]">{getRoleLabel(user.role)}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-4">
              <dt className="text-[#547792]">Status</dt>
              <dd className="font-medium text-emerald-700">{user.status}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-4">
              <dt className="text-[#547792]">Campus</dt>
              <dd className="font-medium text-[#213448]">
                {user.campus || 'All Campuses'}
              </dd>
            </div>
            {user.intraLogin && (
              <div className="flex items-baseline justify-between gap-4">
                <dt className="text-[#547792]">42 Intra</dt>
                <dd className="font-medium text-[#213448]">{user.intraLogin}</dd>
              </div>
            )}
          </dl>
        </div>

        <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#547792]">
            Event Modules
          </p>
          <h2 className="mt-1 text-xl font-bold tracking-tight text-[#213448]">
            Platform Availability
          </h2>
          <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
            <div className="flex items-center justify-between gap-3 rounded-lg border border-[#94B4C1]/60 bg-[#EAE0CF]/35 px-3 py-2.5 sm:px-3.5">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <img
                  src="/assets/mvp-football.webp"
                  alt="Football match ball on pitch"
                  width="960"
                  height="720"
                  loading="lazy"
                  decoding="async"
                  className="h-10 w-12 shrink-0 rounded-md border border-[#94B4C1]/60 object-cover sm:h-11 sm:w-14"
                />
                <div className="min-w-0">
                  <p className="text-sm font-semibold leading-snug text-[#213448]">
                    Football Tournaments
                  </p>
                  <p className="text-xs leading-snug text-[#547792]">
                    Current live MVP module
                  </p>
                </div>
              </div>
              <span className="shrink-0 rounded-full bg-[#213448] px-2.5 py-0.5 text-[11px] font-semibold text-white">
                Active
              </span>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 sm:px-3.5">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <img
                  src="/assets/vision-campus-court.webp"
                  alt="Campus outdoor basketball court"
                  width="800"
                  height="600"
                  loading="lazy"
                  decoding="async"
                  className="h-10 w-12 shrink-0 rounded-md border border-slate-200 object-cover sm:h-11 sm:w-14"
                />
                <div className="min-w-0">
                  <p className="text-sm font-medium leading-snug text-slate-600">
                    Basketball &amp; Campus Events
                  </p>
                  <p className="text-xs leading-snug text-slate-500">
                    Future BDS expansion
                  </p>
                </div>
              </div>
              <span className="shrink-0 rounded-full bg-slate-200 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                Planned
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Recent Tournaments */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-bold text-[#213448]">Recent Tournaments</h2>
            <p className="text-xs text-[#547792]">
              {user.role === ROLES.SUPER_USER
                ? 'Latest competitions created across all campuses.'
                : user.role === ROLES.BDS
                  ? `Competitions scheduled in ${user.campus || 'your campus'}.`
                  : `Upcoming and active competitions in ${user.campus || 'your campus'}.`}
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            {user.role === ROLES.SUPER_USER && (
              <Link to="/dashboard/bds-requests" className="w-full sm:w-auto">
                <Button variant="outline" size="sm" className="sm:w-auto">
                  Review BDS Requests
                </Button>
              </Link>
            )}
            <Link to="/dashboard/tournaments" className="w-full sm:w-auto">
              <Button size="sm" className="sm:w-auto">
                {user.role === ROLES.PLAYER ? 'View Tournaments' : 'Manage Tournaments'}
              </Button>
            </Link>
          </div>
        </div>

        {loading ? (
          <p className="mt-4 text-sm text-[#547792]">Loading tournaments...</p>
        ) : recentTournaments.length === 0 ? (
          <p className="mt-4 text-sm text-[#547792]">
            No tournaments have been created yet.
          </p>
        ) : (
          <div className="mt-4 divide-y divide-slate-100">
            {recentTournaments.map((item) => {
              const statusStyle = getStatusBadgeStyle(item.status);
              return (
                <Link
                  key={item.id}
                  to={`/dashboard/tournaments/${item.id}`}
                  className="flex flex-col justify-between gap-2 rounded-lg px-2 py-3 transition hover:bg-slate-50 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#213448]">
                      {item.name}
                    </p>
                    <p className="text-xs text-[#547792]">
                      {item.campus} · {item.format} · {item.teamCount} teams · Starts{' '}
                      {new Date(item.startDate).toLocaleDateString()}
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
      </div>
    </div>
  );
}
