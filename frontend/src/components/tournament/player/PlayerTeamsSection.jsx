import { useMemo, useState } from 'react';
import { Input } from '../../Input';
import { PlayerAvatar, TeamCrest } from '../TournamentVisuals';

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
}) {
  const isLeague = tournament.format === 'LIGA';
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedTeamId, setExpandedTeamId] = useState(initialExpandedTeamId);

  const dbTeamCount = tournament._count?.teams ?? teams.length;

  const filteredTeams = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return teams;
    return teams.filter((team) => {
      const teamName = (team.name || '').toLowerCase();
      const groupName = isLeague ? '' : (resolveGroupName(team.groupId) || '').toLowerCase();
      const memberHit = (team.members || []).some((m) => {
        const u = m.user;
        const full = `${u?.firstName || ''} ${u?.lastName || ''} ${u?.intraLogin || ''}`.toLowerCase();
        return full.includes(q);
      });
      return teamName.includes(q) || groupName.includes(q) || memberHit;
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
              label="Search clubs or players"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Club name or @intra..."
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
            const isExpanded = expandedTeamId === team.id;

            return (
              <article
                key={team.id}
                className={`flex flex-col justify-between overflow-hidden rounded-2xl border bg-white shadow-2xs transition ${
                  isMine
                    ? 'border-[#213448] ring-2 ring-[#94B4C1]/50'
                    : 'border-slate-200 hover:border-[#547792] hover:shadow-md'
                }`}
              >
                {/* Club Dark Navy Banner */}
                <div className={`relative px-5 pb-4 pt-4 text-white ${theme.heroBg}`}>
                  <div className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${theme.heroAccentBar}`} />
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <TeamCrest team={team} size="md" />
                      <div className="min-w-0">
                        <h4 className="break-words text-base font-extrabold tracking-tight text-white">
                          {team.name}
                        </h4>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          {isLeague ? (
                            <span className="rounded bg-white/15 px-2 py-0.5 text-[10px] font-bold text-[#EAE0CF]">
                              Single League
                            </span>
                          ) : (
                            groupName && (
                              <span className="rounded bg-white/15 px-2 py-0.5 text-[10px] font-bold text-[#EAE0CF]">
                                {groupName}
                              </span>
                            )
                          )}
                          {isMine && (
                            <span className="rounded bg-[#EAE0CF] px-2 py-0.5 text-[10px] font-extrabold uppercase text-[#213448]">
                              My Club
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <span
                      className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                        isReady
                          ? 'border-emerald-300/60 bg-emerald-500/20 text-emerald-100'
                          : 'border-[#EAE0CF]/40 bg-white/10 text-[#EAE0CF]'
                      }`}
                    >
                      {isReady ? 'Ready' : 'Building'}
                    </span>
                  </div>
                </div>

                {/* Club Body */}
                <div className="flex flex-1 flex-col justify-between p-5">
                  <div className="space-y-4">
                    {/* Squad Capacity */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[#547792]">Squad Size</span>
                        <span className="font-extrabold text-[#213448]">
                          {rosterCount} / {maxPlayers} players
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full ${theme.progressFill}`}
                          style={{ width: `${fillPct}%` }}
                        />
                      </div>
                    </div>

                    {/* Captain Card */}
                    <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#547792]">
                        Team Captain
                      </p>
                      {captain?.user ? (
                        <button
                          type="button"
                          onClick={() =>
                            onOpenPlayer({
                              user: captain.user,
                              role: 'CAPTAIN',
                              teamName: team.name,
                              groupName,
                              joinedAt: captain.joinedAt,
                            })
                          }
                          className="mt-2 flex w-full items-center gap-2.5 text-left transition hover:opacity-85"
                        >
                          <PlayerAvatar player={captain.user} size="sm" />
                          <div className="min-w-0">
                            <p className="truncate text-xs font-bold text-[#213448]">
                              {captain.user.firstName} {captain.user.lastName}
                            </p>
                            <p className="truncate font-mono text-[11px] text-[#547792]">
                              {captain.user.intraLogin ? `@${captain.user.intraLogin}` : ''}
                            </p>
                          </div>
                        </button>
                      ) : (
                        <p className="mt-1 text-xs text-[#547792]">Captain not yet assigned</p>
                      )}
                    </div>

                    {/* Squad Roster List (expandable) */}
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-[#547792]">
                          Squad ({members.length})
                        </p>
                        {members.length > 4 && (
                          <button
                            type="button"
                            onClick={() => setExpandedTeamId(isExpanded ? '' : team.id)}
                            className="text-[11px] font-bold text-[#547792] underline hover:text-[#213448]"
                          >
                            {isExpanded ? 'Show less' : `View all ${members.length}`}
                          </button>
                        )}
                      </div>

                      {members.length === 0 ? (
                        <p className="mt-1.5 text-xs text-[#547792]">No players on roster yet.</p>
                      ) : (
                        <div className="mt-2 space-y-1.5">
                          {(isExpanded ? members : members.slice(0, 4)).map((member) => {
                            const p = member.user;
                            return (
                              <button
                                key={member.id || member.userId}
                                type="button"
                                onClick={() =>
                                  onOpenPlayer({
                                    user: p,
                                    role: member.role,
                                    teamName: team.name,
                                    groupName,
                                    joinedAt: member.joinedAt,
                                  })
                                }
                                className="flex w-full items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50/70 px-2.5 py-1.5 text-left transition hover:border-[#94B4C1] hover:bg-white"
                              >
                                <div className="flex min-w-0 items-center gap-2">
                                  <PlayerAvatar player={p} size="xs" />
                                  <div className="min-w-0">
                                    <p className="truncate text-xs font-bold text-[#213448]">
                                      {p
                                        ? `${p.firstName || ''} ${p.lastName || ''}`.trim() ||
                                          p.intraLogin ||
                                          'Player'
                                        : 'Player'}
                                    </p>
                                    {p?.intraLogin && (
                                      <p className="truncate font-mono text-[10px] text-[#547792]">
                                        @{p.intraLogin}
                                      </p>
                                    )}
                                  </div>
                                </div>
                                <span
                                  className={`shrink-0 rounded-full px-2 py-0.5 text-[9px] font-bold ${
                                    member.role === 'CAPTAIN'
                                      ? 'bg-[#213448] text-[#EAE0CF]'
                                      : 'bg-slate-200/70 text-[#547792]'
                                  }`}
                                >
                                  {member.role}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>

                  {isMine && (
                    <div className="mt-4 border-t border-slate-100 pt-3">
                      <button
                        type="button"
                        onClick={onOpenMyTeam}
                        className="flex min-h-[38px] w-full items-center justify-center rounded-lg bg-[#213448] px-3 py-2 text-xs font-bold text-[#EAE0CF] transition hover:bg-[#547792]"
                      >
                        Go to My Team &rarr;
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
