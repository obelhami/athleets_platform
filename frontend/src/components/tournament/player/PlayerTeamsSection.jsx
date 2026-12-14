import { useMemo, useState } from 'react';
import { Input } from '../../Input';
import { TeamCrest } from '../TournamentVisuals';
import { FootballPlayerCard } from '../FootballPlayerCard';

function getTeamCaptainMember(team) {
  return (team?.members || []).find((m) => m.role === 'CAPTAIN') || null;
}

export function PlayerTeamsSection({
  tournament,
  theme,
  teams,
  loading = false,
  error = '',
  onRetry,
  myTeamId,
  resolveGroupName,
  initialExpandedTeamId = '',
  onOpenMyTeam,
  onOpenPlayer,
  playerStatsById = {},
  playerCardThemesById = {},
}) {
  const isLeague = tournament.format === 'LIGA';
  const [searchQuery, setSearchQuery] = useState('');

  const dbTeamCount = tournament._count?.teams ?? teams.length;

  const filteredTeams = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return teams;
    return teams.filter((team) => {
      const teamName = (team.name || '').toLowerCase();
      const groupName = isLeague ? '' : (resolveGroupName(team.groupId) || '').toLowerCase();
      const captain = getTeamCaptainMember(team)?.user;
      const captainStr = captain
        ? `${captain.firstName || ''} ${captain.lastName || ''} ${captain.intraLogin || ''}`.toLowerCase()
        : '';
      return teamName.includes(q) || groupName.includes(q) || captainStr.includes(q);
    });
  }, [teams, searchQuery, resolveGroupName, isLeague]);

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#547792]">
            {isLeague ? 'Single League · All Participating Clubs' : 'Competing Clubs'}
          </p>
          <h3 className="mt-0.5 text-lg font-extrabold tracking-tight text-[#213448]">
            {isLeague
              ? `League Clubs (${dbTeamCount} / ${tournament.teamCount} slots)`
              : `Registered Clubs (${dbTeamCount} / ${tournament.teamCount} slots)`}
          </h3>
        </div>

        {teams.length > 0 && (
          <div className="w-full sm:w-64">
            <Input
              id="player-teams-search"
              label="Search clubs or captains"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Club name or captain..."
            />
          </div>
        )}
      </div>

      {/* Teams Loading / Error / Empty / Grid */}
      {loading ? (
        <div className="flex items-center justify-center gap-2.5 rounded-2xl border border-slate-200 bg-white p-8 text-sm font-semibold text-[#547792]">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#94B4C1] border-t-[#213448]" />
          Loading tournament clubs...
        </div>
      ) : error ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700"
        >
          <span>{error}</span>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="text-xs font-bold underline hover:text-red-900"
            >
              Retry
            </button>
          )}
        </div>
      ) : teams.length === 0 ? (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
          <div className={`px-5 py-4 text-white ${theme.groupHeaderBg}`}>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#94B4C1]">
              {isLeague ? 'Single League Roster' : 'Club Directory'}
            </p>
            <h4 className="mt-0.5 text-base font-extrabold">No Teams Added Yet</h4>
          </div>
          <div className="p-6 text-center">
            <p className="text-sm font-bold text-[#213448]">
              No clubs have been registered for this competition yet.
            </p>
            <p className="mx-auto mt-1.5 max-w-xl text-xs leading-relaxed text-[#547792]">
              Check back once campus BDS coordinators register teams for this tournament.
            </p>
          </div>
        </div>
      ) : filteredTeams.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-[#547792]">
          No loaded clubs match &ldquo;{searchQuery.trim()}&rdquo;.
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filteredTeams.map((team) => {
            const captain = getTeamCaptainMember(team);
            const groupName = isLeague ? null : (team.group?.name || resolveGroupName(team.groupId));
            const members = team.members || [];
            const rosterCount = team.rosterCount ?? members.length;
            const maxPlayers = team.maxPlayersPerTeam || tournament.maxPlayersPerTeam || 10;
            const minPlayers = team.minPlayersPerTeam || tournament.minPlayersPerTeam || 5;
            const isReady = rosterCount >= minPlayers;
            const fillPct = Math.min(100, Math.round((rosterCount / maxPlayers) * 100));
            const isMine = myTeamId && team.id === myTeamId;

            return (
              <article
                key={team.id}
                className={`flex min-w-0 flex-col justify-between rounded-2xl border bg-white p-5 transition ${isMine
                  ? 'border-[#213448] ring-2 ring-[#94B4C1]/35'
                  : 'border-slate-200/80 hover:border-[#94B4C1]'
                  }`}
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <TeamCrest team={team} size="md" />
                      <div className="min-w-0">
                        <h4 className="break-words text-base font-bold tracking-tight text-[#213448]">
                          {team.name}
                        </h4>
                        <p className="mt-0.5 text-xs text-[#547792]">
                          {isLeague ? 'League' : groupName || 'Club'} · {rosterCount}/{maxPlayers} players
                          {isMine ? ' · My Club' : ''}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${isReady
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : 'border-slate-200 bg-[#F7F9FB] text-[#547792]'
                        }`}
                    >
                      {isReady ? 'Ready' : 'Building'}
                    </span>
                  </div>

                  {/* Captain */}
                  <div>
                    <p className="mb-1.5 text-xs font-medium text-[#547792]">Captain</p>
                    {captain?.user ? (
                      <FootballPlayerCard
                        variant="compact"
                        theme={
                          captain.user.id ? playerCardThemesById[captain.user.id] || 'elite' : 'elite'
                        }
                        player={captain.user}
                        role="CAPTAIN"
                        team={team}
                        stats={captain.user.id ? playerStatsById[captain.user.id] || null : null}
                        onClick={() =>
                          onOpenPlayer({
                            user: captain.user,
                            role: 'CAPTAIN',
                            team,
                            teamName: team.name,
                            groupName,
                            joinedAt: captain.joinedAt,
                            stats: captain.user.id ? playerStatsById[captain.user.id] || null : null,
                            cardTheme: captain.user.id
                              ? playerCardThemesById[captain.user.id] || 'elite'
                              : 'elite',
                          })
                        }
                      />
                    ) : (
                      <p className="rounded-xl bg-[#F7F9FB] px-3 py-2 text-xs text-[#547792]">
                        No captain assigned
                      </p>
                    )}
                  </div>
                </div>

                {isMine && (
                  <div className="mt-4 border-t border-slate-100 pt-3">
                    <button
                      type="button"
                      onClick={onOpenMyTeam}
                      className="flex min-h-[36px] w-full cursor-pointer items-center justify-center rounded-xl bg-[#213448] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#2c445e]"
                    >
                      Go to My Team &rarr;
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
