import { useEffect, useState } from 'react';
import { Link, Navigate, Outlet, useLocation, useOutletContext } from 'react-router-dom';
import { getCurrentUser } from '../services/auth';
import { getRoleLabel } from '../utils/permissions';

function UnauthorizedFallback({ userRole }) {
  return (
    <div className="mx-auto max-w-xl rounded-xl border border-slate-200 bg-white p-6 text-center shadow-sm sm:p-8">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-700">
        <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="12" r="9" />
          <path strokeLinecap="round" d="M15 9l-6 6M9 9l6 6" />
        </svg>
      </div>
      <h1 className="mt-4 text-lg font-bold text-[#213448]">Access Restricted</h1>
      <p className="mt-2 text-sm text-slate-600">
        Your account role (<span className="font-semibold text-[#213448]">{getRoleLabel(userRole)}</span>) is not authorized to view this page.
      </p>
      <div className="mt-6">
        <Link
          to="/dashboard"
          className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[#213448] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#547792]"
        >
          Return to Dashboard
        </Link>
      </div>
    </div>
  );
}

export function ProtectedRoute({ allowedRoles, children }) {
  const location = useLocation();
  const outletContext = useOutletContext();
  const parentUser = outletContext?.user || null;

  const [user, setUser] = useState(parentUser);
  const [loading, setLoading] = useState(!parentUser);

  useEffect(() => {
    if (parentUser) {
      setUser(parentUser);
      setLoading(false);
      return;
    }

    let isMounted = true;

    async function verifySession() {
      try {
        const data = await getCurrentUser();
        if (isMounted) {
          setUser(data?.user || null);
        }
      } catch {
        if (isMounted) {
          setUser(null);
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    verifySession();

    function handleUnauthorized() {
      if (isMounted) {
        setUser(null);
      }
    }

    function handleSessionRefreshed(event) {
      const refreshedUser = event?.detail?.user;
      if (isMounted && refreshedUser) {
        setUser(refreshedUser);
      }
    }

    window.addEventListener('athleets:unauthorized', handleUnauthorized);
    window.addEventListener('athleets:session-refreshed', handleSessionRefreshed);

    return () => {
      isMounted = false;
      window.removeEventListener('athleets:unauthorized', handleUnauthorized);
      window.removeEventListener('athleets:session-refreshed', handleSessionRefreshed);
    };
  }, [parentUser]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] px-4">
        <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3.5 text-sm font-medium text-[#213448] shadow-sm">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#94B4C1] border-t-[#213448]" />
          Verifying workspace session...
        </div>
      </div>
    );
  }

  if (!user) {
    const redirectTarget = `${location.pathname}${location.search || ''}`;
    return <Navigate to="/login" state={{ from: redirectTarget }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    if (outletContext?.user) {
      return <UnauthorizedFallback userRole={user.role} />;
    }
    return <Navigate to="/dashboard" replace />;
  }

  if (children) {
    return typeof children === 'function' ? children({ user }) : children;
  }

  return <Outlet context={{ user, setUser }} />;
}
