import { useEffect, useState } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { getCurrentUser } from '../services/auth';

function getSafeAuthenticatedRedirect(from) {
  if (
    typeof from === 'string' &&
    (from.startsWith('/dashboard') ||
      from.startsWith('/tournaments') ||
      from.startsWith('/tournament/') ||
      from.startsWith('/teams/') ||
      from.startsWith('/players/'))
  ) {
    return from;
  }
  return '/dashboard';
}

/**
 * Prevents authenticated users from accessing guest-only auth pages
 * (/login, /signin, /signup), waiting for session resolution first so
 * Sign In / Sign Up UI never flashes briefly when already signed in.
 */
export function GuestRoute() {
  const location = useLocation();
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let mounted = true;

    getCurrentUser({ silentUnauthorized: true })
      .then((data) => {
        if (mounted) {
          setUser(data?.user || null);
        }
      })
      .catch(() => {
        if (mounted) {
          setUser(null);
        }
      })
      .finally(() => {
        if (mounted) {
          setChecking(false);
        }
      });

    function handleSessionRefreshed(event) {
      if (mounted && event?.detail?.user) {
        setUser(event.detail.user);
        setChecking(false);
      }
    }

    function handleUnauthorized() {
      if (mounted) {
        setUser(null);
        setChecking(false);
      }
    }

    window.addEventListener('athleets:session-refreshed', handleSessionRefreshed);
    window.addEventListener('athleets:unauthorized', handleUnauthorized);

    return () => {
      mounted = false;
      window.removeEventListener('athleets:session-refreshed', handleSessionRefreshed);
      window.removeEventListener('athleets:unauthorized', handleUnauthorized);
    };
  }, [location.pathname]);

  if (checking) {
    return (
      <div
        data-testid="auth-session-checking"
        className="flex min-h-screen items-center justify-center bg-[#F8FAFC] px-4"
      >
        <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3.5 text-sm font-medium text-[#213448] shadow-sm">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#94B4C1] border-t-[#213448]" />
          Checking session...
        </div>
      </div>
    );
  }

  if (user) {
    const target = getSafeAuthenticatedRedirect(location.state?.from);
    return <Navigate to={target} replace />;
  }

  return <Outlet />;
}
