import { useMemo, useState } from 'react';
import { PlayerAvatar } from '../TournamentVisuals';

/**
 * Reusable searchable player selector displaying avatars, names, Intra logins,
 * current team, and membership role without ever exposing internal UUIDs.
 */
export function PlayerSelect({
  id = 'player-select',
  label = 'Select Player',
  helperText = '',
  placeholder = 'Search by player name or 42 Intra login...',
  players = [],
  value = '',
  onChange,
  loading = false,
  error = '',
  onRetry = null,
  emptyTitle = 'No eligible players available',
  emptyDescription = '',
  disabled = false,
}) {
  const [query, setQuery] = useState('');

  const selectedPlayer = useMemo(
    () => players.find((p) => p.id === value) || null,
    [players, value]
  );

  const filteredPlayers = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return players;
    return players.filter((player) => {
      const fullName = `${player.firstName || ''} ${player.lastName || ''}`.toLowerCase();
      const login = (player.intraLogin || '').toLowerCase();
      const email = (player.email || '').toLowerCase();
      const team = (player.currentTeamName || '').toLowerCase();
      return (
        fullName.includes(q) ||
        login.includes(q) ||
        email.includes(q) ||
        team.includes(q)
      );
    });
  }, [players, query]);

  const eligibleCount = useMemo(
    () => players.filter((p) => !p.disabled).length,
    [players]
  );

  function handleSelect(player) {
    if (disabled || player.disabled) return;
    if (typeof onChange === 'function') {
      onChange(player.id, player);
    }
  }

  function handleClear() {
    if (disabled) return;
    if (typeof onChange === 'function') {
      onChange('', null);
    }
  }

  return (
    <div className="min-w-0 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={`${id}-search`} className="block text-xs font-semibold tracking-wide text-[#213448]">
          {label}
          {!loading && players.length > 0 && (
            <span className="ml-1.5 font-normal text-[#547792]">
              ({eligibleCount} eligible)
            </span>
          )}
        </label>
        {selectedPlayer && !disabled && (
          <button
            type="button"
            onClick={handleClear}
            className="text-xs font-semibold text-[#547792] underline decoration-[#94B4C1] underline-offset-2 transition hover:text-[#213448]"
          >
            Clear selection
          </button>
        )}
      </div>

      {helperText && <p className="text-xs leading-relaxed text-[#547792]">{helperText}</p>}

      {/* Selected Player Summary Card */}
      {selectedPlayer && (
        <div className="flex items-center justify-between gap-3 rounded-xl border-2 border-[#213448] bg-[#EAE0CF]/35 p-3">
          <div className="flex min-w-0 items-center gap-3">
            <PlayerAvatar player={selectedPlayer} size="sm" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <p className="truncate text-sm font-extrabold text-[#213448]">
                  {`${selectedPlayer.firstName || ''} ${selectedPlayer.lastName || ''}`.trim() ||
                    selectedPlayer.intraLogin ||
                    'Selected Player'}
                </p>
                <span className="rounded-full bg-[#213448] px-2 py-0.5 text-[10px] font-bold text-[#EAE0CF]">
                  Selected
                </span>
              </div>
              <p className="truncate text-xs text-[#547792]">
                {selectedPlayer.intraLogin ? `@${selectedPlayer.intraLogin}` : selectedPlayer.email || ''}
                {selectedPlayer.currentTeamName ? ` · ${selectedPlayer.currentTeamName}` : ''}
                {selectedPlayer.teamRole ? ` (${selectedPlayer.teamRole})` : ''}
              </p>
            </div>
          </div>

          {!disabled && (
            <button
              type="button"
              onClick={handleClear}
              aria-label="Clear selected player"
              className="shrink-0 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#213448] transition hover:border-[#547792]"
            >
              Change
            </button>
          )}
        </div>
      )}

      {/* Search Input */}
      {players.length > 0 && !loading && (
        <div className="relative">
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#547792]"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <circle cx="11" cy="11" r="7" />
            <path strokeLinecap="round" d="M20 20l-3.5-3.5" />
          </svg>
          <input
            id={`${id}-search`}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={placeholder}
            disabled={disabled}
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-[#213448] placeholder:text-slate-400 transition focus:border-[#213448] focus:outline-none focus:ring-3 focus:ring-[#94B4C1]/35 disabled:bg-slate-50"
          />
        </div>
      )}

      {/* Loading State */}
      {loading && (
        <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-5 text-xs font-semibold text-[#547792]">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#94B4C1] border-t-[#213448]" />
          Loading eligible players...
        </div>
      )}

      {/* Error State */}
      {!loading && error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700"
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
      )}

      {/* Empty State */}
      {!loading && !error && players.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/80 p-4 text-center">
          <p className="text-xs font-bold text-[#213448]">{emptyTitle}</p>
          {emptyDescription && (
            <p className="mt-1 text-xs leading-relaxed text-[#547792]">{emptyDescription}</p>
          )}
        </div>
      )}

      {/* Searchable Player Cards List */}
      {!loading && !error && players.length > 0 && (
        <div
          role="listbox"
          aria-label={label}
          className="max-h-64 space-y-1.5 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50/60 p-2"
        >
          {filteredPlayers.length === 0 ? (
            <p className="py-5 text-center text-xs text-[#547792]">
              No players match &ldquo;{query.trim()}&rdquo;.
            </p>
          ) : (
            filteredPlayers.map((player) => {
              const isSelected = player.id === value;
              const isUnavailable = Boolean(player.disabled);
              const fullName =
                `${player.firstName || ''} ${player.lastName || ''}`.trim() ||
                player.intraLogin ||
                'Unnamed Player';

              return (
                <button
                  key={player.id}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  disabled={disabled || isUnavailable}
                  onClick={() => handleSelect(player)}
                  className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3 py-2.5 text-left transition ${
                    isSelected
                      ? 'border-[#213448] bg-[#EAE0CF]/50 shadow-2xs'
                      : isUnavailable
                        ? 'cursor-not-allowed border-slate-200/70 bg-slate-100/80 opacity-65'
                        : 'border-slate-200 bg-white hover:border-[#547792] hover:bg-white'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <PlayerAvatar player={player} size="sm" />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="truncate text-sm font-bold text-[#213448]">{fullName}</p>
                        {player.teamRole && (
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              player.teamRole === 'CAPTAIN'
                                ? 'bg-[#213448] text-[#EAE0CF]'
                                : 'bg-slate-100 text-[#547792]'
                            }`}
                          >
                            {player.teamRole}
                          </span>
                        )}
                      </div>
                      <p className="truncate text-xs text-[#547792]">
                        {player.intraLogin ? `@${player.intraLogin}` : player.email || '42 Student'}
                        {player.currentTeamName ? ` · ${player.currentTeamName}` : ' · Free Agent'}
                      </p>
                    </div>
                  </div>

                  <div className="shrink-0">
                    {isSelected ? (
                      <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#213448] text-xs font-bold text-[#EAE0CF]">
                        &#10003;
                      </span>
                    ) : isUnavailable ? (
                      <span className="rounded-md bg-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                        {player.disabledReason || 'Unavailable'}
                      </span>
                    ) : (
                      <span className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-[#547792]">
                        Select
                      </span>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
