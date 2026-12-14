import { useMemo, useState } from 'react';
import { TeamCrest } from '../TournamentVisuals';

function getTeamCaptainMember(team) {
  return (team?.members || []).find((m) => m.role === 'CAPTAIN') || null;
}

export function PlayerGroupsSection({
  tournament,
  teams = [],
  groups = [],
  loading = false,
  error = '',
  onRetry,
  myTeamId,
  onInspectTeam,
  onOpenPlayer,
}) {
  const [selectedGroupId, setSelectedGroupId] = useState('ALL');
  const [collapsedIds, setCollapsedIds] = useState(() => new Set());

  const sortedGroups = useMemo(
    () =>
      [...(groups || [])].sort((a, b) =>
        (a?.name || '').localeCompare(b?.name || '', undefined, { numeric: true })
      ),
    [groups]
  );

  const visibleGroups =
    selectedGroupId === 'ALL'
      ? sortedGroups
      : sortedGroups.filter((g) => g.id === selectedGroupId);

  function toggleExpand(groupId) {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(groupId)) next.delete(groupId);
      else next.add(groupId);
      return next;
    });
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-2 rounded-2xl border border-slate-200/80 bg-white px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-lg font-bold tracking-tight text-[#213448]">
            Competition Groups ({groups.length}
            {tournament.groupCount ? ` / ${tournament.groupCount}` : ''})
          </h3>
          <p className="mt-0.5 text-xs text-[#547792]">
            All groups and assigned clubs in {tournament.name}.
          </p>
        </div>

        {tournament.qualifiersCount > 0 && (
          <span className="w-fit rounded-full border border-slate-200 bg-[#F7F9FB] px-3 py-1 text-xs font-semibold text-[#213448]">
            Top {tournament.qualifiersCount} advance to Knockouts
          </span>
        )}
      </div>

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

      {loading ? (
        <div className="flex items-center justify-center gap-2.5 rounded-2xl border border-slate-200/80 bg-white p-8 text-sm font-medium text-[#547792]">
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
            <button type="button" onClick={onRetry} className="text-xs font-bold underline hover:text-red-900">
              Retry
            </button>
          )}
        </div>
      ) : visibleGroups.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <p className="text-sm font-bold text-[#213448]">No groups configured yet</p>
          <p className="mx-auto mt-1.5 max-w-xl text-xs leading-relaxed text-[#547792]">
            Groups and their assigned teams will appear here once configured by the tournament organizer.
          </p>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {visibleGroups.map((group) => {
            const assignedTeams = (group.teams || [])
              .map((gt) => teams.find((t) => t.id === gt.id) || gt)
              .filter((team) => team.groupId === undefined || team.groupId === group.id);
            const isExpanded = !collapsedIds.has(group.id);

            return (
              <section
                key={group.id}
                className="min-w-0 overflow-hidden rounded-2xl border border-slate-200/80 bg-white"
              >
                <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5">
                  <h4 className="truncate text-base font-bold tracking-tight text-[#213448]">
                    {group.name}
                  </h4>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="rounded-full border border-slate-200 bg-[#F7F9FB] px-2.5 py-0.5 text-[11px] font-semibold text-[#213448]">
                      {assignedTeams.length} {assignedTeams.length === 1 ? 'Club' : 'Clubs'}
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleExpand(group.id)}
                      aria-expanded={isExpanded}
                      className="cursor-pointer rounded-lg px-2 py-1 text-xs font-medium text-[#547792] transition hover:bg-slate-100 hover:text-[#213448]"
                    >
                      {isExpanded ? 'Collapse' : 'Expand'}
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="p-4">
                    {assignedTeams.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-slate-200 bg-[#F7F9FB] p-5 text-center text-xs text-[#547792]">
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
                              className={`flex flex-wrap items-center justify-between gap-3 rounded-lg px-2 py-3 ${
                                isMine ? 'bg-[#EAE0CF]/30' : ''
                              }`}
                            >
                              <div className="flex min-w-0 items-center gap-3">
                                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-slate-100 text-xs font-bold text-[#213448]">
                                  {idx + 1}
                                </span>
                                <TeamCrest team={team} size="sm" />
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => onInspectTeam(team.id)}
                                      className="cursor-pointer truncate text-left text-sm font-semibold text-[#213448] hover:text-[#547792]"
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
                                      className="cursor-pointer truncate text-xs text-[#547792] hover:text-[#213448]"
                                    >
                                      Captain: {captain.user.firstName} {captain.user.lastName}
                                    </button>
                                  ) : (
                                    <p className="text-xs text-[#547792]">Captain unassigned</p>
                                  )}
                                </div>
                              </div>

                              <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-[#213448]">
                                {count}/{maxPlayers}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
