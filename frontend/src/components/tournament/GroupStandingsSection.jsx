import { filterGroupMatches, resolveGroupTeams } from '../../utils/leagueStandings';
import { LeagueStandingsCard } from './LeagueStandingsCard';

/**
 * Displays an independent standings table for every group in a Group-based tournament.
 * Reuses LeagueStandingsCard and shared standings calculation so League and Group
 * tables remain consistent and never mix teams or matches across groups.
 */
export function GroupStandingsSection({
  tournament,
  theme,
  groups = [],
  teams = [],
  matches = [],
  myTeamId = '',
  loadingGroups = false,
  groupsError = '',
  onRetryGroups,
  loadingMatches = false,
  matchesError = '',
  onRetryMatches,
  onSelectTeam,
}) {
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-2xs">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#547792]">
            Group Stage Standings
          </p>
          <h3 className="mt-0.5 text-lg font-extrabold tracking-tight text-[#213448]">
            Standings by Group ({groups.length}
            {tournament.groupCount ? ` / ${tournament.groupCount}` : ''})
          </h3>
          <p className="mt-0.5 text-xs text-[#547792]">
            Win = 3 pts · Draw = 1 pt · Loss = 0 pts · Ranked by Points, Goal Difference, Goals For, then Club Name
          </p>
        </div>

        {tournament.qualifiersCount > 0 && (
          <span className="shrink-0 rounded-full border border-[#94B4C1]/60 bg-[#EAE0CF]/50 px-3 py-1 text-xs font-bold text-[#213448]">
            Top {tournament.qualifiersCount} advance to Knockouts
          </span>
        )}
      </div>

      {loadingGroups ? (
        <div className="flex items-center justify-center gap-2.5 rounded-2xl border border-slate-200 bg-white p-8 text-sm font-semibold text-[#547792] shadow-2xs">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#94B4C1] border-t-[#213448]" />
          Loading group standings...
        </div>
      ) : groupsError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700"
        >
          <span>{groupsError}</span>
          {onRetryGroups && (
            <button
              type="button"
              onClick={onRetryGroups}
              className="text-xs font-bold underline hover:text-red-900"
            >
              Retry
            </button>
          )}
        </div>
      ) : groups.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <p className="text-sm font-bold text-[#213448]">No groups configured yet.</p>
          <p className="mx-auto mt-1.5 max-w-xl text-xs leading-relaxed text-[#547792]">
            Once groups are created and clubs are assigned, an independent standings table for each
            group will appear here automatically.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {groups.map((group) => {
            const groupTeams = resolveGroupTeams(group, teams);
            const groupMatches = filterGroupMatches(group.id, matches);

            return (
              <LeagueStandingsCard
                key={group.id}
                tournament={tournament}
                theme={theme}
                teams={groupTeams}
                matches={groupMatches}
                myTeamId={myTeamId}
                loading={loadingMatches && matches.length === 0 && groupTeams.length === 0}
                matchesError={matchesError}
                onRetryMatches={onRetryMatches}
                onSelectTeam={onSelectTeam}
                eyebrow={`${tournament.name} · Group Standings`}
                title={`${group.name} — Standings (${groupTeams.length} ${groupTeams.length === 1 ? 'Team' : 'Teams'})`}
                loadingMessage={`Loading ${group.name} standings...`}
                emptyTitle={`No teams assigned to ${group.name} yet.`}
                emptyDescription={`Clubs assigned to ${group.name} will appear automatically in this standings table with initial values of 0 played and 0 points.`}
                initialNotice={`No completed match results are available yet for ${group.name}. Standings cannot yet be calculated from completed match data; all clubs in this group start at 0 played and 0 points and will update automatically once official matches finish.`}
                includeMatchTeamsAsFallback={false}
                footerNote="Only completed GROUP-stage matches in this group are counted. Scheduled, unscheduled, live, or cancelled matches are excluded."
              />
            );
          })}
        </div>
      )}
    </section>
  );
}
