import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Navbar } from '../components/Navbar';
import { getCurrentUser } from '../services/auth';

const VISION_PILLARS = [
  {
    label: '01 · Operations',
    title: 'Event Creation',
    description:
      'Give 1337 Bureau des Sports teams one consistent workspace to launch competitions and campus activities.',
    status: 'Platform Vision',
  },
  {
    label: '02 · Competition Engine',
    title: 'Tournament Management',
    description:
      'Structured league tables, group stages, knockout brackets, and live match events with zero spreadsheets.',
    status: 'Live in MVP',
  },
  {
    label: '03 · 1337 Community',
    title: 'Player & Captain Experience',
    description:
      'Students authenticate with 42 Intra, join teams via invitations, and follow standings from kick-off to final.',
    status: 'Live in MVP',
  },
];

const MVP_WORKFLOWS = [
  {
    step: '01',
    title: 'Configure Format & Teams',
    description:
      'Launch Liga, Group Stage, or Knockout competitions with automatic league tables and clear team limits.',
  },
  {
    step: '02',
    title: 'Assign Captains & Rosters',
    description:
      'Assign captains, manage transfer market windows, and send direct 42 Intra player invitations.',
  },
  {
    step: '03',
    title: 'Run Match Center Live',
    description:
      'Schedule fixtures, record goals, assists, and cards live, and generate knockout stages automatically.',
  },
];

export function Home() {
  const [user, setUser] = useState(null);

  useEffect(() => {
    getCurrentUser()
      .then((data) => {
        if (data?.user) setUser(data.user);
      })
      .catch(() => {
        // Guest visitor
      });
  }, []);

  return (
    <div id="top" className="min-h-screen overflow-x-clip bg-[#F7F9FB] text-[#213448]">
      <Navbar user={user} onLogout={setUser} />

      {/* Hero Section */}
      <section className="border-b border-slate-200/80 bg-white">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-12 lg:gap-14 lg:py-20 2xl:max-w-7xl">
          <div className="min-w-0 space-y-5 lg:col-span-6">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#94B4C1]/45 bg-[#EAE0CF]/55 px-3 py-1 text-xs font-semibold text-[#213448]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#213448]" />
              1337 Bureau des Sports · Football Competitions
            </span>

            <h1 className="text-3xl font-bold leading-[1.12] tracking-tight text-[#213448] sm:text-4xl lg:text-[2.75rem]">
              One calm platform for every campus competition.
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-[#547792]">
              Built for 1337 Bureau des Sports coordinators, team captains, and
              students. Organize leagues, manage squads, and run every matchday
              from one place.
            </p>

            <div className="flex flex-col gap-3 pt-1 sm:flex-row">
              <Link
                to={user ? '/dashboard' : '/login'}
                className="inline-flex items-center justify-center rounded-xl bg-[#213448] px-5 py-2.5 text-sm font-semibold text-white shadow-2xs transition-colors hover:bg-[#2c445e]"
              >
                {user ? 'Open Workspace' : 'Sign in'}
              </Link>
              <a
                href="#mvp-tournaments"
                className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-[#213448] transition-colors hover:border-[#94B4C1] hover:bg-slate-50"
              >
                See how it works
              </a>
            </div>
          </div>

          {/* Clean Visual Showcase */}
          <div className="min-w-0 lg:col-span-6">
            <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-2 shadow-sm">
              <div className="relative aspect-[16/10] overflow-hidden rounded-xl bg-[#213448]">
                <img
                  src="/assets/hero-stadium.webp"
                  alt="Illuminated football stadium at night"
                  width="1200"
                  height="800"
                  decoding="async"
                  className="h-full w-full object-cover"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#213448]/75 via-[#213448]/15 to-transparent" />
                <div className="absolute inset-x-4 bottom-3.5 flex items-center justify-between gap-2 text-xs text-white">
                  <span className="truncate font-semibold text-[#EAE0CF]">
                    1337 Football Competitions
                  </span>
                  <span className="shrink-0 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-medium text-white backdrop-blur-xs">
                    Live Operations
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-3 divide-x divide-slate-100 px-2 pt-3 pb-1 text-center">
                <div className="px-2">
                  <p className="text-xs font-semibold text-[#213448]">Formats</p>
                  <p className="mt-0.5 text-[11px] text-[#547792]">Liga &amp; Groups</p>
                </div>
                <div className="px-2">
                  <p className="text-xs font-semibold text-[#213448]">Auth</p>
                  <p className="mt-0.5 text-[11px] text-[#547792]">42 Intra OAuth</p>
                </div>
                <div className="px-2">
                  <p className="text-xs font-semibold text-[#213448]">Live Center</p>
                  <p className="mt-0.5 text-[11px] text-[#547792]">Goals &amp; Cards</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Vision Section */}
      <section id="vision" className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-16 lg:py-20 2xl:max-w-7xl">
        <div className="max-w-2xl space-y-2">
          <p className="text-xs font-semibold text-[#547792]">Platform Architecture</p>
          <h2 className="text-2xl font-bold tracking-tight text-[#213448] sm:text-3xl">
            Designed around how campus sports operate.
          </h2>
        </div>

        <div className="mt-8 grid gap-5 md:grid-cols-3">
          {VISION_PILLARS.map((pillar) => (
            <div
              key={pillar.title}
              className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-6 transition-colors hover:border-[#94B4C1]"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#547792]">{pillar.label}</span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      pillar.status === 'Live in MVP'
                        ? 'bg-[#EAE0CF]/80 text-[#213448]'
                        : 'bg-slate-100 text-[#547792]'
                    }`}
                  >
                    {pillar.status}
                  </span>
                </div>
                <h3 className="mt-4 text-base font-bold tracking-tight text-[#213448]">
                  {pillar.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#547792]">
                  {pillar.description}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* Clean visual duo */}
        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          <div className="relative aspect-[16/9] overflow-hidden rounded-2xl border border-slate-200/80 bg-[#213448]">
            <img
              src="/assets/vision-community.webp"
              alt="1337 students gathered together celebrating campus sports culture"
              width="800"
              height="600"
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover object-top"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#213448]/75 via-[#213448]/10 to-transparent" />
            <span className="absolute bottom-3.5 left-4 text-xs font-semibold text-[#EAE0CF]">
              Campus Community &amp; Teamwork
            </span>
          </div>

          <div className="relative aspect-[16/9] overflow-hidden rounded-2xl border border-slate-200/80 bg-[#213448]">
            <img
              src="/assets/vision-campus-court.webp"
              alt="Outdoor campus court at dusk"
              width="800"
              height="600"
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#213448]/75 via-[#213448]/10 to-transparent" />
            <span className="absolute bottom-3.5 left-4 text-xs font-semibold text-[#EAE0CF]">
              Multi-Sport Roadmap
            </span>
          </div>
        </div>
      </section>

      {/* Competition Workflow Band */}
      <section id="mvp-tournaments" className="bg-[#213448] py-14 text-white sm:py-16 lg:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 2xl:max-w-7xl">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="max-w-xl space-y-2">
              <p className="text-xs font-semibold text-[#94B4C1]">End-to-End Flow</p>
              <h2 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
                Built for clarity from kickoff to final.
              </h2>
            </div>
            <Link
              to="/signup"
              className="inline-flex w-fit items-center justify-center rounded-xl bg-[#EAE0CF] px-4 py-2.5 text-sm font-semibold text-[#213448] transition-colors hover:bg-white"
            >
              Request BDS Access
            </Link>
          </div>

          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {MVP_WORKFLOWS.map((item) => (
              <div
                key={item.step}
                className="rounded-2xl border border-white/10 bg-white/[0.04] p-6"
              >
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#547792]/35 text-xs font-bold text-[#EAE0CF]">
                  {item.step}
                </span>
                <h3 className="mt-4 text-base font-semibold text-white">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#94B4C1]">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Minimal Footer */}
      <footer className="border-t border-slate-200/80 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col justify-between gap-6 px-4 py-8 sm:px-6 md:flex-row md:items-center 2xl:max-w-7xl">
          <div className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#213448] text-xs font-extrabold text-[#EAE0CF]">
              A
            </div>
            <span className="text-sm font-bold tracking-tight text-[#213448]">Athleets</span>
            <span className="text-xs text-[#547792]">· 1337 Bureau des Sports</span>
          </div>

          <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm font-medium text-[#547792]">
            <a href="#top" className="hover:text-[#213448]">Home</a>
            <a href="#vision" className="hover:text-[#213448]">Vision</a>
            <a href="#mvp-tournaments" className="hover:text-[#213448]">Tournaments</a>
            <Link to="/login" className="hover:text-[#213448]">Sign in</Link>
            <Link to="/signup" className="hover:text-[#213448]">BDS Request</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
