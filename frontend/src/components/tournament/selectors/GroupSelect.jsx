import { useMemo, useState } from 'react';

/**
 * Reusable searchable group selector displaying human-readable group names
 * and club counts instead of raw UUIDs.
 */
export function GroupSelect({
  id = 'group-select',
  label = 'Select Group',
  placeholder = 'Search groups by name...',
  groups = [],
  value = '',
  onChange,
  optional = false,
  loading = false,
  error = '',
  emptyMessage = 'No groups created in this tournament yet. Create a group first.',
  disabled = false,
}) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);

  const selectedGroup = useMemo(
    () => (groups || []).find((g) => g.id === value) || null,
    [groups, value]
  );

  const filteredGroups = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return groups || [];
    return (groups || []).filter((g) => (g.name || '').toLowerCase().includes(q));
  }, [groups, query]);

  function handleSelect(group) {
    if (disabled) return;
    if (typeof onChange === 'function') {
      onChange(group ? group.id : '', group || null);
    }
    setOpen(false);
    setQuery('');
  }

  return (
    <div className="min-w-0 space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={id} className="block text-xs font-semibold tracking-wide text-[#213448]">
          {label}
          {!loading && groups.length > 0 && (
            <span className="ml-1.5 font-normal text-[#547792]">({groups.length})</span>
          )}
        </label>
        {selectedGroup && !disabled && (
          <button
            type="button"
            onClick={() => handleSelect(null)}
            className="text-[11px] font-semibold text-[#547792] underline hover:text-[#213448]"
          >
            Clear
          </button>
        )}
      </div>

      {loading ? (
        <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-[#547792]">
          <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#94B4C1] border-t-[#213448]" />
          Loading groups...
        </div>
      ) : error ? (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          {error}
        </div>
      ) : groups.length === 0 ? (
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
            className="flex min-h-[44px] w-full items-center justify-between gap-2.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-left text-sm text-[#213448] transition hover:border-[#94B4C1] focus:border-[#213448] focus:outline-none focus:ring-3 focus:ring-[#94B4C1]/35 disabled:cursor-not-allowed disabled:bg-slate-50"
          >
            {selectedGroup ? (
              <div className="flex min-w-0 items-center gap-2">
                <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#213448] text-[11px] font-extrabold text-[#EAE0CF]">
                  {(selectedGroup.name || 'G').slice(-1).toUpperCase()}
                </span>
                <span className="truncate font-bold text-[#213448]">{selectedGroup.name}</span>
                <span className="shrink-0 text-xs text-[#547792]">
                  ({selectedGroup.teams?.length || 0} clubs)
                </span>
              </div>
            ) : (
              <span className="truncate text-sm text-slate-400">
                {optional ? 'No group (optional)...' : 'Choose a group...'}
              </span>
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
              {groups.length > 3 && (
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

              <div role="listbox" aria-label={label} className="max-h-52 divide-y divide-slate-100 overflow-y-auto">
                {optional && (
                  <button
                    type="button"
                    role="option"
                    aria-selected={!value}
                    onClick={() => handleSelect(null)}
                    className={`flex w-full items-center justify-between px-3 py-2.5 text-left text-xs font-semibold transition ${
                      !value ? 'bg-[#EAE0CF]/40 text-[#213448]' : 'text-[#547792] hover:bg-slate-50'
                    }`}
                  >
                    <span>None (No Group)</span>
                    {!value && <span className="font-bold text-[#213448]">&#10003;</span>}
                  </button>
                )}

                {filteredGroups.length === 0 ? (
                  <p className="px-3 py-4 text-center text-xs text-[#547792]">
                    No groups match &ldquo;{query.trim()}&rdquo;.
                  </p>
                ) : (
                  filteredGroups.map((group) => {
                    const isSelected = group.id === value;
                    const teamCount = group.teams?.length || 0;
                    return (
                      <button
                        key={group.id}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => handleSelect(group)}
                        className={`flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left transition ${
                          isSelected ? 'bg-[#EAE0CF]/45' : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-[#213448]">{group.name}</p>
                          <p className="text-[11px] text-[#547792]">
                            {teamCount} {teamCount === 1 ? 'club' : 'clubs'} assigned
                          </p>
                        </div>
                        {isSelected && (
                          <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#213448] text-[10px] font-bold text-[#EAE0CF]">
                            &#10003;
                          </span>
                        )}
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
