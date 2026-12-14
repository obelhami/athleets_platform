import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Navbar, scrollToHomeSection } from '../components/Navbar';
import { HeroTypedHeadline } from '../components/home/HeroTypedHeadline';
import { ScrollReveal } from '../components/home/ScrollReveal';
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
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#111c27]/90 via-[#111c27]/35 to-[#111c27]/35"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#111c27]/60 via-[#111c27]/15 to-transparent"
        />

        <div className="relative z-10 mx-auto w-full max-w-6xl px-4 pb-10 pt-28 sm:px-6 sm:pb-12 lg:pb-14 2xl:max-w-7xl">
          <div className="max-w-4xl">
            <p className="athleets-hero-stagger inline-flex items-center gap-2.5 font-display text-[11px] font-semibold uppercase tracking-[0.24em] text-[#EAE0CF] sm:text-xs">
              <span aria-hidden="true" className="h-px w-6 bg-[#94B4C1]" />
              <span>Athleets · 1337 Football</span>
            </p>

            <HeroTypedHeadline className="athleets-hero-stagger mt-3.5 [animation-delay:70ms]" />

            <p className="athleets-hero-stagger mt-4 max-w-lg text-[clamp(0.95rem,1.2vw,1.125rem)] font-normal leading-[1.6] tracking-[-0.005em] text-white/85 [animation-delay:150ms]">
              Leagues, group stages, 42 Intra squads, and live matchdays across 1337 campuses.
            </p>

            <div className="athleets-hero-stagger mt-7 flex flex-wrap items-center gap-3 [animation-delay:230ms]">
              <Link
                to="/tournaments"
                className="group inline-flex min-h-[46px] items-center gap-2.5 rounded-xl bg-[#EAE0CF] px-5.5 py-2.5 font-display text-sm font-semibold tracking-[-0.01em] text-[#213448] transition-colors hover:bg-white"
              >
                <span>Explore Tournaments</span>
                <svg
                  viewBox="0 0 20 20"
                  className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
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
        className="mx-auto max-w-6xl scroll-mt-14 px-4 py-16 sm:px-6 sm:py-24 2xl:max-w-7xl"
      >
        <div className="max-w-2xl space-y-3">
          <ScrollReveal as="p" className="font-display text-xs font-semibold uppercase tracking-[0.2em] text-[#547792]">
            Platform Overview
          </ScrollReveal>
          <ScrollReveal
            as="h2"
            delay={70}
            className="font-display text-[clamp(1.65rem,3.1vw,2.5rem)] font-bold leading-[1.12] tracking-[-0.025em] text-[#213448]"
          >
            Everything needed to{' '}
            <span className="border-b-2 border-[#94B4C1] pb-0.5 text-[#547792]">
              run a tournament.
            </span>
          </ScrollReveal>
          <ScrollReveal
            as="p"
            delay={140}
            className="max-w-xl text-[clamp(0.95rem,1.15vw,1.0625rem)] leading-[1.6] text-[#547792]"
          >
            Designed for clarity from initial registration to the final whistle.
          </ScrollReveal>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {PILLARS.map((item, idx) => (
            <ScrollReveal
              key={item.title}
              as="article"
              delay={90 + idx * 80}
              className="rounded-2xl border border-slate-200/80 bg-white p-6 transition-colors hover:border-[#94B4C1] sm:p-7"
            >
              <span className="font-display text-xs font-semibold tracking-[0.2em] text-[#94B4C1]">
                {item.index}
              </span>
              <h3 className="mt-3 font-display text-[clamp(1.0625rem,1.35vw,1.25rem)] font-semibold leading-snug tracking-[-0.015em] text-[#213448]">
                {item.title}
              </h3>
              <p className="mt-2.5 text-sm leading-[1.65] text-[#547792]">
                {item.description}
              </p>
            </ScrollReveal>
          ))}
        </div>
      </section>

      {/* Simple Call to Action Band */}
      <section
        id="mvp-tournaments"
        className="border-t border-slate-200/80 bg-[#213448] py-16 text-white sm:py-20"
      >
        <div className="mx-auto flex max-w-6xl flex-col justify-between gap-8 px-4 sm:px-6 lg:flex-row lg:items-center 2xl:max-w-7xl">
          <div className="max-w-xl space-y-2.5">
            <ScrollReveal
              as="h2"
              className="font-display text-[clamp(1.65rem,2.9vw,2.35rem)] font-bold leading-[1.12] tracking-[-0.025em] text-white"
            >
              Ready for your next{' '}
              <span className="text-[#EAE0CF]">campus competition?</span>
            </ScrollReveal>
            <ScrollReveal
              as="p"
              delay={90}
              className="text-[clamp(0.95rem,1.15vw,1.0625rem)] leading-[1.6] text-[#94B4C1]"
            >
              42 students sign in with Intra. Campus BDS teams can request coordinator access.
            </ScrollReveal>
          </div>

          <ScrollReveal delay={160} className="flex shrink-0 flex-wrap items-center gap-3">
            {authChecking ? (
              <div
                aria-hidden="true"
                className="h-11 w-40 animate-pulse rounded-xl bg-white/15"
              />
            ) : user ? (
              <>
                <Link
                  to="/dashboard"
                  className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#EAE0CF] px-5 py-2.5 font-display text-sm font-semibold tracking-[-0.01em] text-[#213448] transition-colors hover:bg-white"
                >
                  Go to Dashboard
                </Link>
                <Link
                  to="/tournaments"
                  className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-white/25 px-5 py-2.5 font-display text-sm font-semibold tracking-[-0.01em] text-white transition-colors hover:border-[#94B4C1] hover:bg-white/10"
                >
                  Browse Tournaments
                </Link>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#EAE0CF] px-5 py-2.5 font-display text-sm font-semibold tracking-[-0.01em] text-[#213448] transition-colors hover:bg-white"
                >
                  Sign in
                </Link>
                <Link
                  to="/signup"
                  className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-white/25 px-5 py-2.5 font-display text-sm font-semibold tracking-[-0.01em] text-white transition-colors hover:border-[#94B4C1] hover:bg-white/10"
                >
                  Request BDS Access
                </Link>
              </>
            )}
          </ScrollReveal>
        </div>
      </section>

      {/* Minimal Footer */}
      <footer className="border-t border-slate-200/80 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col justify-between gap-4 px-4 py-8 sm:flex-row sm:items-center sm:px-6 2xl:max-w-7xl">
          <div className="flex items-center gap-2 text-sm">
            <span className="font-display font-bold tracking-[-0.02em] text-[#213448]">
              Athleets
            </span>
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
