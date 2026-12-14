import { useMemo } from 'react';
import { PlayerAvatar } from '../tournament/TournamentVisuals';

const GOAL_TYPES = new Set(['GOAL', 'PENALTY_GOAL', 'OWN_GOAL']);

function formatPlayerName(user) {
  if (!user) return 'Player';
  const full = `${user.firstName || ''} ${user.lastName || ''}`.trim();
  return full || (user.intraLogin ? `@${user.intraLogin}` : 'Player');
}

export function getEventPresentation(event) {
  switch (event?.type) {
    case 'GOAL':
      return {
        label: 'Goal',
        badgeClasses: 'border-emerald-200 bg-emerald-50 text-emerald-800',
        dotClasses: 'bg-emerald-600',
      };
    case 'PENALTY_GOAL':
      return {
        label: 'Penalty Goal',
        badgeClasses: 'border-emerald-200 bg-emerald-50 text-emerald-800',
        dotClasses: 'bg-emerald-600',
      };
    case 'OWN_GOAL':
      return {
        label: 'Own Goal',
        badgeClasses: 'border-amber-200 bg-amber-50 text-amber-900',
        dotClasses: 'bg-amber-600',
      };
    case 'YELLOW_CARD':
      return {
        label: 'Yellow Card',
        badgeClasses: 'border-yellow-300 bg-yellow-100 text-yellow-900',
        dotClasses: 'bg-yellow-400',
      };
    case 'RED_CARD':
      return {
        label: 'Red Card',
        badgeClasses: 'border-red-300 bg-red-100 text-red-900',
        dotClasses: 'bg-red-600',
      };
    default:
      return {
        label: event?.type || 'Event',
        badgeClasses: 'border-slate-200 bg-slate-100 text-[#213448]',
        dotClasses: 'bg-[#547792]',
      };
  }
}

function sortTimelineEvents(events = []) {
  return [...events].sort((a, b) => {
    const aHasMin = typeof a?.minute === 'number';
    const bHasMin = typeof b?.minute === 'number';
    if (aHasMin && bHasMin && a.minute !== b.minute) {
      return a.minute - b.minute;
    }
    if (aHasMin !== bHasMin) {
      return aHasMin ? -1 : 1;
    }
    const aCreated = a?.createdAt ? Date.parse(a.createdAt) : 0;
    const bCreated = b?.createdAt ? Date.parse(b.createdAt) : 0;
    if (!Number.isNaN(aCreated) && !Number.isNaN(bCreated) && aCreated !== bCreated) {
      return aCreated - bCreated;
    }
    return 0;
  });
}

/**
 * Resolves visual side ('left' or 'right') on the central match timeline.
 * Goals follow the team CREDITED with the goal (OWN_GOAL reverses to opposing side).
 * Cards and non-goal events follow the player's own teamId.
 */
function resolveTimelineEventSide(event, homeTeamId) {
  if (!event) return 'left';
  if (event.type === 'OWN_GOAL') {
    return event.teamId === homeTeamId ? 'right' : 'left';
  }
  return event.teamId === homeTeamId ? 'left' : 'right';
}

function TimelineEventIcon({ type }) {
  if (type === 'YELLOW_CARD') {
    return (
      <span
        aria-hidden="true"
        className="inline-block h-3.5 w-2.5 shrink-0 rounded-[2px] border border-amber-500/50 bg-yellow-400 shadow-2xs"
      />
    );
  }
  if (type === 'RED_CARD') {
    return (
      <span
        aria-hidden="true"
        className="inline-block h-3.5 w-2.5 shrink-0 rounded-[2px] border border-red-700/40 bg-red-600 shadow-2xs"
      />
    );
  }

  const isOwnGoal = type === 'OWN_GOAL';
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      fill="none"
      className={`h-4 w-4 shrink-0 ${isOwnGoal ? 'text-amber-600' : 'text-[#213448]'}`}
    >
      <circle cx="10" cy="10" r="8" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="M10 6.2l2.9 2.1-1.1 3.4H8.2L7.1 8.3 10 6.2z"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      <path
        d="M10 2v4.2M12.9 8.3l4.6-1.5M11.8 11.7l3 4.8M8.2 11.7l-3 4.8M7.1 8.3L2.5 6.8"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function TimelineEventContent({
  ev,
  side,
  canEditEvents,
  onEditEvent,
  onDeleteEvent,
}) {
  const isRight = side === 'right';
  const meta = getEventPresentation(ev);
  const playerName = formatPlayerName(ev.player);
  const assistName = ev.assistPlayer ? formatPlayerName(ev.assistPlayer) : null;
  const isGoal = GOAL_TYPES.has(ev.type);
  const isPenalty = ev.type === 'PENALTY_GOAL';
  const isOwnGoal = ev.type === 'OWN_GOAL';

  return (
    <div
      data-testid={isRight ? 'timeline-event-right' : 'timeline-event-left'}
      className={`flex min-w-0 max-w-full items-start gap-2 sm:gap-2.5 ${
        isRight ? 'flex-row text-left' : 'flex-row-reverse text-right'
      }`}
    >
      {/* Subtle Goal / Card Icon adjacent to center spine */}
      <span className="mt-0.5 shrink-0">
        <TimelineEventIcon type={ev.type} />
      </span>

      {/* Optional compact avatar on sm+ */}
      <div className="hidden shrink-0 sm:block">
        <PlayerAvatar key={ev.player?.id || ev.id} player={ev.player} size="xs" />
      </div>

      {/* Scorer / Carded player + Subtle Assist + Admin Actions */}
      <div className="min-w-0 flex-1">
        <p className="break-words [overflow-wrap:anywhere] text-xs font-bold leading-snug text-[#213448] sm:text-sm">
          <span>{playerName}</span>
          {isPenalty && (
            <span className="ml-1 font-mono text-[10px] font-bold text-[#547792]">(Pen)</span>
          )}
          {isOwnGoal && (
            <span className="ml-1 font-mono text-[10px] font-bold text-amber-700">(OG)</span>
          )}
          {!isGoal && (
            <span className="ml-1 font-mono text-[10px] font-semibold text-[#547792]">
              ({ev.type === 'YELLOW_CARD' ? 'YC' : ev.type === 'RED_CARD' ? 'RC' : meta.label})
            </span>
          )}
        </p>

        {assistName && (
          <p className="mt-0.5 break-words [overflow-wrap:anywhere] text-[11px] leading-snug text-[#547792]">
            Assist: <span className="font-medium text-[#213448]">{assistName}</span>
          </p>
        )}

        {canEditEvents && (onEditEvent || onDeleteEvent) && (
          <div
            className={`mt-1.5 flex flex-wrap items-center gap-1.5 ${
              isRight ? 'justify-start' : 'justify-end'
            }`}
          >
            {onEditEvent && (
              <button
                type="button"
                onClick={() => onEditEvent(ev)}
                aria-label={`Edit ${meta.label} by ${playerName}`}
                className="cursor-pointer rounded-md border border-[#94B4C1]/70 bg-white px-2 py-0.5 text-[10px] font-bold text-[#213448] transition hover:border-[#213448] hover:bg-[#EAE0CF]/45"
              >
                Edit
              </button>
            )}
            {onDeleteEvent && (
              <button
                type="button"
                onClick={() => onDeleteEvent(ev)}
                aria-label={`Delete ${meta.label} by ${playerName}`}
                className="cursor-pointer rounded-md border border-red-200 bg-white px-2 py-0.5 text-[10px] font-bold text-red-700 transition hover:border-red-300 hover:bg-red-50"
              >
                Delete
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Unified central vertical Match Timeline:
 * - Single vertical axis with chronological minute nodes
 * - Left team events (and own goals credited to left team) aligned left
 * - Right team events (and own goals credited to right team) aligned right
 * - Preserves cards, goals, assists, own-goal credit rules, and authorized Edit/Delete controls
 */
export function MatchTimeline({
  events = [],
  homeTeamId,
  isFinished = false,
  canEditEvents = false,
  onEditEvent,
  onDeleteEvent,
}) {
  const sortedEvents = useMemo(() => sortTimelineEvents(events), [events]);

  return (
    <section
      data-testid="match-timeline"
      className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3.5 sm:px-5">
        <div className="flex items-center gap-2">
          <h3 className="text-base font-bold text-[#213448]">
            Match Timeline ({sortedEvents.length})
          </h3>
        </div>
        {canEditEvents && sortedEvents.length > 0 && (
          <span className="rounded-full border border-slate-200 bg-[#F7F9FB] px-2.5 py-0.5 text-[11px] font-medium text-[#547792]">
            {isFinished ? 'Post-match edits enabled' : 'Live edits enabled'}
          </span>
        )}
      </div>

      {sortedEvents.length === 0 ? (
        <div className="p-8 text-center">
          <p className="text-sm font-bold text-[#213448]">No match events recorded yet</p>
          <p className="mx-auto mt-1 max-w-md text-xs text-[#547792]">
            Goals, assists, yellow cards, and red cards recorded during this match will appear along
            the central match timeline in chronological order.
          </p>
        </div>
      ) : (
        <div className="relative px-3 py-5 sm:px-6 sm:py-6">
          {/* Central vertical timeline axis */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-5 left-1/2 top-5 w-px -translate-x-1/2 bg-slate-200"
          />

          <ol className="relative space-y-3 sm:space-y-4">
            {sortedEvents.map((ev) => {
              const side = resolveTimelineEventSide(ev, homeTeamId);
              const isGoal = GOAL_TYPES.has(ev.type);
              const hasMinute = typeof ev.minute === 'number';

              return (
                <li
                  key={ev.id}
                  className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-2 sm:gap-5"
                >
                  {/* LEFT SIDE */}
                  <div className="min-w-0 pt-0.5">
                    {side === 'left' ? (
                      <TimelineEventContent
                        ev={ev}
                        side="left"
                        canEditEvents={canEditEvents}
                        onEditEvent={onEditEvent}
                        onDeleteEvent={onDeleteEvent}
                      />
                    ) : (
                      <div aria-hidden="true" />
                    )}
                  </div>

                  {/* CENTRAL MINUTE NODE */}
                  <div className="relative z-10 flex justify-center">
                    <span
                      className={`inline-flex min-w-[36px] items-center justify-center rounded-full border px-1.5 py-0.5 font-mono text-[11px] font-bold tabular-nums sm:min-w-[44px] sm:px-2 sm:py-1 ${
                        isGoal
                          ? 'border-[#213448]/30 bg-[#EAE0CF] text-[#213448]'
                          : 'border-slate-200 bg-white text-[#547792]'
                      }`}
                    >
                      {hasMinute ? `${ev.minute}'` : '•'}
                    </span>
                  </div>

                  {/* RIGHT SIDE */}
                  <div className="min-w-0 pt-0.5">
                    {side === 'right' ? (
                      <TimelineEventContent
                        ev={ev}
                        side="right"
                        canEditEvents={canEditEvents}
                        onEditEvent={onEditEvent}
                        onDeleteEvent={onDeleteEvent}
                      />
                    ) : (
                      <div aria-hidden="true" />
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      )}
    </section>
  );
}
