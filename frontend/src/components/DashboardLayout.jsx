import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate, useOutletContext } from 'react-router-dom';
import { logout } from '../services/auth';
import { getDashboardNavItems, getRoleLabel } from '../utils/permissions';
import { PlayerAvatar } from './tournament/TournamentVisuals';
import { NotificationBell } from './NotificationBell';

function SidebarNavIcon({ id }) {
  const cls = 'h-4 w-4 shrink-0';
  if (id === 'overview') {
    return (
      <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
        <rect x="3" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="3" width="7" height="7" rx="1.5" />
        <rect x="3" y="14" width="7" height="7" rx="1.5" />
        <rect x="14" y="14" width="7" height="7" rx="1.5" />
      </svg>
    );
  }
  if (id === 'tournaments') {
    return (
      <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
        <path strokeLinecap="round" strokeLinejoin="round" d="M6 4h12v4a6 6 0 01-12 0V4z" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M6 6H4a2 2 0 00-2 2v1a3 3 0 003 3h1M18 6h2a2 2 0 012 2v1a3 3 0 01-3 3h-1M12 14v5M8 21h8" />
      </svg>
    );
  }
  if (id === 'matches') {
    return (
      <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
        <circle cx="12" cy="12" r="9" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 7l4 3-1.5 4.5h-5L8 10l4-3z" />
      </svg>
    );
  }
  if (id === 'market') {
    return (
      <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
        <path strokeLinecap="round" strokeLinejoin="round" d="M7 16V4m0 0L3 8m4-4l4 4M17 8v12m0 0l4-4m-4 4l-4-4" />
      </svg>
    );
  }
  if (id === 'invites') {
    return (
      <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 7l9 6 9-6" />
      </svg>
    );
  }
  if (id === 'bds-requests') {
    return (
      <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
        <path strokeLinecap="round" strokeLinejoin="round" d="M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M19 8v6M22 11h-6" />
      </svg>
    );
  }
  return (
    <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
      <path strokeLinecap="round" strokeLinejoin="round" d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75" />
    </svg>
  );
}

export function DashboardLayout() {
  const { user, setUser } = useOutletContext();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [logoutLoading, setLogoutLoading] = useState(false);
  const [logoutError, setLogoutError] = useState('');

  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!sidebarOpen) return undefined;
    function onKeyDown(event) {
      if (event.key === 'Escape') setSidebarOpen(false);
    }
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [sidebarOpen]);

  const navItems = getDashboardNavItems(user.role);
  const fullName = `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.email;

  const activeItem = navItems.find((item) =>
    item.end ? location.pathname === item.to : location.pathname.startsWith(item.to)
  );
  const pageTitle =
    activeItem?.label ||
    (location.pathname.startsWith('/dashboard/matches/')
      ? 'Match Center'
      : location.pathname === '/dashboard/matches'
        ? 'Matches'
        : navItems[0]?.label || 'Overview');

  async function handleLogout() {
    setLogoutError('');
    setLogoutLoading(true);
    try {
      await logout();
      setUser(null);
      navigate('/login', { replace: true });
    } catch (err) {
      setLogoutError(err.message);
    } finally {
      setLogoutLoading(false);
    }
  }

  return (
    <div className="min-h-screen overflow-x-clip bg-[#F7F9FB] text-[#213448]">
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-30 bg-[#213448]/40 backdrop-blur-xs lg:hidden"
        />
      )}

      {/* Fixed Sidebar on lg+; slide-over drawer below lg */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex h-dvh w-64 max-w-[84vw] flex-col bg-[#213448] px-3.5 py-5 text-white transition-transform duration-200 lg:w-60 lg:max-w-none lg:translate-x-0 lg:transition-none xl:w-64 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex shrink-0 items-center justify-between gap-2 px-2">
            <NavLink
              to="/dashboard"
              onClick={() => setSidebarOpen(false)}
              className="flex items-center gap-2.5"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#EAE0CF] text-xs font-extrabold text-[#213448]">
                A
              </div>
              <span className="text-base font-bold tracking-tight text-white">
                Athleets
              </span>
            </NavLink>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close sidebar"
              className="cursor-pointer rounded-lg p-1.5 text-[#94B4C1] transition-colors hover:bg-white/10 hover:text-white lg:hidden"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <nav
            aria-label="Dashboard navigation"
            className="mt-7 min-h-0 flex-1 space-y-1 overflow-y-auto pr-0.5"
          >
            <p className="px-2.5 pb-1.5 text-[11px] font-medium text-[#94B4C1]/70">
              {getRoleLabel(user.role)}
            </p>
            {navItems.map((item) => (
              <NavLink
                key={item.id}
                to={item.to}
                end={item.end}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex min-h-[40px] w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-[#547792]/85 text-white shadow-2xs'
                      : 'text-[#94B4C1] hover:bg-white/[0.07] hover:text-[#EAE0CF]'
                  }`
                }
              >
                <SidebarNavIcon id={item.id} />
                <span className="truncate">{item.label}</span>
              </NavLink>
            ))}
          </nav>
        </div>

        {/* Account footer */}
        <div className="mt-4 shrink-0 space-y-2.5 border-t border-white/10 pt-4">
          <div className="rounded-xl bg-white/[0.06] p-3">
            <div className="flex items-center gap-2.5">
              <PlayerAvatar player={user} size="sm" />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-white">{fullName}</p>
                <p className="truncate text-xs text-[#94B4C1]">
                  {user.intraLogin ? `@${user.intraLogin}` : user.email}
                </p>
              </div>
            </div>
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              <span className="rounded-full bg-[#EAE0CF] px-2 py-0.5 text-[10px] font-bold text-[#213448]">
                {getRoleLabel(user.role)}
              </span>
              {user.campus && (
                <span className="text-[11px] text-[#94B4C1]">{user.campus}</span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            disabled={logoutLoading}
            className="flex min-h-[38px] w-full cursor-pointer items-center justify-center rounded-xl border border-white/15 px-3 py-2 text-xs font-semibold text-[#EAE0CF] transition-colors hover:bg-white/10 disabled:opacity-60"
          >
            {logoutLoading ? 'Logging out...' : 'Log out'}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-h-screen min-w-0 flex-1 flex-col lg:pl-60 xl:pl-64">
        <header className="sticky top-0 z-20 flex h-15 items-center justify-between gap-3 border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open sidebar"
              aria-expanded={sidebarOpen}
              className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-slate-200 text-[#213448] transition hover:bg-slate-50 lg:hidden"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <h1 className="truncate text-base font-bold tracking-tight text-[#213448]">
              {pageTitle}
            </h1>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            {user.campus && (
              <span className="hidden rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-[#547792] md:inline-block">
                {user.campus} Campus
              </span>
            )}
            <NotificationBell user={user} />
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open account menu"
              className="flex cursor-pointer items-center gap-2 rounded-full border border-slate-200 bg-slate-50 p-0.5 pr-2.5 text-xs font-semibold text-[#213448] transition hover:border-[#94B4C1] lg:hidden"
            >
              <PlayerAvatar player={user} size="xs" />
              <span className="hidden max-w-[100px] truncate sm:inline">
                {user.intraLogin ? `@${user.intraLogin}` : user.firstName || 'Menu'}
              </span>
            </button>
          </div>
        </header>

        <main className="mx-auto w-full min-w-0 max-w-6xl flex-1 space-y-6 p-4 sm:p-6 lg:p-8 2xl:max-w-7xl">
          {logoutError && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              {logoutError}
            </div>
          )}

          <Outlet context={{ user, setUser }} />
        </main>
      </div>
    </div>
  );
}
