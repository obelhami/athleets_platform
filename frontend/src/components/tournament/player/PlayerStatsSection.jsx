import { TournamentStatisticsPanel } from '../TournamentStatisticsPanel';

export function PlayerStatsSection({
  tournament,
  theme,
  teams = [],
  matches = [],
}) {
  return (
    <div className="space-y-6">
      <TournamentStatisticsPanel
        tournamentId={tournament.id}
        teams={teams}
        matches={matches}
        theme={theme}
      />
    </div>
  );
}
