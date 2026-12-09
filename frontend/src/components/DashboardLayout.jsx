import { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate, useOutletContext } from 'react-router-dom';
import { logout } from '../services/auth';
import { getDashboardNavItems, getRoleLabel } from '../utils/permissions';

export function DashboardLayout() {
  const { user, setUser } = useOutletContext();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [logoutLoading, setLogoutLoading] = useState(false);
  const [logoutError, setLogoutError] = useState('');

  const navItems = getDashboardNavItems(user.role);
  const fullName = `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.email;

  const activeItem =
    navItems.find((item) =>
      item.end ? location.pathname === item.to : location.pathname.startsWith(item.to)
    ) || navItems[0];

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
    <div className="min-h-screen overflow-x-clip bg-[#F8FAFC] text-[#213448]">
      {/* Mobile sidebar backdrop */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-30 bg-[#213448]/40 lg:hidden"
        />
      )}

      {/* Sidebar: fixed to full viewport height on desktop; slide-over drawer on tablet/mobile */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex h-dvh w-64 max-w-[85vw] flex-col border-r border-slate-200 bg-[#213448] px-4 py-6 text-white transition-transform lg:w-60 lg:max-w-none lg:translate-x-0 xl:w-64 ${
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
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EAE0CF] text-sm font-bold text-[#213448]">
                A
              </div>
              <span className="text-base font-bold tracking-tight text-white">
                ATHLEETS
              </span>
            </NavLink>
            <div className="flex items-center gap-2">
              <span className="rounded bg-[#547792]/40 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#94B4C1]">
                {user.role === 'SUPER_USER' ? 'Admin' : 'Workspace'}
              </span>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                aria-label="Close sidebar"
                className="rounded-md p-1 text-[#94B4C1] hover:bg-white/10 hover:text-white lg:hidden"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>

          <nav
            aria-label="Dashboard navigation"
            className="mt-8 min-h-0 flex-1 space-y-1 overflow-y-auto pr-0.5"
          >
            <p className="px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#94B4C1]/80">
              {getRoleLabel(user.role)} Menu
            </p>
            {navItems.map((item) => (
              <NavLink
                key={item.id}
                to={item.to}
                end={item.end}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex min-h-[40px] w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-[#547792] text-white'
                      : 'text-[#94B4C1] hover:bg-white/10 hover:text-white'
                  }`
                }
              >
                <span>{item.label}</span>
              </NavLink>
            ))}
          </nav>
        </div>

        {/* Profile footer in sidebar */}
        <div className="mt-4 shrink-0 space-y-3 border-t border-white/10 pt-4">
          <div className="rounded-lg bg-white/5 p-3">
            <p className="truncate text-sm font-semibold text-white">{fullName}</p>
            <p className="truncate text-xs text-[#94B4C1]">{user.email}</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="rounded bg-[#EAE0CF] px-2 py-0.5 text-[10px] font-bold text-[#213448]">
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
            className="flex min-h-[40px] w-full items-center justify-center rounded-lg border border-white/20 px-3 py-2 text-xs font-semibold text-[#EAE0CF] transition-colors hover:bg-white/10 disabled:opacity-60"
          >
            {logoutLoading ? 'Logging out...' : 'Log out'}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-h-screen min-w-0 flex-1 flex-col lg:pl-60 xl:pl-64">
        <header className="flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3.5 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open sidebar"
              className="flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-lg border border-slate-200 p-2 text-[#213448] lg:hidden"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-base font-semibold tracking-tight text-[#213448]">
                {activeItem?.label || 'Overview'}
              </h1>
              <p className="truncate text-xs text-[#547792]">
                1337 Campus Event &amp; Competition Platform
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            <span className="hidden rounded-full bg-[#EAE0CF] px-3 py-1 text-xs font-semibold text-[#213448] sm:inline-block">
              MVP: Football Tournaments
            </span>
          </div>
        </header>

        <main className="mx-auto w-full min-w-0 max-w-6xl flex-1 space-y-6 p-4 sm:p-6 lg:p-8 2xl:max-w-7xl">
          {logoutError && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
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
