import { PlayerAvatar } from '../tournament/TournamentVisuals';

function formatPlayerName(user) {
  if (!user) return 'Player';
  const full = `${user.firstName || ''} ${user.lastName || ''}`.trim();
  return full || (user.intraLogin ? `@${user.intraLogin}` : 'Player');
}

function getEventPresentation(event) {
  switch (event.type) {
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
        label: event.type || 'Event',
        badgeClasses: 'border-slate-200 bg-slate-100 text-[#213448]',
        dotClasses: 'bg-[#547792]',
      };
  }
}

/**
 * Chronological timeline of persisted MatchEvents (goals, assists, yellow & red cards).
 * Never invents minutes when event.minute is null.
 */
export function MatchTimeline({ events = [], homeTeamId }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-[#213448] px-5 py-3.5 text-white">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#94B4C1]">
            Chronological Match Log
          </p>
          <h3 className="mt-0.5 text-base font-extrabold">
            Match Timeline ({events.length})
          </h3>
        </div>
      </div>

      {events.length === 0 ? (
        <div className="p-8 text-center">
          <p className="text-sm font-bold text-[#213448]">No match events recorded yet</p>
          <p className="mx-auto mt-1 max-w-md text-xs text-[#547792]">
            Goals, assists, yellow cards, and red cards recorded during this match will appear here in
            chronological order.
          </p>
        </div>
      ) : (
        <ol className="divide-y divide-slate-100 p-4 sm:p-5">
          {events.map((ev) => {
            const meta = getEventPresentation(ev);
            const isHome = ev.teamId === homeTeamId;
            const hasMinute = typeof ev.minute === 'number';
            const playerName = formatPlayerName(ev.player);
            const assistName = ev.assistPlayer ? formatPlayerName(ev.assistPlayer) : null;

            return (
              <li
                key={ev.id}
                className="flex flex-col gap-2.5 py-3 first:pt-1 last:pb-1 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-start gap-3 sm:items-center">
                  <div className="flex w-12 shrink-0 items-center justify-center rounded-lg bg-[#EAE0CF]/70 px-2 py-1 text-xs font-extrabold text-[#213448]">
                    {hasMinute ? `${ev.minute}'` : '—'}
                  </div>

                  <span
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${meta.badgeClasses}`}
                  >
                    <span className={`h-2 w-2 rounded-full ${meta.dotClasses}`} />
                    {meta.label}
                  </span>

                  <div className="flex min-w-0 items-center gap-2.5">
                    <PlayerAvatar player={ev.player} size="xs" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-[#213448]">
                        {playerName}
                        {ev.player?.intraLogin && !playerName.includes(ev.player.intraLogin) && (
                          <span className="ml-1.5 font-mono text-xs font-normal text-[#547792]">
                            @{ev.player.intraLogin}
                          </span>
                        )}
                      </p>
                      {assistName && (
                        <p className="truncate text-xs text-[#547792]">
                          Assist: <span className="font-semibold text-[#213448]">{assistName}</span>
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 pl-15 sm:shrink-0 sm:pl-0">
                  <span
                    className={`rounded-md px-2.5 py-1 text-[11px] font-bold ${
                      isHome ? 'bg-[#213448] text-[#EAE0CF]' : 'bg-slate-100 text-[#213448]'
                    }`}
                  >
                    {ev.team?.name || (isHome ? 'Home' : 'Away')}
                  </span>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
