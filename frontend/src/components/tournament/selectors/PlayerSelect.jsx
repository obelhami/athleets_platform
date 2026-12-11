import { useMemo, useState } from 'react';
import { FootballPlayerCard } from '../FootballPlayerCard';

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
        <FootballPlayerCard
          variant="compact"
          player={selectedPlayer}
          role={selectedPlayer.teamRole || null}
          teamName={selectedPlayer.currentTeamName || ''}
          subtitle={selectedPlayer.currentTeamName ? '' : 'Free Agent'}
          selected
          badge={
            <span className="rounded-full bg-[#EAE0CF] px-2 py-0.5 text-[10px] font-extrabold text-[#213448]">
              Selected
            </span>
          }
          actions={
            !disabled ? (
              <button
                type="button"
                onClick={handleClear}
                aria-label="Clear selected player"
                className="shrink-0 rounded-lg border border-white/25 bg-white/10 px-2.5 py-1 text-xs font-semibold text-white transition hover:bg-white/20"
              >
                Change
              </button>
            ) : null
          }
        />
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
          className="max-h-72 space-y-2 overflow-y-auto rounded-xl border border-[#94B4C1]/40 bg-[#0f1c2b] p-2.5"
        >
          {filteredPlayers.length === 0 ? (
            <p className="py-5 text-center text-xs text-[#94B4C1]">
              No players match &ldquo;{query.trim()}&rdquo;.
            </p>
          ) : (
            filteredPlayers.map((player) => {
              const isSelected = player.id === value;
              const isUnavailable = Boolean(player.disabled);

              return (
                <div
                  key={player.id}
                  role="option"
                  aria-selected={isSelected}
                >
                  <FootballPlayerCard
                    variant="compact"
                    player={player}
                    role={player.teamRole || null}
                    teamName={player.currentTeamName || ''}
                    subtitle={player.currentTeamName ? '' : 'Free Agent'}
                    selected={isSelected}
                    disabled={disabled || isUnavailable}
                    onClick={() => handleSelect(player)}
                    badge={
                      isSelected ? (
                        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#EAE0CF] text-xs font-black text-[#213448]">
                          &#10003;
                        </span>
                      ) : isUnavailable ? (
                        <span className="rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-[#94B4C1]">
                          {player.disabledReason || 'Unavailable'}
                        </span>
                      ) : (
                        <span className="rounded-lg border border-[#EAE0CF]/50 bg-white/10 px-2.5 py-1 text-[11px] font-bold text-[#EAE0CF]">
                          Select
                        </span>
                      )
                    }
                  />
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
