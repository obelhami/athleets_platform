import { Link } from 'react-router-dom';
import {
  computeStandings,
  filterGroupMatches,
  isCompletedScoredMatch,
  resolveGroupTeams,
} from '../../utils/leagueStandings';
import {
  formatMatchKickoff,
  getMatchDisplayStatus,
  getMatchStatusBadge,
} from '../../utils/matchSchedule';
import { resolveQualificationConfig } from '../../utils/knockoutBracket';
import { GroupTopThreePodium } from './GroupTopThreePodium';
import { LeagueStandingsCard } from './LeagueStandingsCard';
import { TeamCrest } from './TournamentVisuals';

function GroupMatchResultsTable({ groupName, groupMatches = [] }) {
  if (!groupMatches || groupMatches.length === 0) return null;

  const sorted = [...groupMatches].sort((a, b) => {
    const rDiff = (Number(a.roundNumber) || 1) - (Number(b.roundNumber) || 1);
    if (rDiff !== 0) return rDiff;
    const aT = a.scheduledAt ? Date.parse(a.scheduledAt) : Number.MAX_SAFE_INTEGER;
    const bT = b.scheduledAt ? Date.parse(b.scheduledAt) : Number.MAX_SAFE_INTEGER;
    return aT - bT;
  });

  return (
    <div
      data-testid={`group-matches-table-${groupName.toLowerCase().replace(/\s+/g, '-')}`}
      className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/80 px-4 py-3 sm:px-5">
        <div>
          <p className="text-[10px] font-extrabold uppercase tracking-widest text-[#547792]">
            {groupName} · Match Classification
          </p>
          <h4 className="text-xs font-extrabold text-[#213448] sm:text-sm">
            Group Results ({sorted.length} {sorted.length === 1 ? 'Match' : 'Matches'})
          </h4>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[540px] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-white text-[10px] font-bold uppercase tracking-wider text-[#547792]">
              <th className="py-2.5 pl-4 pr-2">Round</th>
              <th className="px-2 py-2.5 text-right">Home Team</th>
              <th className="px-2 py-2.5 text-center">Score</th>
              <th className="px-2 py-2.5">Away Team</th>
              <th className="px-2 py-2.5 text-center">Status</th>
              <th className="py-2.5 pl-2 pr-4 text-right">Date &amp; Time</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {sorted.map((match) => {
              const displayStatus = getMatchDisplayStatus(match);
              const badge = getMatchStatusBadge(displayStatus);
              const kickoff = formatMatchKickoff(match.scheduledAt);
              const showScore =
                (displayStatus === 'LIVE' || displayStatus === 'FINISHED') &&
                match.homeScore !== null &&
                match.awayScore !== null;
              const homeWon =
                displayStatus === 'FINISHED' &&
                (match.winnerTeamId === match.homeTeamId ||
                  (showScore && Number(match.homeScore) > Number(match.awayScore)));
              const awayWon =
                displayStatus === 'FINISHED' &&
                (match.winnerTeamId === match.awayTeamId ||
                  (showScore && Number(match.awayScore) > Number(match.homeScore)));

              return (
                <tr key={match.id} className="transition hover:bg-slate-50/80">
                  <td className="whitespace-nowrap py-2.5 pl-4 pr-2 font-bold text-[#547792]">
                    R{match.roundNumber || 1}
                  </td>
                  <td className="max-w-[160px] px-2 py-2.5 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <span
                        className={`truncate ${
                          homeWon ? 'font-black text-[#213448]' : 'font-semibold text-[#213448]'
                        }`}
                      >
                        {match.homeTeam?.name || 'Home'}
                      </span>
                      <TeamCrest team={match.homeTeam} size="xs" />
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-2 py-2.5 text-center">
                    <Link
                      to={`/dashboard/matches/${match.id}`}
                      className={`inline-flex min-w-[52px] items-center justify-center rounded-lg px-2 py-1 text-xs font-black tabular-nums transition ${
                        displayStatus === 'LIVE'
                          ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-300'
                          : displayStatus === 'FINISHED'
                            ? 'bg-[#213448] text-[#EAE0CF] hover:bg-[#547792]'
                            : 'bg-slate-100 text-[#547792] hover:bg-slate-200'
                      }`}
                    >
                      {showScore ? `${match.homeScore} – ${match.awayScore}` : 'vs'}
                    </Link>
                  </td>
                  <td className="max-w-[160px] px-2 py-2.5">
                    <div className="flex items-center gap-2">
                      <TeamCrest team={match.awayTeam} size="xs" />
                      <span
                        className={`truncate ${
                          awayWon ? 'font-black text-[#213448]' : 'font-semibold text-[#213448]'
                        }`}
                      >
                        {match.awayTeam?.name || 'Away'}
                      </span>
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-2 py-2.5 text-center">
                    <span
                      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold ${badge.lightClasses}`}
                    >
                      {badge.shortLabel}
                    </span>
                  </td>
                  <td className="whitespace-nowrap py-2.5 pl-2 pr-4 text-right text-[11px] text-[#547792]">
                    {kickoff ? kickoff.full : 'TBD'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/**
 * Displays per-group Top 3 Podiums, independent standings tables, and Group Match
 * Classification tables for every group in a Group-based tournament.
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
  showGroupPodiums = true,
}) {
  const sortedGroups = [...(groups || [])].sort((a, b) =>
    (a?.name || '').localeCompare(b?.name || '', undefined, { numeric: true })
  );

  const groupInfos = sortedGroups.map((group) => {
    const groupTeams = resolveGroupTeams(group, teams);
    const groupMatches = filterGroupMatches(group.id, matches);
    const activeMatches = groupMatches.filter((m) => m.status !== 'CANCELLED');
    const finishedMatches = activeMatches.filter(isCompletedScoredMatch);
    const standings = computeStandings(groupTeams, groupMatches, {
      includeMatchTeamsAsFallback: false,
    });
    const minRequired =
      groupTeams.length >= 2 ? (groupTeams.length * (groupTeams.length - 1)) / 2 : 0;
    const isGroupComplete =
      groupTeams.length >= 2 &&
      activeMatches.length >= minRequired &&
      finishedMatches.length === activeMatches.length &&
      activeMatches.every((m) => m.status === 'FINISHED');

    return {
      group,
      teamCount: groupTeams.length,
      groupTeams,
      groupMatches,
      activeMatches,
      finishedCount: finishedMatches.length,
      standings,
      isGroupComplete,
    };
  });

  const qualConfig = resolveQualificationConfig(tournament, groupInfos);
  const qualifiersPerGroup = qualConfig.valid ? qualConfig.perGroup : 0;

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-2xs">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#547792]">
            {showGroupPodiums
              ? 'Group Stage Rankings & Match Classifications'
              : 'Group Stage Standings & Match Classifications'}
          </p>
          <h3 className="mt-0.5 text-lg font-extrabold tracking-tight text-[#213448]">
            {showGroupPodiums ? 'Standings & Podiums by Group' : 'Standings by Group'} ({groups.length}
            {tournament.groupCount ? ` / ${tournament.groupCount}` : ''})
          </h3>
          <p className="mt-0.5 text-xs text-[#547792]">
            Win = 3 pts · Draw = 1 pt · Loss = 0 pts · Ranked by Points, Goal Difference, Goals For, then Club Name
          </p>
        </div>

        {qualifiersPerGroup > 0 && (
          <span className="shrink-0 rounded-full border border-[#94B4C1]/60 bg-[#EAE0CF]/50 px-3 py-1 text-xs font-bold text-[#213448]">
            Top {qualifiersPerGroup} per Group Advance to Knockouts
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
      ) : groupInfos.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <p className="text-sm font-bold text-[#213448]">No groups configured yet.</p>
          <p className="mx-auto mt-1.5 max-w-xl text-xs leading-relaxed text-[#547792]">
            Once groups are created and clubs are assigned, an independent podium, standings table,
            and match classification table for each group will appear here automatically.
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          {groupInfos.map((info) => (
            <div key={info.group.id} className="space-y-4">
              {showGroupPodiums && (
                <GroupTopThreePodium
                  groupName={info.group.name}
                  standings={info.standings}
                  finishedCount={info.finishedCount}
                  totalMatches={info.activeMatches.length}
                  isGroupComplete={info.isGroupComplete}
                  qualifiersPerGroup={qualifiersPerGroup}
                  myTeamId={myTeamId}
                  onSelectTeam={onSelectTeam}
                />
              )}

              <LeagueStandingsCard
                tournament={tournament}
                theme={theme}
                teams={info.groupTeams}
                matches={info.groupMatches}
                myTeamId={myTeamId}
                loading={loadingMatches && matches.length === 0 && info.groupTeams.length === 0}
                matchesError={matchesError}
                onRetryMatches={onRetryMatches}
                onSelectTeam={onSelectTeam}
                highlightTopThree
                eyebrow={`${tournament.name} · Group Standings`}
                title={`${info.group.name} — Full Standings (${info.groupTeams.length} ${info.groupTeams.length === 1 ? 'Team' : 'Teams'})`}
                loadingMessage={`Loading ${info.group.name} standings...`}
                emptyTitle={`No teams assigned to ${info.group.name} yet.`}
                emptyDescription={`Clubs assigned to ${info.group.name} will appear automatically in this standings table with initial values of 0 played and 0 points.`}
                initialNotice={`No completed match results are available yet for ${info.group.name}. All clubs in this group start at 0 played and 0 points and update automatically once official matches finish.`}
                includeMatchTeamsAsFallback={false}
                footerNote="Only completed GROUP-stage matches in this group are counted. Scheduled, unscheduled, live, or cancelled matches are excluded."
              />

              <GroupMatchResultsTable
                groupName={info.group.name}
                groupMatches={info.groupMatches}
              />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
