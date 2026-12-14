import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { logout } from '../services/auth';

export function scrollToHomeSection(sectionId) {
  if (typeof window === 'undefined') return;
  const prefersReducedMotion = window.matchMedia?.(
    '(prefers-reduced-motion: reduce)'
  )?.matches;
  const behavior = prefersReducedMotion ? 'auto' : 'smooth';

  if (!sectionId || sectionId === 'top') {
    window.scrollTo({ top: 0, behavior });
    return;
  }

  const target = document.getElementById(sectionId);
  if (target) {
    target.scrollIntoView({ behavior, block: 'start' });
  }
}

export function Navbar({ user, authChecking = false, onLogout, overlay = false }) {
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [logoutLoading, setLogoutLoading] = useState(false);
  const [logoutError, setLogoutError] = useState('');
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    if (!overlay) return;

    function handleScroll() {
      setScrolled(window.scrollY > 36);
    }

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [overlay]);

  const overDarkHero = overlay && !scrolled && !menuOpen;

  async function handleLogout() {
    setLogoutError('');
    setLogoutLoading(true);
    try {
      await logout();
      if (onLogout) onLogout(null);
      setMenuOpen(false);
      navigate('/login');
    } catch (err) {
      setLogoutError(err.message || 'Unable to log out right now.');
    } finally {
      setLogoutLoading(false);
    }
  }

  const headerPositionClass = overlay ? 'fixed inset-x-0 top-0 z-30' : 'sticky top-0 z-30';
  const headerSurfaceClass = overDarkHero
    ? 'border-b border-white/10 bg-gradient-to-b from-[#131f2b]/75 to-transparent text-white'
    : 'border-b border-slate-200/75 bg-white/95 text-[#213448] backdrop-blur-md shadow-2xs';

  return (
    <header className={`${headerPositionClass} ${headerSurfaceClass} transition-colors duration-200`}>
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6 2xl:max-w-7xl">
        <Link
          to="/"
          onClick={() => {
            setMenuOpen(false);
            scrollToHomeSection('top');
          }}
          className="flex shrink-0 items-center gap-2.5 transition-opacity hover:opacity-90"
        >
          <div
            className={`flex h-8 w-8 items-center justify-center rounded-xl text-xs font-extrabold transition-colors ${
              overDarkHero ? 'bg-[#EAE0CF] text-[#213448]' : 'bg-[#213448] text-[#EAE0CF]'
            }`}
          >
            A
          </div>
          <span
            className={`font-display text-base font-bold tracking-[-0.02em] ${
              overDarkHero ? 'text-white' : 'text-[#213448]'
            }`}
          >
            Athleets
          </span>
          <span
            className={`hidden rounded-full px-2.5 py-0.5 text-[11px] font-semibold lg:inline-block ${
              overDarkHero
                ? 'border border-white/20 bg-white/10 text-[#EAE0CF]'
                : 'bg-[#EAE0CF]/75 text-[#213448]'
            }`}
          >
            1337 BDS
          </span>
        </Link>

        {/* Desktop & tablet navigation (scrolls cleanly on `/` without adding URL hashes) */}
        <nav
          className={`hidden items-center gap-6 text-sm font-medium md:flex ${
            overDarkHero ? 'text-white/80' : 'text-[#547792]'
          }`}
        >
          <button
            type="button"
            onClick={() => scrollToHomeSection('top')}
            className={`cursor-pointer whitespace-nowrap transition-colors ${
              overDarkHero ? 'text-white hover:text-[#EAE0CF]' : 'text-[#213448] hover:text-[#547792]'
            }`}
          >
            Home
          </button>
          <button
            type="button"
            onClick={() => scrollToHomeSection('vision')}
            className={`cursor-pointer whitespace-nowrap transition-colors ${
              overDarkHero ? 'hover:text-white' : 'hover:text-[#213448]'
            }`}
          >
            Vision
          </button>
          <button
            type="button"
            onClick={() => scrollToHomeSection('mvp-tournaments')}
            className={`cursor-pointer whitespace-nowrap transition-colors ${
              overDarkHero ? 'hover:text-white' : 'hover:text-[#213448]'
            }`}
          >
            Tournaments
          </button>
          {!authChecking && user && (
            <Link
              to="/dashboard"
              className={`whitespace-nowrap transition-colors ${
                overDarkHero ? 'hover:text-white' : 'hover:text-[#213448]'
              }`}
            >
              Workspace
            </Link>
          )}
        </nav>

        {/* Desktop & tablet actions */}
        <div className="hidden min-w-0 items-center gap-2 md:flex">
          {authChecking ? (
            <div
              aria-hidden="true"
              className={`h-8 w-36 animate-pulse rounded-xl ${
                overDarkHero ? 'bg-white/15' : 'bg-slate-200/70'
              }`}
            />
          ) : user ? (
            <>
              <Link
                to="/dashboard"
                className={`flex min-w-0 items-center gap-2 rounded-xl border px-3 py-1.5 text-xs transition-colors ${
                  overDarkHero
                    ? 'border-white/20 bg-white/10 text-white hover:bg-white/20'
                    : 'border-slate-200/90 bg-slate-50/70 text-[#213448] hover:border-[#94B4C1] hover:bg-white'
                }`}
              >
                <span className="max-w-[130px] truncate font-medium lg:max-w-[180px]">
                  {user.email}
                </span>
                <span className="shrink-0 rounded-full bg-[#EAE0CF] px-2 py-0.5 text-[10px] font-semibold text-[#213448]">
                  {user.role}
                </span>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                disabled={logoutLoading}
                className={`shrink-0 cursor-pointer rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors disabled:opacity-55 ${
                  overDarkHero
                    ? 'border-white/25 bg-white/10 text-white hover:bg-white/20'
                    : 'border-slate-200 bg-white text-[#213448] hover:border-[#94B4C1] hover:bg-slate-50'
                }`}
              >
                {logoutLoading ? 'Logging out...' : 'Log out'}
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className={`whitespace-nowrap rounded-xl px-3.5 py-2 text-sm font-medium transition-colors ${
                  overDarkHero
                    ? 'text-white/90 hover:bg-white/10 hover:text-white'
                    : 'text-[#213448] hover:bg-slate-100'
                }`}
              >
                Sign in
              </Link>
              <Link
                to="/signup"
                className={`whitespace-nowrap rounded-xl px-4 py-2 text-sm font-semibold shadow-2xs transition-colors ${
                  overDarkHero
                    ? 'bg-[#EAE0CF] text-[#213448] hover:bg-white'
                    : 'bg-[#213448] text-white hover:bg-[#2c445e]'
                }`}
              >
                BDS Request
              </Link>
            </>
          )}
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-label="Toggle navigation menu"
          aria-expanded={menuOpen}
          className={`cursor-pointer rounded-xl border p-2 transition-colors md:hidden ${
            overDarkHero
              ? 'border-white/25 bg-white/10 text-white hover:bg-white/20'
              : 'border-slate-200 text-[#213448] hover:bg-slate-50'
          }`}
        >
          <svg
            className="h-5 w-5"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            {menuOpen ? (
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            ) : (
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
            )}
          </svg>
        </button>
      </div>

      {/* Mobile drawer */}
      {menuOpen && (
        <div className="border-t border-slate-100 bg-white px-4 py-4 sm:px-6 md:hidden">
          <div className="flex flex-col gap-1.5 text-sm font-medium text-[#547792]">
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                scrollToHomeSection('top');
              }}
              className="w-full cursor-pointer rounded-lg px-2 py-2 text-left text-[#213448] hover:bg-slate-50"
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                scrollToHomeSection('vision');
              }}
              className="w-full cursor-pointer rounded-lg px-2 py-2 text-left hover:bg-slate-50"
            >
              Vision
            </button>
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                scrollToHomeSection('mvp-tournaments');
              }}
              className="w-full cursor-pointer rounded-lg px-2 py-2 text-left hover:bg-slate-50"
            >
              Tournaments
            </button>
            {!authChecking && user && (
              <Link
                to="/dashboard"
                onClick={() => setMenuOpen(false)}
                className="rounded-lg px-2 py-2 text-[#213448] hover:bg-slate-50"
              >
                Workspace
              </Link>
            )}

            <div className="mt-2 border-t border-slate-100 pt-3">
              {authChecking ? (
                <div aria-hidden="true" className="h-10 w-full animate-pulse rounded-xl bg-slate-100" />
              ) : user ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="min-w-0 truncate font-medium text-[#213448]">{user.email}</span>
                    <span className="shrink-0 rounded-full bg-[#EAE0CF] px-2 py-0.5 font-semibold text-[#213448]">
                      {user.role}
                    </span>
                  </div>
                  <Link
                    to="/dashboard"
                    onClick={() => setMenuOpen(false)}
                    className="block w-full rounded-xl bg-[#213448] px-4 py-2.5 text-center text-sm font-semibold text-white"
                  >
                    Go to Dashboard
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    disabled={logoutLoading}
                    className="w-full cursor-pointer rounded-xl border border-slate-200 px-4 py-2.5 text-center text-sm font-semibold text-[#213448] disabled:opacity-55"
                  >
                    {logoutLoading ? 'Logging out...' : 'Log out'}
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-2.5 min-[360px]:grid-cols-2">
                  <Link
                    to="/login"
                    onClick={() => setMenuOpen(false)}
                    className="rounded-xl border border-slate-200 px-3 py-2.5 text-center text-sm font-semibold text-[#213448]"
                  >
                    Sign in
                  </Link>
                  <Link
                    to="/signup"
                    onClick={() => setMenuOpen(false)}
                    className="rounded-xl bg-[#213448] px-3 py-2.5 text-center text-sm font-semibold text-white"
                  >
                    BDS Request
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {logoutError && (
        <div
          role="alert"
          className="border-t border-red-200 bg-red-50 px-6 py-2 text-center text-xs font-medium text-red-700"
        >
          {logoutError}
        </div>
      )}
    </header>
  );
}
