import { formatCompetitionDate, getStatusBadgeStyle } from '../../utils/tournamentTheme';

const LIFECYCLE_STAGES = [
  {
    id: 'REGISTRATION',
    label: 'Registration Open',
    shortLabel: 'Registration',
    description: 'Teams, rosters, and captains are registering.',
  },
  {
    id: 'READY_TO_START',
    label: 'Ready to Start',
    shortLabel: 'Ready',
    description: 'Registration closed. Ready for kickoff.',
  },
  {
    id: 'ONGOING',
    label: 'In Progress',
    shortLabel: 'In Progress',
    description: 'Competition matches and standings are live.',
  },
  {
    id: 'COMPLETED',
    label: 'Completed',
    shortLabel: 'Completed',
    description: 'Competition concluded with final results.',
  },
];

const STAGE_ORDER = {
  REGISTRATION: 0,
  READY_TO_START: 1,
  ONGOING: 2,
  COMPLETED: 3,
};

export function LifecycleActionIcon({ kind, className = 'h-4 w-4' }) {
  if (kind === 'lock') {
    return (
      <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
        <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M7 11V7a5 5 0 0110 0v4" />
      </svg>
    );
  }
  if (kind === 'play') {
    return (
      <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
        <polygon points="5 3 19 12 5 21 5 3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
      <path strokeLinecap="round" strokeLinejoin="round" d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z" />
      <line x1="4" y1="22" x2="4" y2="15" />
    </svg>
  );
}

export function getNextLifecycleAction(status) {
  switch (status) {
    case 'REGISTRATION':
      return {
        nextStatus: 'READY_TO_START',
        label: 'Close Registration',
        confirmTitle: 'Close Tournament Registration?',
        confirmMessage:
          'Closing registration locks new team registrations and pending registration invites, moving the tournament to Ready to Start. You can start the competition when ready.',
        confirmLabel: 'Close Registration',
        tone: 'warning',
        iconKind: 'lock',
        buttonClasses:
          'bg-amber-500 hover:bg-amber-400 text-[#182736] border border-amber-300/50',
      };
    case 'READY_TO_START':
      return {
        nextStatus: 'ONGOING',
        label: 'Start Tournament',
        confirmTitle: 'Start Tournament Now?',
        confirmMessage:
          'Starting the tournament sets its official status to In Progress so matchdays, standings, and competition statistics become active.',
        confirmLabel: 'Start Tournament',
        tone: 'primary',
        iconKind: 'play',
        buttonClasses:
          'bg-emerald-600 hover:bg-emerald-500 text-white border border-emerald-400/40',
      };
    case 'ONGOING':
      return {
        nextStatus: 'COMPLETED',
        label: 'Complete Tournament',
        confirmTitle: 'Mark Tournament as Completed?',
        confirmMessage:
          'Completing the tournament finalizes the competition and closes any active transfer windows. Final standings and statistics will remain visible.',
        confirmLabel: 'Complete Tournament',
        tone: 'warning',
        iconKind: 'flag',
        buttonClasses:
          'bg-[#213448] hover:bg-[#547792] text-[#EAE0CF] border border-[#94B4C1]/40',
      };
    default:
      return null;
  }
}

export function TournamentLifecyclePanel({
  tournament,
  canManageLifecycle = false,
  updatingStatus = false,
  onTransitionStatus,
}) {
  if (!tournament) return null;

  const statusInfo = getStatusBadgeStyle(tournament.status);
  const currentIdx = STAGE_ORDER[tournament.status] ?? -1;
  const nextAction = canManageLifecycle ? getNextLifecycleAction(tournament.status) : null;

  return (
    <section
      data-testid="tournament-lifecycle-panel"
      className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs"
    >
      <div className="flex flex-col gap-3 border-b border-slate-100 bg-[#213448] px-5 py-4 text-white sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-bold uppercase tracking-widest text-[#94B4C1]">
              Competition Lifecycle
            </span>
            <span
              data-testid="tournament-lifecycle-status-badge"
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${statusInfo.classes}`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${statusInfo.dot}`} />
              {statusInfo.label}
            </span>
          </div>
          <p className="text-xs text-[#94B4C1]">
            {tournament.status === 'REGISTRATION' &&
              `Registration is open${tournament.startDate ? ` · Scheduled kickoff ${formatCompetitionDate(tournament.startDate)}` : ''}.`}
            {tournament.status === 'READY_TO_START' &&
              'Registration is closed. Waiting for BDS or Super User to start the competition.'}
            {tournament.status === 'ONGOING' &&
              'Competition is officially in progress. Matches, standings, and statistics are active.'}
            {tournament.status === 'COMPLETED' &&
              'This competition has concluded. Final standings, results, and statistics are archived.'}
            {tournament.status === 'CANCELLED' && 'This tournament has been cancelled.'}
          </p>
        </div>

        {canManageLifecycle && nextAction && onTransitionStatus && (
          <button
            type="button"
            disabled={updatingStatus}
            data-testid={`lifecycle-action-${nextAction.nextStatus}`}
            onClick={() => onTransitionStatus(nextAction)}
            className={`inline-flex min-h-[40px] shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold shadow-sm transition disabled:opacity-60 sm:text-sm ${nextAction.buttonClasses}`}
          >
            {updatingStatus ? (
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
            ) : (
              <LifecycleActionIcon kind={nextAction.iconKind} className="h-4 w-4" />
            )}
            <span>{updatingStatus ? 'Updating...' : nextAction.label}</span>
          </button>
        )}

        {tournament.status === 'COMPLETED' && (
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#EAE0CF]/30 bg-[#EAE0CF]/15 px-3.5 py-2 text-xs font-bold text-[#EAE0CF]">
            Competition Finished
          </span>
        )}
      </div>

      {/* 4-Stage Visual Progression */}
      <div className="grid grid-cols-1 gap-2.5 p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-4">
        {LIFECYCLE_STAGES.map((stage, index) => {
          const isCurrent = tournament.status === stage.id;
          const isDone = currentIdx > index || (tournament.status === 'COMPLETED' && index === 3);

          return (
            <div
              key={stage.id}
              className={`rounded-xl border p-3.5 transition ${
                isCurrent
                  ? 'border-[#213448] bg-[#EAE0CF]/35 shadow-2xs'
                  : isDone
                    ? 'border-[#94B4C1]/60 bg-slate-50/80'
                    : 'border-slate-200 bg-white'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`inline-flex h-6 w-6 items-center justify-center rounded-lg text-[11px] font-extrabold ${
                    isCurrent
                      ? 'bg-[#213448] text-[#EAE0CF]'
                      : isDone
                        ? 'bg-[#547792] text-white'
                        : 'bg-slate-100 text-[#547792]'
                  }`}
                >
                  {isDone && !isCurrent ? '✓' : `0${index + 1}`}
                </span>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#547792]">
                  {isCurrent ? 'Current' : isDone ? 'Done' : 'Pending'}
                </span>
              </div>
              <p className="mt-2.5 text-xs font-extrabold text-[#213448] sm:text-sm">
                {stage.label}
              </p>
              <p className="mt-0.5 text-[11px] leading-snug text-[#547792]">{stage.description}</p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
