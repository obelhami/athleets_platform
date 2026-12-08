import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Navbar } from '../components/Navbar';
import { getCurrentUser } from '../services/auth';

const VISION_PILLARS = [
  {
    label: '01 · Event Operations',
    title: 'Event Creation',
    description:
      'Give 1337 Bureau des Sports teams one consistent workspace to launch sports competitions, campus activities, and community initiatives.',
    status: 'Platform Vision',
  },
  {
    label: '02 · Competition Engine',
    title: 'Competition Management',
    description:
      'Replace ad-hoc spreadsheets with structured tournament formats, group tables, knockout brackets, and verified match workflows.',
    status: 'Live in MVP',
  },
  {
    label: '03 · 1337 Community',
    title: 'Community Engagement',
    description:
      'Unite players, team captains, and BDS organizers across campuses through 42 Intra authentication and transparent participation.',
    status: 'Live in MVP',
  },
];

const MVP_CAPABILITIES = [
  {
    title: 'Tournament Organization',
    description:
      'Configure Liga, Group + Bracket, or Liga + Bracket formats with custom team limits, legs, and qualifiers.',
  },
  {
    title: 'Team & Roster Management',
    description:
      'Create teams, assign team captains, manage player rosters, and coordinate transfer market windows.',
  },
  {
    title: 'Competition Tracking',
    description:
      'Schedule fixtures across tournament stages and track goals, assists, cards, and standings to the final.',
  },
];

const BDS_BENEFITS = [
  {
    title: 'Centralized Event Organization',
    description:
      'Every campus tournament request, approval, and setup step lives inside one structured platform.',
  },
  {
    title: 'Structured Competition Rules',
    description:
      'Consistent roster bounds, captain permissions, and stage transitions enforced across each competition.',
  },
  {
    title: 'Seamless Participant Coordination',
    description:
      'Students authenticate directly via 42 Intra and manage team invitations without manual onboarding.',
  },
  {
    title: 'Built to Grow Beyond Football',
    description:
      'Architected for BDS at 1337 so future basketball leagues, sports days, and student events fit naturally.',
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
    <div id="top" className="min-h-screen overflow-x-clip bg-[#F8FAFC] text-[#213448]">
      <Navbar user={user} onLogout={setUser} />

      {/* Hero Section with subtle football pitch markings and animated tactical trajectories */}
      <section className="relative overflow-hidden border-b border-slate-200 bg-white">
        {/* Decorative football field & movement trajectory SVG layer */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 select-none overflow-hidden opacity-40 lg:opacity-100"
        >
          <svg
            viewBox="0 0 1200 640"
            preserveAspectRatio="xMidYMid slice"
            className="h-full w-full"
            fill="none"
          >
            {/* Subtle stadium perimeter & pitch markings */}
            <rect
              x="48"
              y="32"
              width="1104"
              height="576"
              rx="18"
              stroke="#94B4C1"
              strokeOpacity="0.22"
              strokeWidth="1.5"
            />
            <line
              x1="600"
              y1="32"
              x2="600"
              y2="608"
              stroke="#94B4C1"
              strokeOpacity="0.22"
              strokeWidth="1.5"
            />
            <circle
              cx="600"
              cy="320"
              r="92"
              stroke="#94B4C1"
              strokeOpacity="0.22"
              strokeWidth="1.5"
            />
            <circle cx="600" cy="320" r="4" fill="#94B4C1" fillOpacity="0.35" />

            {/* Right penalty area & arc behind preview */}
            <rect
              x="980"
              y="185"
              width="172"
              height="270"
              stroke="#94B4C1"
              strokeOpacity="0.2"
              strokeWidth="1.5"
            />
            <path
              d="M980 250 A76 76 0 0 0 980 390"
              stroke="#94B4C1"
              strokeOpacity="0.2"
              strokeWidth="1.5"
            />
            {/* Corner arcs */}
            <path d="M48 64 A32 32 0 0 0 80 32" stroke="#94B4C1" strokeOpacity="0.22" strokeWidth="1.5" />
            <path d="M1120 32 A32 32 0 0 0 1152 64" stroke="#94B4C1" strokeOpacity="0.22" strokeWidth="1.5" />

            {/* Animated curved movement trajectories */}
            <path
              d="M120 500 Q 340 340, 560 400 T 940 210"
              stroke="#547792"
              strokeOpacity="0.28"
              strokeWidth="2"
              strokeLinecap="round"
              className="athleets-pass-path"
            />
            <path
              d="M200 130 Q 450 220, 680 150 T 1060 280"
              stroke="#94B4C1"
              strokeOpacity="0.35"
              strokeWidth="1.75"
              strokeLinecap="round"
              className="athleets-pass-path"
            />

            {/* Floating tactical pitch markers */}
            <g className="athleets-float">
              <circle cx="560" cy="400" r="7" fill="#EAE0CF" stroke="#547792" strokeOpacity="0.45" strokeWidth="1.5" />
              <circle cx="940" cy="210" r="5" fill="#94B4C1" fillOpacity="0.55" />
              {/* Minimal geometric football icon */}
              <g transform="translate(495 110)">
                <circle cx="18" cy="18" r="16" fill="#EAE0CF" fillOpacity="0.7" stroke="#547792" strokeOpacity="0.35" strokeWidth="1.5" />
                <polygon
                  points="18,9 25,14 22,22 14,22 11,14"
                  fill="none"
                  stroke="#213448"
                  strokeOpacity="0.35"
                  strokeWidth="1.25"
                />
              </g>
            </g>

            <g className="athleets-float-reverse">
              <rect
                x="116"
                y="492"
                width="12"
                height="12"
                rx="3"
                transform="rotate(45 122 498)"
                fill="#EAE0CF"
                stroke="#547792"
                strokeOpacity="0.4"
                strokeWidth="1.25"
              />
              <circle cx="680" cy="150" r="5" fill="#547792" fillOpacity="0.3" className="athleets-pulse-soft" />
            </g>
          </svg>
        </div>

        <div className="relative z-10 mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-12 lg:gap-12 lg:py-24 2xl:max-w-7xl">
          <div className="min-w-0 space-y-5 sm:space-y-6 lg:col-span-6">
            <div className="inline-flex max-w-full items-center gap-2 rounded-full border border-[#94B4C1]/60 bg-[#EAE0CF]/75 px-3 py-1 text-[11px] font-semibold text-[#213448] sm:text-xs">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#213448] athleets-pulse-soft" />
              <span>1337 Bureau des Sports · MVP: Football Tournaments</span>
            </div>

            <h1 className="text-[1.85rem] font-extrabold leading-[1.12] tracking-tight text-[#213448] sm:text-4xl lg:text-5xl">
              One Platform. Every Campus Event.
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-[#547792] sm:text-lg">
              Empowering 1337&apos;s Bureau des Sports to create, organize, and
              manage campus events through one unified platform. From
              competitive tournaments to community experiences, bring every
              event to life.
            </p>

            <div className="flex flex-col gap-3 pt-1 sm:flex-row">
              <a
                href="#mvp-tournaments"
                className="inline-flex items-center justify-center rounded-lg bg-[#213448] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#2c445e]"
              >
                Explore Tournaments
              </a>
              <a
                href="#vision"
                className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white/95 px-5 py-3 text-sm font-semibold text-[#213448] transition-colors hover:border-[#94B4C1] hover:bg-slate-50"
              >
                Discover Athleets
              </a>
            </div>
          </div>

          {/* SaaS Platform Preview Panel */}
          <div className="min-w-0 lg:col-span-6">
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-[#213448] p-1.5 shadow-sm">
              <div className="flex items-center justify-between gap-2 px-3 py-2 text-[11px] text-[#94B4C1]">
                <span className="min-w-0 truncate font-medium tracking-wide">
                  athleets.1337.ma / bds-workspace
                </span>
                <span className="shrink-0 rounded bg-[#547792]/40 px-2 py-0.5 font-semibold text-[#EAE0CF]">
                  1337 Campus Hub
                </span>
              </div>

              <div className="rounded-lg bg-[#F8FAFC] p-4 text-[#213448] sm:p-5">
                <div className="relative mb-4 aspect-[3/2] overflow-hidden rounded-lg border border-slate-200 bg-[#213448]">
                  <img
                    src="/assets/hero-stadium.webp"
                    alt="Illuminated football stadium at night with teams competing on the pitch"
                    width="1200"
                    height="800"
                    decoding="async"
                    className="h-full w-full object-cover"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#213448]/85 via-[#213448]/20 to-transparent" />
                  <div className="absolute right-3 bottom-3 left-3 flex items-center justify-between gap-2 text-xs text-white">
                    <span className="min-w-0 truncate font-semibold tracking-tight text-[#EAE0CF]">
                      Night Match Atmosphere · 1337 Competitions
                    </span>
                    <span className="hidden shrink-0 rounded bg-[#213448]/85 px-2 py-0.5 text-[10px] font-semibold text-[#94B4C1] min-[380px]:inline-block">
                      Football MVP
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3.5">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#547792]">
                      Event Directory
                    </p>
                    <p className="text-sm font-bold text-[#213448]">
                      Bureau des Sports Modules
                    </p>
                  </div>
                  <Link
                    to={user ? '/dashboard' : '/login'}
                    className="shrink-0 rounded-md bg-[#213448] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#2c445e]"
                  >
                    {user ? 'Open Workspace' : 'Sign in'}
                  </Link>
                </div>

                {/* Live MVP module */}
                <div className="mt-4 rounded-lg border border-[#94B4C1] bg-white p-3.5 sm:p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 min-[360px]:flex-nowrap">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#213448]">
                        Football Tournaments
                      </p>
                      <p className="mt-0.5 text-xs text-[#547792]">
                        Formats, team rosters, captain invites &amp; match fixtures
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-[#EAE0CF] px-2.5 py-1 text-[11px] font-semibold text-[#213448]">
                      Active MVP
                    </span>
                  </div>
                </div>

                {/* Future Roadmap modules */}
                <div className="mt-3 grid grid-cols-1 gap-2.5 min-[400px]:grid-cols-2">
                  {[
                    { name: 'Basketball Leagues', note: 'Planned' },
                    { name: 'Sports Competitions', note: 'Planned' },
                    { name: 'Campus Activities', note: 'Planned' },
                    { name: 'Community Events', note: 'Planned' },
                  ].map((item) => (
                    <div
                      key={item.name}
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2.5"
                    >
                      <span className="min-w-0 truncate text-xs font-medium text-[#213448]">
                        {item.name}
                      </span>
                      <span className="shrink-0 text-[10px] font-semibold text-[#547792]">
                        {item.note}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Platform Vision Section with subtle multi-sport court arcs & animated divider */}
      <section id="vision" className="relative mx-auto max-w-6xl overflow-hidden px-4 py-12 sm:px-6 sm:py-16 lg:py-24 2xl:max-w-7xl">
        {/* Subtle basketball court arc & stadium ring hint in background */}
        <svg
          aria-hidden="true"
          viewBox="0 0 360 280"
          className="pointer-events-none absolute top-4 right-0 hidden h-64 w-80 text-[#94B4C1]/25 lg:block"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        >
          <path d="M350 20 A140 140 0 0 0 110 160" />
          <rect x="230" y="95" width="120" height="130" rx="4" />
          <circle cx="230" cy="160" r="36" strokeDasharray="5 5" />
          <circle cx="110" cy="160" r="4" fill="currentColor" className="athleets-pulse-soft" />
        </svg>

        <div className="relative z-10 grid items-center gap-8 lg:grid-cols-12">
          <div className="min-w-0 max-w-2xl space-y-3 lg:col-span-6">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#547792]">
              Platform Vision
            </p>
            <h2 className="text-2xl font-bold tracking-tight text-[#213448] sm:text-3xl lg:text-4xl">
              Built for the people who bring campus communities together.
            </h2>
            <p className="text-sm leading-relaxed text-[#547792] sm:text-base">
              Athleets is built around the long-term workflow of 1337&apos;s
              Bureau des Sports—starting with football competitions today and
              providing the foundation for every campus event ahead.
            </p>

            {/* Subtle animated competition track separator */}
            <div aria-hidden="true" className="pointer-events-none pt-2">
              <div className="relative h-1 w-24 overflow-hidden rounded-full bg-[#94B4C1]/35">
                <span className="athleets-track-slide absolute top-0 left-0 h-full w-9 rounded-full bg-[#547792]" />
              </div>
            </div>
          </div>

          <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-6">
            <div className="relative aspect-[4/3] overflow-hidden rounded-xl border border-slate-200 bg-[#213448]">
              <img
                src="/assets/vision-teamwork.webp"
                alt="Student athletes in blue and black jerseys sharing a team huddle"
                width="800"
                height="680"
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover object-top"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#213448]/80 via-[#213448]/15 to-transparent" />
              <span className="absolute right-3 bottom-2.5 left-3 text-xs font-semibold text-[#EAE0CF]">
                Teamwork &amp; Community
              </span>
            </div>

            <div className="relative aspect-[4/3] overflow-hidden rounded-xl border border-slate-200 bg-[#213448]">
              <img
                src="/assets/vision-campus-court.webp"
                alt="Warm-lit outdoor campus basketball court at dusk representing future sports events"
                width="800"
                height="600"
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#213448]/80 via-[#213448]/15 to-transparent" />
              <span className="absolute right-3 bottom-2.5 left-3 text-xs font-semibold text-[#EAE0CF]">
                Future Campus Sports
              </span>
            </div>
          </div>
        </div>

        <div className="relative z-10 mt-8 grid gap-5 sm:mt-10 md:grid-cols-3">
          {VISION_PILLARS.map((pillar) => (
            <div
              key={pillar.title}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-[#94B4C1] lg:p-6"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#547792]">
                    {pillar.label}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      pillar.status === 'Live in MVP'
                        ? 'bg-[#EAE0CF] text-[#213448]'
                        : 'bg-slate-100 text-[#547792]'
                    }`}
                  >
                    {pillar.status}
                  </span>
                </div>
                <h3 className="mt-4 text-lg font-bold tracking-tight text-[#213448]">
                  {pillar.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#547792]">
                  {pillar.description}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Current MVP Section with bracket & pitch-line tactical backdrop */}
      <section
        id="mvp-tournaments"
        className="relative overflow-hidden border-y border-slate-200 bg-[#213448] py-12 text-white sm:py-16 lg:py-24"
      >
        {/* Decorative bracket & tactical football field markings */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 select-none overflow-hidden"
        >
          <svg
            viewBox="0 0 1200 540"
            preserveAspectRatio="xMidYMid slice"
            className="h-full w-full"
            fill="none"
          >
            {/* Subtle tournament bracket geometry on the right */}
            <path
              d="M900 90 H980 V180 H900 M980 135 H1060 V290 H980 M900 245 H980 V335 H900 M1060 212 H1140"
              stroke="#94B4C1"
              strokeOpacity="0.14"
              strokeWidth="1.75"
            />
            <circle cx="1140" cy="212" r="5" fill="#EAE0CF" fillOpacity="0.25" className="athleets-pulse-soft" />

            {/* Subtle football tactical arc & scoreboard markers */}
            <circle
              cx="140"
              cy="440"
              r="110"
              stroke="#547792"
              strokeOpacity="0.18"
              strokeWidth="1.5"
            />
            <path
              d="M70 460 Q 250 320, 460 390"
              stroke="#94B4C1"
              strokeOpacity="0.22"
              strokeWidth="1.75"
              className="athleets-pass-path"
            />
            <circle cx="460" cy="390" r="4" fill="#EAE0CF" fillOpacity="0.35" className="athleets-float" />
          </svg>
        </div>

        <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 2xl:max-w-7xl">
          <div className="grid items-start gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="min-w-0 space-y-5 lg:col-span-5">
              <span className="inline-block rounded-full border border-[#94B4C1]/40 bg-[#547792]/30 px-3 py-1 text-xs font-semibold text-[#EAE0CF]">
                Current MVP
              </span>

              <h2 className="text-2xl font-bold leading-tight tracking-tight text-white sm:text-3xl lg:text-4xl">
                Football Tournaments — Your Competition Starts Here.
              </h2>

              <p className="text-sm leading-relaxed text-[#94B4C1] sm:text-base">
                Our first experience brings structured football competitions to
                the 1337 community, with everything needed to organize teams,
                coordinate rosters, and follow every match to the final.
              </p>

              <div className="flex flex-col gap-3 pt-2 sm:flex-row">
                <Link
                  to={user ? '/dashboard' : '/login'}
                  className="inline-flex items-center justify-center rounded-lg bg-[#EAE0CF] px-5 py-2.5 text-sm font-semibold text-[#213448] transition-colors hover:bg-[#dfd2bc]"
                >
                  {user ? 'Go to Dashboard' : 'Sign in to Participate'}
                </Link>
                <Link
                  to="/signup"
                  className="inline-flex items-center justify-center rounded-lg border border-[#94B4C1]/50 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-white/10"
                >
                  Apply as Campus BDS
                </Link>
              </div>
            </div>

            <div className="min-w-0 space-y-4 lg:col-span-7">
              <div className="relative aspect-[16/9] overflow-hidden rounded-xl border border-[#547792]/60 bg-[#1a2a3b]">
                <img
                  src="/assets/mvp-football.webp"
                  alt="Football cleat controlling a match ball on grass pitch"
                  width="960"
                  height="720"
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#213448]/85 via-[#213448]/20 to-transparent" />
                <div className="absolute right-3 bottom-3 left-3 flex items-center justify-between gap-2 text-xs sm:right-4 sm:left-4">
                  <span className="min-w-0 truncate font-semibold text-[#EAE0CF]">
                    Football Competition Engine · 1337 Campus MVP
                  </span>
                  <span className="hidden shrink-0 rounded bg-[#213448]/90 px-2 py-0.5 text-[10px] font-semibold text-[#94B4C1] min-[380px]:inline-block">
                    Liga &amp; Brackets
                  </span>
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-3">
                {MVP_CAPABILITIES.map((cap) => (
                  <div
                    key={cap.title}
                    className="rounded-xl border border-[#547792]/60 bg-white/5 p-5 transition-colors hover:border-[#94B4C1]/80"
                  >
                    <h3 className="text-sm font-bold text-[#EAE0CF]">
                      {cap.title}
                    </h3>
                    <p className="mt-2 text-xs leading-relaxed text-[#94B4C1]">
                      {cap.description}
                    </p>
                  </div>
                ))}
              </div>

              {/* Clean architectural MVP workflow bar */}
              <div className="rounded-xl border border-[#547792]/60 bg-[#1a2a3b] p-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#94B4C1]">
                  How Campus Competitions Run
                </p>
                <div className="mt-4 grid gap-4 text-xs sm:grid-cols-3">
                  <div>
                    <p className="font-semibold text-[#EAE0CF]">1. BDS Setup</p>
                    <p className="mt-1 text-[#94B4C1]">
                      BDS coordinators configure format, teams, and roster rules.
                    </p>
                  </div>
                  <div>
                    <p className="font-semibold text-[#EAE0CF]">2. 42 Rosters</p>
                    <p className="mt-1 text-[#94B4C1]">
                      Captains invite verified 42 Intra students within their campus.
                    </p>
                  </div>
                  <div>
                    <p className="font-semibold text-[#EAE0CF]">3. Match Tracking</p>
                    <p className="mt-1 text-[#94B4C1]">
                      Groups, knockout legs, and match scores stay organized end-to-end.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Why Athleets Section with subtle bracket connector separator */}
      <section className="relative mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16 lg:py-24 2xl:max-w-7xl">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#547792]">
              Why Athleets
            </p>
            <h2 className="text-2xl font-bold tracking-tight text-[#213448] sm:text-3xl">
              Designed for how 1337 BDS operates.
            </h2>
          </div>

          {/* Subtle scoreboard tick & bracket motif */}
          <div
            aria-hidden="true"
            className="pointer-events-none hidden items-center gap-2 text-[#94B4C1] sm:flex"
          >
            <span className="h-px w-10 bg-[#94B4C1]/60" />
            <span className="h-2 w-2 rounded-sm border border-[#547792] bg-[#EAE0CF]" />
            <span className="h-px w-6 bg-[#94B4C1]/60" />
          </div>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2">
          {BDS_BENEFITS.map((item) => (
            <div
              key={item.title}
              className="rounded-xl border border-slate-200 bg-white p-6 transition-colors hover:border-[#94B4C1]"
            >
              <h3 className="text-base font-bold tracking-tight text-[#213448]">
                {item.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#547792]">
                {item.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col justify-between gap-8 px-4 py-8 sm:px-6 sm:py-10 md:flex-row md:items-center 2xl:max-w-7xl">
          <div className="max-w-sm space-y-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[#213448] text-xs font-bold text-[#EAE0CF]">
                A
              </div>
              <span className="text-sm font-bold tracking-tight text-[#213448]">
                ATHLEETS
              </span>
            </div>
            <p className="text-xs leading-relaxed text-[#547792]">
              Campus event and sports management platform built for the 1337
              Bureau des Sports community.
            </p>
          </div>

          <div className="flex flex-wrap gap-x-5 gap-y-3 text-sm font-medium text-[#547792] sm:gap-x-6">
            <a href="#top" className="hover:text-[#213448]">
              Home
            </a>
            <a href="#vision" className="hover:text-[#213448]">
              Vision
            </a>
            <a href="#mvp-tournaments" className="hover:text-[#213448]">
              Tournaments
            </a>
            <Link to="/login" className="hover:text-[#213448]">
              Sign in
            </Link>
            <Link to="/signup" className="hover:text-[#213448]">
              BDS Request
            </Link>
          </div>
        </div>

        <div className="border-t border-slate-100 px-6 py-4 text-center text-xs text-[#547792]">
          Athleets · 1337 Bureau des Sports Community
        </div>
      </footer>
    </div>
  );
}
