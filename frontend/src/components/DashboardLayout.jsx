import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate, useOutletContext } from 'react-router-dom';
import { logout } from '../services/auth';
import { getDashboardNavItems, getRoleLabel } from '../utils/permissions';
import { PlayerAvatar } from './tournament/TournamentVisuals';
import { NotificationBell } from './NotificationBell';

const MOBILE_NAV_LABELS = {
  overview: 'Overview',
  'bds-requests': 'Requests',
  'bds-accounts': 'Accounts',
  tournaments: 'Tournaments',
  market: 'Market',
  invites: 'Invites',
};

function SidebarNavIcon({ id, className = 'h-5 w-5 shrink-0' }) {
  if (id === 'overview') {
    return (
      <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
        <rect x="3" y="3" width="7" height="7" rx="1.75" />
        <rect x="14" y="3" width="7" height="7" rx="1.75" />
        <rect x="3" y="14" width="7" height="7" rx="1.75" />
        <rect x="14" y="14" width="7" height="7" rx="1.75" />
      </svg>
    );
  }
  if (id === 'tournaments') {
    return (
      <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M6 4h12v4a6 6 0 01-12 0V4z" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M6 6H4a2 2 0 00-2 2v1a3 3 0 003 3h1M18 6h2a2 2 0 012 2v1a3 3 0 01-3 3h-1M12 14v5M8 21h8" />
      </svg>
    );
  }
  if (id === 'matches') {
    return (
      <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 7l4 3-1.5 4.5h-5L8 10l4-3z" />
      </svg>
    );
  }
  if (id === 'market') {
    return (
      <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M7 16V4m0 0L3 8m4-4l4 4M17 8v12m0 0l4-4m-4 4l-4-4" />
      </svg>
    );
  }
  if (id === 'invites') {
    return (
      <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
        <rect x="3" y="5" width="18" height="14" rx="2.2" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 7.5l9 5.75 9-5.75" />
      </svg>
    );
  }
  if (id === 'bds-requests') {
    return (
      <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2" />
        <circle cx="9" cy="7" r="3.75" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M19 8v6M22 11h-6" />
      </svg>
    );
  }
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" />
      <circle cx="9" cy="7" r="3.75" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75" />
    </svg>
  );
}

function RailTooltip({ children }) {
  return (
    <span
      role="tooltip"
      className="pointer-events-none invisible absolute left-full top-1/2 z-50 ml-3.5 -translate-x-1 -translate-y-1/2 whitespace-nowrap rounded-lg border border-[#94B4C1]/30 bg-[#213448] px-3 py-1.5 text-xs font-semibold text-[#EAE0CF] opacity-0 shadow-lg transition-all duration-150 group-hover:visible group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:visible group-focus-visible:translate-x-0 group-focus-visible:opacity-100"
    >
      {children}
    </span>
  );
}

export function DashboardLayout() {
  const { user, setUser } = useOutletContext();
  const navigate = useNavigate();
  const location = useLocation();
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [logoutLoading, setLogoutLoading] = useState(false);
  const [logoutError, setLogoutError] = useState('');
  const accountMenuRef = useRef(null);

  useEffect(() => {
    setAccountMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!accountMenuOpen) return undefined;
    function handleOutside(event) {
      if (accountMenuRef.current && !accountMenuRef.current.contains(event.target)) {
        setAccountMenuOpen(false);
      }
    }
    function handleKey(event) {
      if (event.key === 'Escape') setAccountMenuOpen(false);
    }
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [accountMenuOpen]);

  const navItems = getDashboardNavItems(user.role);
  const fullName = `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.email;
  const roleLabel = getRoleLabel(user.role);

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
      {/* Refined Desktop & Tablet Navigation Rail (md+) */}
      <aside
        data-testid="dashboard-desktop-rail"
        className="fixed inset-y-0 left-0 z-40 hidden h-dvh w-[72px] flex-col items-center justify-between border-r border-white/10 bg-[#213448] py-4 text-white md:flex"
      >
        <div className="flex w-full flex-col items-center">
          {/* Brand Crest */}
          <NavLink
            to="/dashboard"
            aria-label="Athleets Dashboard"
            title="Athleets"
            className="group relative flex h-10 w-10 items-center justify-center rounded-xl bg-[#EAE0CF] text-sm font-extrabold text-[#213448] shadow-2xs transition-transform duration-150 hover:scale-[1.03]"
          >
            <span>A</span>
            <RailTooltip>Athleets · {roleLabel}</RailTooltip>
          </NavLink>

          <div aria-hidden="true" className="my-4 h-px w-8 bg-white/15" />

          {/* Primary Navigation Icons */}
          <nav
            aria-label="Dashboard navigation"
            className="flex w-full flex-col items-center gap-2 px-2"
          >
            {navItems.map((item) => (
              <NavLink
                key={item.id}
                to={item.to}
                end={item.end}
                aria-label={item.label}
                title={item.label}
                data-testid={`rail-nav-${item.id}`}
                className={({ isActive }) =>
                  `group relative flex h-11 w-11 items-center justify-center rounded-xl transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#EAE0CF] ${
                    isActive
                      ? 'bg-[#EAE0CF] text-[#213448] shadow-xs'
                      : 'text-[#94B4C1] hover:bg-white/[0.08] hover:text-[#EAE0CF]'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute -left-2.5 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-[#EAE0CF]"
                      />
                    )}
                    <SidebarNavIcon id={item.id} />
                    <RailTooltip>{item.label}</RailTooltip>
                  </>
                )}
              </NavLink>
            ))}
          </nav>
        </div>

        {/* Account & Logout Footer */}
        <div className="flex w-full flex-col items-center gap-2.5 pt-3">
          <div aria-hidden="true" className="mb-1 h-px w-8 bg-white/15" />

          <div className="group relative flex items-center justify-center">
            <div className="rounded-full ring-2 ring-[#94B4C1]/35 transition-all group-hover:ring-[#EAE0CF]/70">
              <PlayerAvatar player={user} size="sm" />
            </div>
            <div
              role="tooltip"
              className="pointer-events-none invisible absolute left-full top-1/2 z-50 ml-3.5 w-48 -translate-x-1 -translate-y-1/2 rounded-xl border border-[#94B4C1]/30 bg-[#213448] p-2.5 text-left opacity-0 shadow-lg transition-all duration-150 group-hover:visible group-hover:translate-x-0 group-hover:opacity-100"
            >
              <p className="truncate text-xs font-bold text-white">{fullName}</p>
              <p className="mt-0.5 truncate text-[11px] text-[#94B4C1]">
                {roleLabel}
                {user.campus ? ` · ${user.campus}` : ''}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            disabled={logoutLoading}
            aria-label="Log out"
            title="Log out"
            data-testid="rail-logout-btn"
            className="group relative flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl text-[#94B4C1] transition-colors hover:bg-white/[0.08] hover:text-[#EAE0CF] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#EAE0CF] disabled:opacity-55"
          >
            <svg
              className="h-5 w-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9"
              />
            </svg>
            <RailTooltip>{logoutLoading ? 'Logging out...' : 'Log out'}</RailTooltip>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-h-screen min-w-0 flex-1 flex-col md:pl-[72px]">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-slate-200/80 bg-white/95 px-4 backdrop-blur-md sm:px-6 md:h-15 lg:px-8">
          <div className="flex min-w-0 items-center gap-2.5">
            <NavLink
              to="/dashboard"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#213448] text-xs font-extrabold text-[#EAE0CF] md:hidden"
            >
              A
            </NavLink>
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

            {/* Compact mobile account menu (logout + role) */}
            <div ref={accountMenuRef} className="relative md:hidden">
              <button
                type="button"
                onClick={() => setAccountMenuOpen((prev) => !prev)}
                aria-label="Account menu"
                aria-expanded={accountMenuOpen}
                className="flex cursor-pointer items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 p-0.5 pr-2 text-xs font-semibold text-[#213448] transition hover:border-[#94B4C1]"
              >
                <PlayerAvatar player={user} size="xs" />
                <span className="hidden max-w-[90px] truncate min-[400px]:inline">
                  {user.intraLogin ? `@${user.intraLogin}` : user.firstName || 'Account'}
                </span>
              </button>

              {accountMenuOpen && (
                <div className="absolute right-0 top-full z-40 mt-2 w-60 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xl">
                  <div className="border-b border-slate-100 pb-3">
                    <p className="truncate text-sm font-bold text-[#213448]">{fullName}</p>
                    <p className="truncate text-xs text-[#547792]">
                      {user.intraLogin ? `@${user.intraLogin}` : user.email}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <span className="rounded-full bg-[#EAE0CF] px-2 py-0.5 text-[10px] font-bold text-[#213448]">
                        {roleLabel}
                      </span>
                      {user.campus && (
                        <span className="text-[11px] text-[#547792]">{user.campus}</span>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleLogout}
                    disabled={logoutLoading}
                    className="mt-2.5 flex min-h-[38px] w-full cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-[#213448] transition-colors hover:border-[#94B4C1] hover:bg-white disabled:opacity-55"
                  >
                    {logoutLoading ? 'Logging out...' : 'Log out'}
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full min-w-0 max-w-6xl flex-1 space-y-6 p-4 pb-[calc(5.75rem+env(safe-area-inset-bottom))] sm:p-6 sm:pb-[calc(5.75rem+env(safe-area-inset-bottom))] md:p-7 md:pb-8 lg:p-8 2xl:max-w-7xl">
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

      {/* Fixed Mobile Bottom Navigation Bar (< md) */}
      <nav
        aria-label="Mobile dashboard navigation"
        data-testid="dashboard-mobile-bottom-nav"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-[#547792]/30 bg-[#213448] pb-[env(safe-area-inset-bottom)] text-white md:hidden"
      >
        <div
          className="grid w-full items-stretch px-1"
          style={{ gridTemplateColumns: `repeat(${Math.max(1, navItems.length)}, minmax(0, 1fr))` }}
        >
          {navItems.map((item) => {
            const shortLabel = MOBILE_NAV_LABELS[item.id] || item.label;
            return (
              <NavLink
                key={item.id}
                to={item.to}
                end={item.end}
                data-testid={`mobile-nav-${item.id}`}
                className={({ isActive }) =>
                  `relative flex min-h-[60px] min-w-0 flex-col items-center justify-center gap-1 px-1 py-1.5 text-center transition-colors ${
                    isActive ? 'text-[#EAE0CF]' : 'text-[#94B4C1] hover:text-white'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute top-0 h-[3px] w-8 rounded-b-full bg-[#EAE0CF]"
                      />
                    )}
                    <span
                      className={`flex h-7 w-10 items-center justify-center rounded-full transition-colors ${
                        isActive ? 'bg-white/10' : ''
                      }`}
                    >
                      <SidebarNavIcon id={item.id} className="h-[19px] w-[19px] shrink-0" />
                    </span>
                    <span
                      className={`w-full truncate text-[10px] leading-tight tracking-tight min-[390px]:text-[11px] ${
                        isActive ? 'font-bold' : 'font-medium'
                      }`}
                    >
                      {shortLabel}
                    </span>
                  </>
                )}
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
