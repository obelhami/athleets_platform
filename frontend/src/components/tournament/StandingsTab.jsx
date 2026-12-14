import { useEffect, useMemo, useState } from 'react';
import { GroupStandingsSection } from './GroupStandingsSection';
import { LeagueStandingsCard } from './LeagueStandingsCard';
import { LeagueWinnersPodium } from './LeagueWinnersPodium';

export function StandingsTab({
  tournament,
  theme,
  groups = [],
  teams = [],
  matches = [],
  myTeamId = '',
  loadingTeams = false,
  teamsError = '',
  onRetryTeams,
  loadingGroups = false,
  groupsError = '',
  onRetryGroups,
  loadingMatches = false,
  matchesError = '',
  onRetryMatches,
  onSelectTeam,
}) {
  const isLeague = tournament?.format === 'LIGA';
  const [selectedGroupId, setSelectedGroupId] = useState('ALL');

  const sortedGroups = useMemo(
    () =>
      [...(groups || [])].sort((a, b) =>
        (a?.name || '').localeCompare(b?.name || '', undefined, { numeric: true })
      ),
    [groups]
  );

  useEffect(() => {
    setSelectedGroupId('ALL');
  }, [tournament?.id]);

  if (isLeague) {
    return (
      <div className="athleets-tab-panel space-y-6" data-testid="standings-section">
        <LeagueWinnersPodium
          tournament={tournament}
          teams={teams}
          matches={matches}
          myTeamId={myTeamId}
          loading={loadingTeams && teams.length === 0}
          onSelectTeam={onSelectTeam}
        />

        <LeagueStandingsCard
          tournament={tournament}
          theme={theme}
          teams={teams}
          matches={matches}
          myTeamId={myTeamId}
          loading={loadingTeams && teams.length === 0}
          error={teamsError}
          onRetry={onRetryTeams}
          matchesError={matchesError}
          onRetryMatches={onRetryMatches}
          onSelectTeam={onSelectTeam}
          highlightTopThree
        />
      </div>
    );
  }

  const visibleGroups =
    selectedGroupId === 'ALL'
      ? sortedGroups
      : sortedGroups.filter((g) => g.id === selectedGroupId);

  return (
    <div className="athleets-tab-panel space-y-5" data-testid="standings-section">
      {sortedGroups.length > 1 && (
        <div className="flex items-center gap-1.5 overflow-x-auto rounded-2xl border border-slate-200/80 bg-white px-4 py-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <button
            type="button"
            onClick={() => setSelectedGroupId('ALL')}
            className={`min-h-[34px] shrink-0 cursor-pointer rounded-full px-3.5 py-1 text-xs font-semibold transition ${
              selectedGroupId === 'ALL'
                ? 'bg-[#213448] text-white'
                : 'border border-slate-200 bg-[#F7F9FB] text-[#547792] hover:text-[#213448]'
            }`}
          >
            All Groups ({sortedGroups.length})
          </button>
          {sortedGroups.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => setSelectedGroupId(g.id)}
              className={`min-h-[34px] shrink-0 cursor-pointer rounded-full px-3.5 py-1 text-xs font-semibold transition ${
                selectedGroupId === g.id
                  ? 'bg-[#213448] text-white'
                  : 'border border-slate-200 bg-[#F7F9FB] text-[#547792] hover:text-[#213448]'
              }`}
            >
              {g.name}
            </button>
          ))}
        </div>
      )}

      <GroupStandingsSection
        tournament={tournament}
        theme={theme}
        groups={visibleGroups}
        teams={teams}
        matches={matches}
        myTeamId={myTeamId}
        loadingGroups={loadingGroups}
        groupsError={groupsError}
        onRetryGroups={onRetryGroups}
        loadingMatches={loadingMatches}
        matchesError={matchesError}
        onRetryMatches={onRetryMatches}
        onSelectTeam={onSelectTeam}
        showGroupPodiums={false}
        collapsibleGroupMatches
      />
    </div>
  );
}
