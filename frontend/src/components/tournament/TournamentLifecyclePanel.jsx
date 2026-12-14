import { formatCompetitionDate, getStatusBadgeStyle } from '../../utils/tournamentTheme';

const LIFECYCLE_STAGES = [
  { id: 'REGISTRATION', shortLabel: 'Registration' },
  { id: 'READY_TO_START', shortLabel: 'Ready' },
  { id: 'ONGOING', shortLabel: 'In Progress' },
  { id: 'COMPLETED', shortLabel: 'Completed' },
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
      <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
        <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M7 11V7a5 5 0 0110 0v4" />
      </svg>
    );
  }
  if (kind === 'play') {
    return (
      <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
        <polygon points="5 3 19 12 5 21 5 3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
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
        buttonClasses: 'bg-[#EAE0CF] hover:bg-white text-[#213448]',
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
        buttonClasses: 'bg-emerald-600 hover:bg-emerald-500 text-white',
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
        buttonClasses: 'bg-white/15 hover:bg-white/25 text-[#EAE0CF] border border-white/20',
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

  const statusSummary =
    tournament.status === 'REGISTRATION'
      ? `Registration open${tournament.startDate ? ` · Kickoff ${formatCompetitionDate(tournament.startDate)}` : ''}.`
      : tournament.status === 'READY_TO_START'
        ? 'Registration closed. Ready to start the competition.'
        : tournament.status === 'ONGOING'
          ? 'Matches, standings, and statistics are active.'
          : tournament.status === 'COMPLETED'
            ? 'Competition concluded. Final results are archived.'
            : 'Tournament cancelled.';

  return (
    <section
      data-testid="tournament-lifecycle-panel"
      className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white px-5 py-4 lg:flex-row lg:items-center lg:justify-between"
    >
      <div className="min-w-0 space-y-2">
        <div className="flex flex-wrap items-center gap-2.5">
          <span
            data-testid="tournament-lifecycle-status-badge"
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusInfo.lightClasses}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${statusInfo.dot}`} />
            {statusInfo.label}
          </span>
          <span className="text-xs text-[#547792]">{statusSummary}</span>
        </div>

        {/* Minimal Horizontal Stepper */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-0.5">
          {LIFECYCLE_STAGES.map((stage, index) => {
            const isCurrent = tournament.status === stage.id;
            const isDone = currentIdx > index || (tournament.status === 'COMPLETED' && index === 3);

            return (
              <div key={stage.id} className="flex items-center gap-2">
                {index > 0 && (
                  <span
                    aria-hidden="true"
                    className={`h-px w-4 ${isDone || isCurrent ? 'bg-[#547792]' : 'bg-slate-200'}`}
                  />
                )}
                <span
                  className={`inline-flex items-center gap-1.5 text-xs ${
                    isCurrent
                      ? 'font-bold text-[#213448]'
                      : isDone
                        ? 'font-medium text-[#547792]'
                        : 'text-slate-400'
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      isCurrent
                        ? 'bg-[#213448] ring-3 ring-[#EAE0CF]'
                        : isDone
                          ? 'bg-[#547792]'
                          : 'bg-slate-200'
                    }`}
                  />
                  {stage.shortLabel}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {canManageLifecycle && nextAction && onTransitionStatus && (
        <button
          type="button"
          disabled={updatingStatus}
          data-testid={`lifecycle-action-${nextAction.nextStatus}`}
          onClick={() => onTransitionStatus(nextAction)}
          className={`inline-flex min-h-[38px] shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition disabled:opacity-60 ${
            nextAction.nextStatus === 'ONGOING'
              ? 'bg-emerald-600 text-white hover:bg-emerald-700'
              : 'bg-[#213448] text-white hover:bg-[#2c445e]'
          }`}
        >
          {updatingStatus ? (
            <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
          ) : (
            <LifecycleActionIcon kind={nextAction.iconKind} className="h-3.5 w-3.5" />
          )}
          <span>{updatingStatus ? 'Updating...' : nextAction.label}</span>
        </button>
      )}
    </section>
  );
}
