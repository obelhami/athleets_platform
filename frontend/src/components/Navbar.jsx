import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { logout } from '../services/auth';

export function Navbar({ user, onLogout }) {
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [logoutLoading, setLogoutLoading] = useState(false);
  const [logoutError, setLogoutError] = useState('');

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

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/75 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6 2xl:max-w-7xl">
        <Link
          to="/"
          onClick={() => setMenuOpen(false)}
          className="flex shrink-0 items-center gap-2.5 transition-opacity hover:opacity-90"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#213448] text-xs font-extrabold text-[#EAE0CF]">
            A
          </div>
          <span className="text-base font-bold tracking-tight text-[#213448]">
            Athleets
          </span>
          <span className="hidden rounded-full bg-[#EAE0CF]/75 px-2.5 py-0.5 text-[11px] font-semibold text-[#213448] lg:inline-block">
            1337 BDS
          </span>
        </Link>

        {/* Desktop & tablet navigation */}
        <nav className="hidden items-center gap-6 text-sm font-medium text-[#547792] md:flex">
          <a href="#top" className="whitespace-nowrap text-[#213448] transition-colors hover:text-[#547792]">
            Home
          </a>
          <a href="#vision" className="whitespace-nowrap transition-colors hover:text-[#213448]">
            Vision
          </a>
          <a href="#mvp-tournaments" className="whitespace-nowrap transition-colors hover:text-[#213448]">
            Tournaments
          </a>
          {user && (
            <Link to="/dashboard" className="whitespace-nowrap transition-colors hover:text-[#213448]">
              Workspace
            </Link>
          )}
        </nav>

        {/* Desktop & tablet actions */}
        <div className="hidden min-w-0 items-center gap-2 md:flex">
          {user ? (
            <>
              <Link
                to="/dashboard"
                className="flex min-w-0 items-center gap-2 rounded-xl border border-slate-200/90 bg-slate-50/70 px-3 py-1.5 text-xs transition-colors hover:border-[#94B4C1] hover:bg-white"
              >
                <span className="max-w-[130px] truncate font-medium text-[#213448] lg:max-w-[180px]">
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
                className="shrink-0 cursor-pointer rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#213448] transition-colors hover:border-[#94B4C1] hover:bg-slate-50 disabled:opacity-55"
              >
                {logoutLoading ? 'Logging out...' : 'Log out'}
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="whitespace-nowrap rounded-xl px-3.5 py-2 text-sm font-medium text-[#213448] transition-colors hover:bg-slate-100"
              >
                Sign in
              </Link>
              <Link
                to="/signup"
                className="whitespace-nowrap rounded-xl bg-[#213448] px-4 py-2 text-sm font-semibold text-white shadow-2xs transition-colors hover:bg-[#2c445e]"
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
          className="cursor-pointer rounded-xl border border-slate-200 p-2 text-[#213448] transition-colors hover:bg-slate-50 md:hidden"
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
            <a href="#top" onClick={() => setMenuOpen(false)} className="rounded-lg px-2 py-2 text-[#213448] hover:bg-slate-50">
              Home
            </a>
            <a href="#vision" onClick={() => setMenuOpen(false)} className="rounded-lg px-2 py-2 hover:bg-slate-50">
              Vision
            </a>
            <a href="#mvp-tournaments" onClick={() => setMenuOpen(false)} className="rounded-lg px-2 py-2 hover:bg-slate-50">
              Tournaments
            </a>
            {user && (
              <Link to="/dashboard" onClick={() => setMenuOpen(false)} className="rounded-lg px-2 py-2 text-[#213448] hover:bg-slate-50">
                Workspace
              </Link>
            )}

            <div className="mt-2 border-t border-slate-100 pt-3">
              {user ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="min-w-0 truncate font-medium text-[#213448]">{user.email}</span>
                    <span className="shrink-0 rounded-full bg-[#EAE0CF] px-2 py-0.5 font-semibold text-[#213448]">
                      {user.role}
                    </span>
                  </div>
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
