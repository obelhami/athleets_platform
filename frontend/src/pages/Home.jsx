import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Navbar, scrollToHomeSection } from '../components/Navbar';
import { getCurrentUser } from '../services/auth';

const PILLARS = [
  {
    index: '01',
    title: 'Structured Competitions',
    description:
      'Run single-table leagues or group stages with automatic knockout progression and verified standings.',
  },
  {
    index: '02',
    title: 'Team & Roster Control',
    description:
      'Assign captains, invite students through 42 Intra, and manage transfer market windows effortlessly.',
  },
  {
    index: '03',
    title: 'Live Match Operations',
    description:
      'Schedule fixtures, track goals, assists, and cards live in Match Center, and publish results instantly.',
  },
];

export function Home() {
  const [user, setUser] = useState(null);
  const [authChecking, setAuthChecking] = useState(true);

  useEffect(() => {
    let mounted = true;

    function normalizeHashNavigation() {
      if (typeof window !== 'undefined' && window.location.hash) {
        const targetId = window.location.hash.replace(/^#/, '');
        window.history.replaceState(null, '', '/');
        window.setTimeout(() => scrollToHomeSection(targetId), 50);
      }
    }

    normalizeHashNavigation();
    window.addEventListener('hashchange', normalizeHashNavigation);

    getCurrentUser({ silentUnauthorized: true })
      .then((data) => {
        if (mounted && data?.user) setUser(data.user);
      })
      .catch(() => {
        // Guest visitor
      })
      .finally(() => {
        if (mounted) setAuthChecking(false);
      });

    return () => {
      mounted = false;
      window.removeEventListener('hashchange', normalizeHashNavigation);
    };
  }, []);

  return (
    <div id="top" className="min-h-screen overflow-x-clip bg-[#F7F9FB] text-[#213448]">
      <Navbar user={user} authChecking={authChecking} onLogout={setUser} overlay />

      {/* Full-Viewport Football Hero (scrolls naturally with the page) */}
      <section className="relative flex min-h-[100svh] w-full flex-col justify-end overflow-hidden bg-[#213448]">
        <img
          src="/assets/liga.JPG"
          alt="1337 football pitch under night floodlights and supporters flares"
          decoding="async"
          fetchPriority="high"
          className="pointer-events-none absolute inset-0 h-full w-full select-none object-cover object-[56%_50%] md:object-center"
        />

        {/* Subtle directional scrim strictly for text & navbar contrast */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#111c27]/85 via-[#111c27]/20 to-[#111c27]/35"
        />

        <div className="athleets-hero-in relative z-10 mx-auto w-full max-w-6xl px-4 pb-8 pt-28 sm:px-6 sm:pb-10 lg:pb-11 2xl:max-w-7xl">
          <div className="max-w-xl">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#EAE0CF]">
              Athleets · 1337 Football
            </p>

            <h1 className="mt-3 text-3xl font-bold leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-[3.5rem]">
              Football, organized for real competition.
            </h1>

            <p className="mt-3 max-w-md text-sm leading-relaxed text-white/85 sm:text-base">
              Leagues, group stages, squads, and live matchdays across 1337 campuses.
            </p>

            <div className="mt-6">
              <Link
                to="/tournaments"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#EAE0CF] px-5 py-2.5 text-sm font-semibold text-[#213448] transition-colors hover:bg-white"
              >
                <span>Explore Tournaments</span>
                <svg
                  viewBox="0 0 20 20"
                  className="h-4 w-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden="true"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M4.5 10h11m-4.5-4.5L15.5 10 11 14.5"
                  />
                </svg>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Core Capabilities */}
      <section
        id="vision"
        className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24 2xl:max-w-7xl"
      >
        <div className="max-w-xl space-y-2.5">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#547792]">
            Platform Overview
          </p>
          <h2 className="text-2xl font-bold tracking-tight text-[#213448] sm:text-3xl">
            Everything needed to run a tournament.
          </h2>
          <p className="text-sm leading-relaxed text-[#547792] sm:text-base">
            Designed for clarity from initial registration to the final whistle.
          </p>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {PILLARS.map((item) => (
            <article
              key={item.title}
              className="rounded-2xl border border-slate-200/80 bg-white p-6 sm:p-7"
            >
              <span className="text-xs font-semibold tracking-wider text-[#94B4C1]">
                {item.index}
              </span>
              <h3 className="mt-3 text-base font-bold tracking-tight text-[#213448]">
                {item.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#547792]">
                {item.description}
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* Simple Call to Action Band */}
      <section
        id="mvp-tournaments"
        className="border-t border-slate-200/80 bg-[#213448] py-16 text-white sm:py-20"
      >
        <div className="mx-auto flex max-w-6xl flex-col justify-between gap-8 px-4 sm:px-6 lg:flex-row lg:items-center 2xl:max-w-7xl">
          <div className="max-w-xl space-y-2">
            <h2 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Ready for your next campus competition?
            </h2>
            <p className="text-sm leading-relaxed text-[#94B4C1] sm:text-base">
              42 students sign in with Intra. Campus BDS teams can request coordinator access.
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-3">
            {authChecking ? (
              <div
                aria-hidden="true"
                className="h-11 w-40 animate-pulse rounded-xl bg-white/15"
              />
            ) : user ? (
              <>
                <Link
                  to="/dashboard"
                  className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#EAE0CF] px-5 py-2.5 text-sm font-semibold text-[#213448] transition-colors hover:bg-white"
                >
                  Go to Dashboard
                </Link>
                <Link
                  to="/tournaments"
                  className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-white/25 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:border-[#94B4C1] hover:bg-white/10"
                >
                  Browse Tournaments
                </Link>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#EAE0CF] px-5 py-2.5 text-sm font-semibold text-[#213448] transition-colors hover:bg-white"
                >
                  Sign in
                </Link>
                <Link
                  to="/signup"
                  className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-white/25 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:border-[#94B4C1] hover:bg-white/10"
                >
                  Request BDS Access
                </Link>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Minimal Footer */}
      <footer className="border-t border-slate-200/80 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col justify-between gap-4 px-4 py-8 sm:flex-row sm:items-center sm:px-6 2xl:max-w-7xl">
          <div className="flex items-center gap-2 text-sm">
            <span className="font-bold text-[#213448]">Athleets</span>
            <span className="text-[#547792]">· 1337 Bureau des Sports</span>
          </div>

          <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-[#547792]">
            <button
              type="button"
              onClick={() => scrollToHomeSection('top')}
              className="cursor-pointer hover:text-[#213448]"
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => scrollToHomeSection('vision')}
              className="cursor-pointer hover:text-[#213448]"
            >
              Overview
            </button>
            {!authChecking && user ? (
              <>
                <Link to="/tournaments" className="hover:text-[#213448]">
                  Tournaments
                </Link>
                <Link to="/dashboard" className="hover:text-[#213448]">
                  Dashboard
                </Link>
              </>
            ) : !authChecking ? (
              <>
                <Link to="/login" className="hover:text-[#213448]">
                  Sign in
                </Link>
                <Link to="/signup" className="hover:text-[#213448]">
                  BDS Request
                </Link>
              </>
            ) : null}
          </div>
        </div>
      </footer>
    </div>
  );
}
