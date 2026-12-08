import { Button } from '../Button';
import { formatCompetitionDate } from '../../utils/tournamentTheme';
import { TeamCrest } from './TournamentVisuals';

export function MatchesTab({
  tournament,
  theme,
  matches,
  isOrganizer,
  onGoToManagement,
}) {
  const dbMatchCount = tournament._count?.matches ?? 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#547792]">
            Official Fixtures
          </p>
          <h3 className="mt-0.5 text-lg font-extrabold tracking-tight text-[#213448]">
            Scheduled Matches ({dbMatchCount} in competition)
          </h3>
        </div>
        {isOrganizer && (
          <Button size="sm" className="!w-auto" onClick={onGoToManagement}>
            Schedule New Fixture
          </Button>
        )}
      </div>

      {matches.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <p className="text-sm font-bold text-[#213448]">
            {dbMatchCount > 0
              ? `${dbMatchCount} fixture(s) recorded in PostgreSQL`
              : 'No matches scheduled yet'}
          </p>
          <p className="mx-auto mt-1.5 max-w-lg text-xs leading-relaxed text-[#547792]">
            The backend exposes <code>POST /api/matches</code> to schedule official matches, but does
            not expose a <code>GET /api/matches</code> listing endpoint yet. Matches scheduled from
            this workspace appear here immediately.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {matches.map((match) => (
            <article
              key={match.id}
              className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs"
            >
              <div className={`flex items-center justify-between gap-2 px-4 py-2 text-[11px] font-bold text-white ${theme.groupHeaderBg}`}>
                <span>
                  {match.stage} · Round {match.roundNumber}
                  {match.group?.name ? ` · ${match.group.name}` : ''}
                </span>
                <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] uppercase tracking-wider text-[#EAE0CF]">
                  {match.status || 'SCHEDULED'}
                </span>
              </div>

              <div className="p-4">
                <div className="grid grid-cols-1 items-center gap-2.5 min-[380px]:grid-cols-[1fr_auto_1fr] min-[380px]:gap-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <TeamCrest team={match.homeTeam} size="sm" />
                    <p className="truncate text-sm font-extrabold text-[#213448]">
                      {match.homeTeam?.name || 'Home'}
                    </p>
                  </div>

                  <div className="w-fit justify-self-center rounded-lg bg-[#EAE0CF]/60 px-3 py-1 text-center text-xs font-extrabold text-[#213448]">
                    {match.status === 'FINISHED' || match.status === 'LIVE'
                      ? `${match.homeScore ?? 0} – ${match.awayScore ?? 0}`
                      : 'VS'}
                  </div>

                  <div className="flex min-w-0 items-center gap-2.5 min-[380px]:flex-row-reverse min-[380px]:justify-start">
                    <TeamCrest team={match.awayTeam} size="sm" />
                    <p className="truncate text-sm font-extrabold text-[#213448] min-[380px]:text-right">
                      {match.awayTeam?.name || 'Away'}
                    </p>
                  </div>
                </div>

                <p className="mt-3 border-t border-slate-100 pt-2.5 text-center text-[11px] font-medium text-[#547792]">
                  {match.scheduledAt
                    ? `Kickoff: ${formatCompetitionDate(match.scheduledAt)} · ${new Date(
                        match.scheduledAt
                      ).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                    : 'Kickoff date to be confirmed'}
                </p>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
