import { useMemo, useState } from 'react';
import { TeamCrest } from '../TournamentVisuals';

/**
 * Reusable searchable club/team selector displaying club crest, name, group,
 * captain name, and squad capacity instead of raw UUIDs.
 */
export function TeamSelect({
  id = 'team-select',
  label = 'Select Club',
  placeholder = 'Search clubs by name...',
  teams = [],
  value = '',
  onChange,
  resolveGroupName = null,
  excludeTeamId = '',
  disableAssignedToGroup = false,
  hideGroupLabels = false,
  loading = false,
  error = '',
  emptyMessage = 'No clubs available in this tournament yet.',
  allowClear = false,
  disabled = false,
}) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);

  const normalizedTeams = useMemo(() => {
    return (teams || [])
      .filter((team) => !excludeTeamId || team.id !== excludeTeamId)
      .map((team) => {
        const groupName =
          typeof resolveGroupName === 'function' ? resolveGroupName(team.groupId) : null;
        const captain = (team.members || []).find((m) => m.role === 'CAPTAIN')?.user || null;
        const count = team.rosterCount ?? team.members?.length ?? 0;
        const isAssigned = Boolean(team.groupId);
        const isDisabled = disableAssignedToGroup && isAssigned;

        return {
          ...team,
          groupName,
          captain,
          count,
          isDisabled,
          disabledReason: isDisabled
            ? groupName
              ? `In ${groupName}`
              : 'Already in a group'
            : null,
        };
      });
  }, [teams, excludeTeamId, resolveGroupName, disableAssignedToGroup]);

  const selectedTeam = useMemo(
    () => normalizedTeams.find((t) => t.id === value) || null,
    [normalizedTeams, value]
  );

  const filteredTeams = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return normalizedTeams;
    return normalizedTeams.filter((team) => {
      const name = (team.name || '').toLowerCase();
      const group = (team.groupName || '').toLowerCase();
      const captainName = team.captain
        ? `${team.captain.firstName || ''} ${team.captain.lastName || ''} ${team.captain.intraLogin || ''}`.toLowerCase()
        : '';
      return name.includes(q) || group.includes(q) || captainName.includes(q);
    });
  }, [normalizedTeams, query]);

  const availableCount = normalizedTeams.filter((t) => !t.isDisabled).length;

  function handleSelect(team) {
    if (disabled || team.isDisabled) return;
    if (typeof onChange === 'function') {
      onChange(team.id, team);
    }
    setOpen(false);
    setQuery('');
  }

  function handleClear() {
    if (disabled) return;
    if (typeof onChange === 'function') {
      onChange('', null);
    }
  }

  return (
    <div className="min-w-0 space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={id} className="block text-xs font-semibold tracking-wide text-[#213448]">
          {label}
          {!loading && normalizedTeams.length > 0 && (
            <span className="ml-1.5 font-normal text-[#547792]">
              ({availableCount} available)
            </span>
          )}
        </label>
        {allowClear && selectedTeam && !disabled && (
          <button
            type="button"
            onClick={handleClear}
            className="text-[11px] font-semibold text-[#547792] underline hover:text-[#213448]"
          >
            Clear
          </button>
        )}
      </div>

      {loading ? (
        <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-[#547792]">
          <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#94B4C1] border-t-[#213448]" />
          Loading clubs...
        </div>
      ) : error ? (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          {error}
        </div>
      ) : normalizedTeams.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3.5 py-2.5 text-xs text-[#547792]">
          {emptyMessage}
        </div>
      ) : (
        <div className="relative">
          <button
            id={id}
            type="button"
            disabled={disabled}
            aria-haspopup="listbox"
            aria-expanded={open}
            onClick={() => setOpen((prev) => !prev)}
            className="flex min-h-[44px] w-full items-center justify-between gap-2.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-left text-sm text-[#213448] transition hover:border-[#94B4C1] focus:border-[#213448] focus:outline-none focus:ring-3 focus:ring-[#94B4C1]/35 disabled:cursor-not-allowed disabled:bg-slate-50"
          >
            {selectedTeam ? (
              <div className="flex min-w-0 items-center gap-2.5">
                <TeamCrest team={selectedTeam} size="sm" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-[#213448]">{selectedTeam.name}</p>
                  <p className="truncate text-[11px] text-[#547792]">
                    {hideGroupLabels ? '' : `${selectedTeam.groupName || 'Unassigned Group'} · `}
                    {selectedTeam.count} player
                    {selectedTeam.count === 1 ? '' : 's'}
                  </p>
                </div>
              </div>
            ) : (
              <span className="truncate text-sm text-slate-400">Choose a club...</span>
            )}

            <svg
              aria-hidden="true"
              className={`h-4 w-4 shrink-0 text-[#547792] transition-transform ${open ? 'rotate-180' : ''}`}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 9l6 6 6-6" />
            </svg>
          </button>

          {open && (
            <div className="mt-1.5 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
              {normalizedTeams.length > 3 && (
                <div className="border-b border-slate-100 p-2">
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={placeholder}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-[#213448] placeholder:text-slate-400 focus:border-[#213448] focus:bg-white focus:outline-none"
                  />
                </div>
              )}

              <div role="listbox" aria-label={label} className="max-h-56 divide-y divide-slate-100 overflow-y-auto">
                {filteredTeams.length === 0 ? (
                  <p className="px-3 py-4 text-center text-xs text-[#547792]">
                    No clubs match &ldquo;{query.trim()}&rdquo;.
                  </p>
                ) : (
                  filteredTeams.map((team) => {
                    const isSelected = team.id === value;
                    return (
                      <button
                        key={team.id}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        disabled={team.isDisabled}
                        onClick={() => handleSelect(team)}
                        className={`flex w-full items-center justify-between gap-2.5 px-3 py-2.5 text-left transition ${
                          isSelected
                            ? 'bg-[#EAE0CF]/45'
                            : team.isDisabled
                              ? 'cursor-not-allowed bg-slate-50 opacity-60'
                              : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <TeamCrest team={team} size="sm" />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-[#213448]">{team.name}</p>
                            <p className="truncate text-[11px] text-[#547792]">
                              {team.captain
                                ? `Captain: ${team.captain.firstName} ${team.captain.lastName}`
                                : 'No captain'}{' '}
                              · {team.count} player{team.count === 1 ? '' : 's'}
                            </p>
                          </div>
                        </div>

                        <div className="shrink-0">
                          {team.isDisabled ? (
                            <span className="rounded-md bg-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                              {team.disabledReason}
                            </span>
                          ) : isSelected ? (
                            <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#213448] text-[10px] font-bold text-[#EAE0CF]">
                              &#10003;
                            </span>
                          ) : !hideGroupLabels ? (
                            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-[#547792]">
                              {team.groupName || 'Unassigned'}
                            </span>
                          ) : null}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
