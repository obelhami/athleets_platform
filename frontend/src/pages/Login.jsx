import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Input } from '../components/Input';
import { Button } from '../components/Button';
import {
  forgotPassword,
  getCurrentUser,
  login,
  loginWith42,
  logout,
} from '../services/auth';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const OAUTH_ERROR_MESSAGES = {
  oauth_cancelled: '42 Intra authorization was cancelled.',
  oauth_invalid_state:
    'OAuth verification failed or expired. Please try signing in with 42 Intra again.',
  oauth_token_failed:
    'Unable to complete authentication with 42 Intra. Please try again.',
  oauth_profile_failed: 'Could not retrieve your 42 Intra profile details.',
  oauth_no_campus: 'Your 42 Intra account does not have an assigned campus.',
  oauth_account_inactive:
    'Your account is currently inactive. Please contact a platform administrator.',
  oauth_account_conflict:
    'This email is associated with an administrator or BDS account. Please sign in with your email and password.',
  oauth_failed: '42 Intra authentication failed. Please try again.',
};

export function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const statusMessage = location.state?.statusMessage || '';
  const oauthErrorCode = searchParams.get('oauthError') || '';
  const initialOAuthError = OAUTH_ERROR_MESSAGES[oauthErrorCode] || '';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [logoutLoading, setLogoutLoading] = useState(false);
  const [error, setError] = useState(initialOAuthError);

  useEffect(() => {
    if (oauthErrorCode && OAUTH_ERROR_MESSAGES[oauthErrorCode]) {
      setError(OAUTH_ERROR_MESSAGES[oauthErrorCode]);
    }
  }, [oauthErrorCode]);
  const [existingUser, setExistingUser] = useState(null);

  // Inline forgot-password flow backed by POST /api/auth/forgot-password
  const [showForgot, setShowForgot] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotMessage, setForgotMessage] = useState('');
  const [forgotError, setForgotError] = useState('');

  useEffect(() => {
    getCurrentUser({ silentUnauthorized: true })
      .then((data) => {
        if (data?.user) setExistingUser(data.user);
      })
      .catch(() => {
        // Not logged in
      });
  }, []);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError('Email and password are required.');
      return;
    }

    if (!EMAIL_REGEX.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    setLoading(true);
    try {
      await login({ email: trimmedEmail, password });
      setPassword('');
      const from = location.state?.from;
      const safeDestination =
        typeof from === 'string' && from.startsWith('/dashboard') ? from : '/dashboard';
      navigate(safeDestination, { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleForgotSubmit(event) {
    event.preventDefault();
    setForgotError('');
    setForgotMessage('');

    const trimmedEmail = forgotEmail.trim();
    if (!EMAIL_REGEX.test(trimmedEmail)) {
      setForgotError('Please enter a valid email address.');
      return;
    }

    setForgotLoading(true);
    try {
      const data = await forgotPassword(trimmedEmail);
      setForgotMessage(
        data?.message ||
          'If an account exists with this email, you will receive a password reset link.'
      );
    } catch (err) {
      setForgotError(err.message);
    } finally {
      setForgotLoading(false);
    }
  }

  async function handleLogout() {
    setError('');
    setLogoutLoading(true);
    try {
      await logout();
      setExistingUser(null);
      navigate('/login', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setLogoutLoading(false);
    }
  }

  return (
    <div className="min-h-screen overflow-x-clip bg-[#F8FAFC] lg:grid lg:grid-cols-12">
      {/* Left editorial panel */}
      <aside className="flex flex-col justify-between bg-[#213448] px-4 py-6 text-white sm:px-10 sm:py-8 lg:col-span-5 lg:px-12 lg:py-14">
        <Link to="/" className="flex w-fit items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EAE0CF] text-sm font-bold text-[#213448]">
            A
          </div>
          <span className="text-base font-bold tracking-tight text-white">
            ATHLEETS
          </span>
        </Link>

        <div className="my-5 max-w-md space-y-3 sm:my-7 lg:my-0 lg:space-y-4">
          <span className="inline-block rounded-full border border-[#94B4C1]/40 bg-[#547792]/25 px-3 py-1 text-xs font-semibold text-[#EAE0CF]">
            1337 Bureau des Sports
          </span>
          <h1 className="text-2xl font-bold leading-tight tracking-tight text-white sm:text-3xl lg:text-4xl">
            One platform for every campus event.
          </h1>
          <p className="text-sm leading-relaxed text-[#94B4C1] sm:text-base">
            Access your Athleets workspace. Students sign in with 42 Intra, while
            BDS coordinators and administrators use their email and password.
          </p>
        </div>

        <div className="hidden max-w-md gap-3 sm:grid sm:grid-cols-2">
          <div className="rounded-lg border border-white/10 bg-white/5 p-3.5">
            <p className="text-xs font-semibold text-[#EAE0CF]">42 Students</p>
            <p className="mt-1 text-xs leading-relaxed text-[#94B4C1]">
              One-click OAuth login for players and team captains.
            </p>
          </div>
          <div className="rounded-lg border border-white/10 bg-white/5 p-3.5">
            <p className="text-xs font-semibold text-[#EAE0CF]">BDS &amp; Admin</p>
            <p className="mt-1 text-xs leading-relaxed text-[#94B4C1]">
              Manage campus football tournaments and event workflows.
            </p>
          </div>
        </div>
      </aside>

      {/* Right authentication card */}
      <main className="flex min-w-0 items-center justify-center px-4 py-8 sm:px-10 sm:py-10 lg:col-span-7 lg:px-12">
        <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 sm:p-8">
          {existingUser ? (
            <div className="space-y-5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#547792]">
                  Active Session
                </p>
                <h2 className="mt-1 text-2xl font-bold tracking-tight text-[#213448]">
                  You are signed in
                </h2>
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
                >
                  {error}
                </div>
              )}

              <div className="space-y-1.5 rounded-lg border border-slate-200 bg-[#F8FAFC] p-4 text-sm text-[#213448]">
                <p className="break-all">
                  <span className="font-semibold">Email:</span> {existingUser.email}
                </p>
                <p>
                  <span className="font-semibold">Role:</span> {existingUser.role}
                </p>
                {existingUser.campus && (
                  <p>
                    <span className="font-semibold">Campus:</span> {existingUser.campus}
                  </p>
                )}
              </div>

              <div className="space-y-2.5">
                <Link
                  to="/dashboard"
                  className="flex w-full items-center justify-center rounded-lg bg-[#213448] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#2c445e]"
                >
                  Open Workspace
                </Link>
                <Button
                  variant="outline"
                  loading={logoutLoading}
                  onClick={handleLogout}
                >
                  {logoutLoading ? 'Logging out...' : 'Log out'}
                </Button>
              </div>
            </div>
          ) : (
            <>
              <div className="mb-6">
                <h2 className="text-2xl font-bold tracking-tight text-[#213448]">
                  Sign in to Athleets
                </h2>
                <p className="mt-1 text-sm text-[#547792]">
                  Choose 42 Intra or enter your BDS credentials.
                </p>
              </div>

              <button
                type="button"
                onClick={loginWith42}
                className="inline-flex w-full items-center justify-center gap-2.5 rounded-lg border border-black bg-[#000000] px-4 py-2.5 text-sm font-semibold tracking-tight text-white transition-colors hover:bg-neutral-800 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-[#94B4C1] focus-visible:ring-offset-2"
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className="h-5 w-5 shrink-0 fill-current text-white"
                >
                  <path d="M19.581 16.851H24v-4.439ZM24 3.574h-4.419v4.42l-4.419 4.418v4.44h4.419v-4.44L24 7.993Zm-4.419 0h-4.419v4.42zm-6.324 8.838H4.419l8.838-8.838H8.838L0 12.412v3.595h8.838v4.419h4.419z" />
                </svg>
                <span>Continue with 42 Intra</span>
              </button>

              <div className="my-5 flex items-center gap-3">
                <div className="h-px flex-1 bg-slate-200" />
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#547792]">
                  Or BDS / Admin Email
                </span>
                <div className="h-px flex-1 bg-slate-200" />
              </div>

              {statusMessage && (
                <div
                  role="status"
                  className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm font-medium text-emerald-800"
                >
                  {statusMessage}
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
                >
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                <Input
                  id="email"
                  label="Email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="coordinator@1337.ma"
                  autoComplete="email"
                  required
                />

                <Input
                  id="password"
                  label="Password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  required
                />

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setShowForgot((prev) => !prev);
                      setForgotEmail(email);
                      setForgotError('');
                      setForgotMessage('');
                    }}
                    className="text-xs font-medium text-[#547792] transition-colors hover:text-[#213448]"
                  >
                    {showForgot ? 'Hide password reset' : 'Forgot password?'}
                  </button>
                </div>

                <Button type="submit" loading={loading}>
                  {loading ? 'Signing in...' : 'Sign in'}
                </Button>
              </form>

              {showForgot && (
                <form
                  onSubmit={handleForgotSubmit}
                  className="mt-4 space-y-3 rounded-lg border border-slate-200 bg-[#F8FAFC] p-4"
                  noValidate
                >
                  <p className="text-xs font-semibold text-[#213448]">
                    Request a password reset link
                  </p>

                  {forgotError && (
                    <p className="text-xs text-red-700">{forgotError}</p>
                  )}
                  {forgotMessage && (
                    <p className="text-xs text-[#213448]">{forgotMessage}</p>
                  )}

                  <Input
                    id="forgot-email"
                    type="email"
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    placeholder="Enter your account email"
                    required
                  />

                  <Button
                    type="submit"
                    variant="secondary"
                    size="sm"
                    loading={forgotLoading}
                  >
                    {forgotLoading ? 'Sending link...' : 'Send reset link'}
                  </Button>
                </form>
              )}

              <p className="mt-6 text-center text-sm text-[#547792]">
                Campus BDS coordinator?{' '}
                <Link
                  to="/signup"
                  className="font-semibold text-[#213448] underline decoration-[#94B4C1] underline-offset-4 hover:text-[#547792]"
                >
                  Request an account
                </Link>
              </p>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
