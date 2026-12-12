import { Link, Outlet, useOutletContext } from 'react-router-dom';
import { getRoleLabel } from '../utils/permissions';
import { NotificationBell } from './NotificationBell';
import { PlayerAvatar } from './tournament/TournamentVisuals';

/**
 * Independent full-screen layout for the Tournament environment.
 * Completely detached from DashboardLayout (no dashboard sidebar, no left sidebar padding,
 * no max-w-6xl dashboard container) so competitions occupy 100% of the viewport width and height.
 */
export function TournamentLayout() {
  const { user, setUser } = useOutletContext();
  const fullName = `${user?.firstName || ''} ${user?.lastName || ''}`.trim() || user?.email || '';

  return (
    <div
      data-testid="tournament-layout-root"
      className="athleets-tournament-enter flex min-h-dvh w-full max-w-full flex-col overflow-x-clip bg-[#F4F7FA] text-[#213448]"
    >
      {/* Full-Width Tournament Environment Top Bar */}
      <header
        data-testid="tournament-topbar"
        className="sticky top-0 z-30 flex h-14 w-full shrink-0 items-center justify-between gap-2 border-b border-white/10 bg-[#132234]/95 px-3.5 text-white backdrop-blur-md sm:px-6 lg:px-10"
      >
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <Link
            to="/dashboard/tournaments"
            data-testid="back-to-dashboard-link"
            className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg border border-[#EAE0CF]/30 bg-white/10 px-2.5 py-1.5 text-xs font-bold text-[#EAE0CF] transition hover:border-[#EAE0CF]/60 hover:bg-white/20 sm:px-3.5"
          >
            <svg
              className="h-3.5 w-3.5 shrink-0"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
            </svg>
            <span className="whitespace-nowrap">Back to Dashboard</span>
          </Link>

          <div aria-hidden="true" className="hidden h-5 w-px bg-white/15 sm:block" />

          <Link to="/dashboard" className="hidden min-w-0 items-center gap-2 sm:flex">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#EAE0CF] text-xs font-extrabold text-[#213448]">
              A
            </span>
            <div className="min-w-0 leading-tight">
              <p className="truncate text-xs font-extrabold tracking-tight text-white">ATHLEETS</p>
              <p className="truncate text-[10px] font-medium text-[#94B4C1]">Competition Arena</p>
            </div>
          </Link>
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <NotificationBell user={user} />

          <div className="flex items-center gap-2 rounded-full border border-white/15 bg-white/5 py-1 pl-1 pr-2.5 sm:pr-3">
            <PlayerAvatar player={user} size="xs" />
            <div className="hidden min-w-0 leading-tight md:block">
              <p className="max-w-[140px] truncate text-[11px] font-bold text-white">{fullName}</p>
              <p className="truncate text-[10px] text-[#94B4C1]">
                {getRoleLabel(user?.role)}
                {user?.campus ? ` · ${user.campus}` : ''}
              </p>
            </div>
            <span className="rounded bg-[#EAE0CF] px-1.5 py-0.5 text-[9px] font-extrabold uppercase text-[#213448] md:hidden">
              {getRoleLabel(user?.role)}
            </span>
          </div>
        </div>
      </header>

      {/* Full-Width Tournament Viewport Canvas */}
      <main data-testid="tournament-main-canvas" className="flex w-full min-w-0 flex-1 flex-col">
        <Outlet context={{ user, setUser }} />
      </main>
    </div>
  );
}
