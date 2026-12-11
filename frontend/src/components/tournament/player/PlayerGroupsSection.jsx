import { GroupStandingsSection } from '../GroupStandingsSection';
import { LeagueStandingsCard } from '../LeagueStandingsCard';
import { PlayerAvatar, TeamCrest } from '../TournamentVisuals';

function getTeamCaptainMember(team) {
  return (team?.members || []).find((m) => m.role === 'CAPTAIN') || null;
}

export function PlayerGroupsSection({
  tournament,
  theme,
  teams = [],
  groups = [],
  matches = [],
  loading = false,
  error = '',
  onRetry,
  myTeamId,
  onInspectTeam,
  onOpenPlayer,
}) {
  const isLeagueOnly = tournament.format === 'LIGA';

  // For League (LIGA) tournaments: display the single League + Leaderboard instead of multiple group cards
  if (isLeagueOnly) {
    return (
      <div className="space-y-6">
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/80 px-5 py-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#547792]">
                Single League Competition
              </p>
              <h3 className="mt-0.5 text-lg font-extrabold tracking-tight text-[#213448]">
                {tournament.name} · Round-Robin League
              </h3>
            </div>
            <span className="rounded-full bg-[#213448] px-3 py-1 text-xs font-bold text-[#EAE0CF]">
              Team count: {teams.length} / {tournament.teamCount}
            </span>
          </div>

          <div className="p-5">
            {loading ? (
              <div className="flex items-center justify-center gap-2.5 p-6 text-xs font-semibold text-[#547792]">
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#94B4C1] border-t-[#213448]" />
                Loading league teams...
              </div>
            ) : error ? (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700"
              >
                <span>{error}</span>
                {onRetry && (
                  <button
                    type="button"
                    onClick={onRetry}
                    className="font-bold underline hover:text-red-900"
                  >
                    Retry
                  </button>
                )}
              </div>
            ) : teams.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-6 text-center">
                <p className="text-sm font-bold text-[#213448]">No teams added yet.</p>
                <p className="mx-auto mt-1 max-w-lg text-xs leading-relaxed text-[#547792]">
                  All clubs registered for <strong>{tournament.name}</strong> compete together in
                  this single league division without separate groups.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {teams.map((team, idx) => {
                  const captain = getTeamCaptainMember(team);
                  const members = team.members || [];
                  const count = team.rosterCount ?? members.length;
                  const maxPlayers = tournament.maxPlayersPerTeam || 10;
                  const isMine = myTeamId && team.id === myTeamId;

                  return (
                    <div
                      key={team.id}
                      className={`space-y-2 rounded-lg px-2 py-3 ${isMine ? 'bg-[#EAE0CF]/30' : ''}`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#213448] text-xs font-extrabold text-[#EAE0CF]">
                            {idx + 1}
                          </span>
                          <TeamCrest team={team} size="sm" />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => onInspectTeam(team.id)}
                                className="truncate text-left text-sm font-bold text-[#213448] hover:text-[#547792]"
                              >
                                {team.name}
                              </button>
                              {isMine && (
                                <span className="rounded bg-[#213448] px-1.5 py-0.5 text-[9px] font-bold uppercase text-[#EAE0CF]">
                                  My Club
                                </span>
                              )}
                            </div>
                            {captain?.user ? (
                              <button
                                type="button"
                                onClick={() =>
                                  onOpenPlayer({
                                    user: captain.user,
                                    role: 'CAPTAIN',
                                    teamName: team.name,
                                    joinedAt: captain.joinedAt,
                                  })
                                }
                                className="truncate text-[11px] text-[#547792] hover:text-[#213448]"
                              >
                                Captain: {captain.user.firstName} {captain.user.lastName}
                              </button>
                            ) : (
                              <p className="text-[11px] text-[#547792]">Captain not yet assigned</p>
                            )}
                          </div>
                        </div>

                        <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-[#213448]">
                          {count}/{maxPlayers} squad
                        </span>
                      </div>

                      {members.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 sm:pl-9">
                          {members.slice(0, 6).map((member) => {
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
                                    joinedAt: member.joinedAt,
                                  })
                                }
                                className="inline-flex max-w-full items-center gap-1 rounded-full border border-slate-200 bg-white py-0.5 pl-0.5 pr-2 text-[10px] font-semibold text-[#213448] transition hover:border-[#547792]"
                              >
                                <PlayerAvatar player={p} size="xs" />
                                <span className="truncate">
                                  {p?.intraLogin
                                    ? `@${p.intraLogin}`
                                    : `${p?.firstName || ''} ${p?.lastName || ''}`.trim() ||
                                      'Player'}
                                </span>
                              </button>
                            );
                          })}
                          {members.length > 6 && (
                            <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-[#547792]">
                              +{members.length - 6} more
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        <LeagueStandingsCard
          tournament={tournament}
          theme={theme}
          teams={teams}
          matches={matches}
          loading={loading}
          error={error}
          onRetry={onRetry}
          myTeamId={myTeamId}
          onSelectTeam={onInspectTeam}
          highlightTopThree
        />
      </div>
    );
  }

  // Group-based (GROUPS) tournaments: display all real groups, their assigned teams, and squad players
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#547792]">
            Official Group Stage
          </p>
          <h3 className="mt-0.5 text-lg font-extrabold tracking-tight text-[#213448]">
            Competition Groups ({groups.length}
            {tournament.groupCount ? ` / ${tournament.groupCount}` : ''})
          </h3>
        </div>

        {tournament.qualifiersCount > 0 && (
          <span className="w-fit rounded-full border border-[#94B4C1]/60 bg-[#EAE0CF]/50 px-3 py-1 text-xs font-bold text-[#213448]">
            Top {tournament.qualifiersCount} advance to Knockouts
          </span>
        )}
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2.5 rounded-2xl border border-slate-200 bg-white p-8 text-sm font-semibold text-[#547792]">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#94B4C1] border-t-[#213448]" />
          Loading tournament groups...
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
      ) : groups.length === 0 ? (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
          <div className={`px-5 py-4 text-white ${theme.groupHeaderBg}`}>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#94B4C1]">
              Group Draw Status
            </p>
            <h4 className="mt-0.5 text-base font-extrabold">No Groups Configured Yet</h4>
          </div>
          <div className="p-6 text-center">
            <p className="text-sm font-bold text-[#213448]">
              No groups have been created for this tournament yet.
            </p>
            <p className="mx-auto mt-1.5 max-w-xl text-xs leading-relaxed text-[#547792]">
              Once the campus organizer completes group setup, all groups and their assigned teams
              will appear here automatically.
            </p>
          </div>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {groups.map((group) => {
            const assignedTeams = (group.teams || []).map((gt) => {
              const live = teams.find((t) => t.id === gt.id);
              return live ? { ...gt, ...live } : gt;
            });

            return (
              <section
                key={group.id}
                className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs"
              >
                <div
                  className={`flex items-center justify-between gap-3 px-5 py-3.5 text-white ${theme.groupHeaderBg}`}
                >
                  <div className="min-w-0">
                    <h4 className="truncate text-base font-extrabold tracking-tight">
                      {group.name}
                    </h4>
                    <p className="truncate text-[11px] text-[#94B4C1]">{tournament.name}</p>
                  </div>
                  <span className="shrink-0 rounded-full border border-white/25 bg-white/10 px-2.5 py-0.5 text-[11px] font-bold text-[#EAE0CF]">
                    {group.teamCount ?? assignedTeams.length}{' '}
                    {(group.teamCount ?? assignedTeams.length) === 1 ? 'Club' : 'Clubs'}
                  </span>
                </div>

                <div className="p-4">
                  {assignedTeams.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-5 text-center text-xs text-[#547792]">
                      No clubs assigned to {group.name} yet.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {assignedTeams.map((team, idx) => {
                        const captain = getTeamCaptainMember(team);
                        const members = team.members || [];
                        const count = team.rosterCount ?? members.length;
                        const maxPlayers = tournament.maxPlayersPerTeam || 10;
                        const isMine = myTeamId && team.id === myTeamId;

                        return (
                          <div
                            key={team.id}
                            className={`space-y-2 rounded-lg px-2 py-3 ${
                              isMine ? 'bg-[#EAE0CF]/30' : ''
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <div className="flex min-w-0 items-center gap-3">
                                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#213448] text-xs font-extrabold text-[#EAE0CF]">
                                  {idx + 1}
                                </span>
                                <TeamCrest team={team} size="sm" />
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => onInspectTeam(team.id)}
                                      className="truncate text-left text-sm font-bold text-[#213448] hover:text-[#547792]"
                                    >
                                      {team.name}
                                    </button>
                                    {isMine && (
                                      <span className="rounded bg-[#213448] px-1.5 py-0.5 text-[9px] font-bold uppercase text-[#EAE0CF]">
                                        My Club
                                      </span>
                                    )}
                                  </div>
                                  {captain?.user ? (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onOpenPlayer({
                                          user: captain.user,
                                          role: 'CAPTAIN',
                                          teamName: team.name,
                                          groupName: group.name,
                                          joinedAt: captain.joinedAt,
                                        })
                                      }
                                      className="truncate text-[11px] text-[#547792] hover:text-[#213448]"
                                    >
                                      Captain: {captain.user.firstName} {captain.user.lastName}
                                    </button>
                                  ) : (
                                    <p className="text-[11px] text-[#547792]">
                                      Captain not yet assigned
                                    </p>
                                  )}
                                </div>
                              </div>

                              <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-[#213448]">
                                {count}/{maxPlayers} squad
                              </span>
                            </div>

                            {members.length > 0 && (
                              <div className="flex flex-wrap gap-1.5 sm:pl-9">
                                {members.slice(0, 5).map((member) => {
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
                                          groupName: group.name,
                                          joinedAt: member.joinedAt,
                                        })
                                      }
                                      className="inline-flex max-w-full items-center gap-1 rounded-full border border-slate-200 bg-white py-0.5 pl-0.5 pr-2 text-[10px] font-semibold text-[#213448] transition hover:border-[#547792]"
                                    >
                                      <PlayerAvatar player={p} size="xs" />
                                      <span className="truncate">
                                        {p?.intraLogin
                                          ? `@${p.intraLogin}`
                                          : `${p?.firstName || ''} ${p?.lastName || ''}`.trim() ||
                                            'Player'}
                                      </span>
                                      {member.role === 'CAPTAIN' && (
                                        <span className="rounded bg-[#213448] px-1 text-[8px] font-bold text-[#EAE0CF]">
                                          C
                                        </span>
                                      )}
                                    </button>
                                  );
                                })}
                                {members.length > 5 && (
                                  <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-[#547792]">
                                    +{members.length - 5} more
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}
      {/* Per-Group Top 3 Podiums, Complete Standings & Group Match Classification Tables */}
      {groups.length > 0 && (
        <GroupStandingsSection
          tournament={tournament}
          theme={theme}
          groups={groups}
          teams={teams}
          matches={matches}
          myTeamId={myTeamId}
          loadingGroups={loading}
          groupsError={error}
          onRetryGroups={onRetry}
          onSelectTeam={onInspectTeam}
        />
      )}
    </div>
  );
}
