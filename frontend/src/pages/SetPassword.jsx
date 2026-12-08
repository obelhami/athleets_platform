import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '../components/Button';
import { Input } from '../components/Input';
import { setBDSPassword, validateBDSInvitation } from '../services/auth';

export function SetPassword() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = (searchParams.get('token') || '').trim();

  const [checkingToken, setCheckingToken] = useState(true);
  const [tokenValid, setTokenValid] = useState(false);
  const [tokenError, setTokenError] = useState('');
  const [invitation, setInvitation] = useState(null);

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let isMounted = true;

    async function verifyToken() {
      if (!token) {
        if (isMounted) {
          setTokenValid(false);
          setTokenError(
            'Missing activation token. Please open the exact invitation link sent to your email or contact a platform administrator.'
          );
          setCheckingToken(false);
        }
        return;
      }

      setCheckingToken(true);
      setTokenError('');

      try {
        const data = await validateBDSInvitation(token);
        if (isMounted) {
          setInvitation(data?.invitation || null);
          setTokenValid(true);
        }
      } catch (err) {
        if (isMounted) {
          setTokenValid(false);
          setInvitation(null);
          setTokenError(
            err.message ||
              'This invitation link is invalid or has expired. Please contact the platform administrator.'
          );
        }
      } finally {
        if (isMounted) {
          setCheckingToken(false);
        }
      }
    }

    verifyToken();

    return () => {
      isMounted = false;
    };
  }, [token]);

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError('');

    if (!password || !confirmPassword) {
      setFormError('Please enter and confirm your new password.');
      return;
    }

    if (password.length < 8) {
      setFormError('Password must contain at least 8 characters.');
      return;
    }

    if (password.length > 72) {
      setFormError('Password must not exceed 72 characters.');
      return;
    }

    if (password !== confirmPassword) {
      setFormError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const data = await setBDSPassword({
        token,
        password,
        confirmPassword,
      });

      navigate('/login', {
        replace: true,
        state: {
          statusMessage:
            data?.message ||
            'Password created successfully. You can now sign in to your BDS workspace.',
        },
      });
    } catch (err) {
      setFormError(err.message);
      if (err.status === 400 || err.status === 409) {
        const msg = (err.message || '').toLowerCase();
        if (msg.includes('expired') || msg.includes('used') || msg.includes('already exists') || msg.includes('invitation link')) {
          setTokenValid(false);
          setTokenError(err.message);
        }
      }
    } finally {
      setSubmitting(false);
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
            BDS Account Activation
          </span>
          <h1 className="text-2xl font-bold leading-tight tracking-tight text-white sm:text-3xl lg:text-4xl">
            Activate your BDS coordinator access.
          </h1>
          <p className="text-sm leading-relaxed text-[#94B4C1] sm:text-base">
            Create a strong password to finalize your Bureau des Sports account and
            start managing campus competitions.
          </p>
        </div>

        <div className="hidden max-w-md rounded-lg border border-white/10 bg-white/5 p-4 text-xs sm:block">
          <p className="font-semibold text-[#EAE0CF]">Single-Use Activation</p>
          <p className="mt-1 leading-relaxed text-[#94B4C1]">
            Invitation links expire after 24 hours and can only be used once. Contact
            your platform administrator if you need a fresh link.
          </p>
        </div>
      </aside>

      {/* Right form card */}
      <main className="flex min-w-0 items-center justify-center px-4 py-8 sm:px-10 sm:py-10 lg:col-span-7 lg:px-12">
        <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 sm:p-8">
          {checkingToken ? (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <span className="h-7 w-7 animate-spin rounded-full border-2 border-[#94B4C1] border-t-[#213448]" />
              <p className="mt-4 text-sm font-semibold text-[#213448]">
                Verifying your invitation link...
              </p>
              <p className="mt-1 text-xs text-[#547792]">
                Please wait a moment while we validate your activation token.
              </p>
            </div>
          ) : !tokenValid ? (
            <div className="space-y-5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-red-700">
                  Invitation Unavailable
                </p>
                <h2 className="mt-1 text-2xl font-bold tracking-tight text-[#213448]">
                  Activation link invalid or expired
                </h2>
              </div>

              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm leading-relaxed text-red-700"
              >
                {tokenError}
              </div>

              <p className="text-sm leading-relaxed text-[#547792]">
                If your invitation expired before activation or has already been used,
                either sign in with your existing password or contact a platform
                administrator to issue a new invitation.
              </p>

              <div className="grid gap-2.5 sm:grid-cols-2">
                <Link
                  to="/login"
                  className="inline-flex min-h-[42px] items-center justify-center rounded-lg bg-[#213448] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#2c445e]"
                >
                  Go to Sign in
                </Link>
                <Link
                  to="/signup"
                  className="inline-flex min-h-[42px] items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-[#213448] transition-colors hover:border-[#94B4C1] hover:bg-slate-50"
                >
                  Request BDS Access
                </Link>
              </div>
            </div>
          ) : (
            <>
              <div className="mb-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#547792]">
                  Step 2 of 2 · Account Setup
                </p>
                <h2 className="mt-1 text-2xl font-bold tracking-tight text-[#213448]">
                  Set your BDS password
                </h2>
                <p className="mt-1 text-sm text-[#547792]">
                  Welcome{invitation?.firstName ? `, ${invitation.firstName}` : ''}.
                  Choose a password for your coordinator account.
                </p>
              </div>

              {invitation && (
                <div className="mb-5 space-y-1.5 rounded-lg border border-slate-200 bg-[#F8FAFC] p-3.5 text-xs text-[#213448]">
                  <p className="font-semibold">
                    {invitation.firstName} {invitation.lastName}
                  </p>
                  <p className="break-all text-[#547792]">{invitation.email}</p>
                  {invitation.campus && (
                    <span className="inline-block rounded bg-[#EAE0CF] px-2 py-0.5 text-[11px] font-semibold text-[#213448]">
                      Campus: {invitation.campus}
                    </span>
                  )}
                </div>
              )}

              {formError && (
                <div
                  role="alert"
                  className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
                >
                  {formError}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                <Input
                  id="new-password"
                  label="Password"
                  hint="At least 8 characters"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Create a strong password"
                  autoComplete="new-password"
                  required
                />

                <Input
                  id="confirm-password"
                  label="Confirm password"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your password"
                  autoComplete="new-password"
                  required
                />

                <Button type="submit" loading={submitting}>
                  {submitting ? 'Activating account...' : 'Activate Account & Set Password'}
                </Button>
              </form>

              <p className="mt-6 text-center text-sm text-[#547792]">
                Already activated?{' '}
                <Link
                  to="/login"
                  className="font-semibold text-[#213448] underline decoration-[#94B4C1] underline-offset-4 hover:text-[#547792]"
                >
                  Sign in
                </Link>
              </p>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
