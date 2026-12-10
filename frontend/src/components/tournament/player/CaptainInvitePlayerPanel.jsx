import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getTeamEligiblePlayers } from '../../../services/auth';
import { Button } from '../../Button';
import { FootballPlayerCard } from '../FootballPlayerCard';

function formatPlayerName(player) {
  if (!player) return 'Player';
  const full = `${player.firstName || ''} ${player.lastName || ''}`.trim();
  return full || player.intraLogin || 'Player';
}

function scorePlayerMatch(player, normalizedQuery) {
  if (!normalizedQuery) return 1;
  const first = (player.firstName || '').trim().toLowerCase();
  const last = (player.lastName || '').trim().toLowerCase();
  const fullName = `${first} ${last}`.replace(/\s+/g, ' ').trim();
  const login = (player.intraLogin || '').trim().toLowerCase();

  // Rank exact/prefix matches above mid-word substring matches
  if (login === normalizedQuery || fullName === normalizedQuery) return 5;
  if (login.startsWith(normalizedQuery) || first.startsWith(normalizedQuery)) return 4;
  if (last.startsWith(normalizedQuery) || fullName.startsWith(normalizedQuery)) return 3;
  if (
    login.includes(normalizedQuery) ||
    first.includes(normalizedQuery) ||
    last.includes(normalizedQuery) ||
    fullName.includes(normalizedQuery)
  ) {
    return 2;
  }
  return 0;
}

function formatRemainingShort(remainingMs) {
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (n) => String(n).padStart(2, '0');
  if (days > 0) return `${days}d ${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`;
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

export function CaptainInvitePlayerPanel({
  tournament,
  myTeam,
  isCaptain = false,
  isMarketOpen = false,
  marketSession = null,
  marketRemainingMs = 0,
  loadingMarketStatus = false,
  onRefreshMarketStatus,
  teamInvites = [],
  sendingInvite = false,
  inviteError = '',
  inviteSuccess = '',
  onClearFeedback,
  onSendInvite,
  onOpenPlayer,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [eligiblePlayers, setEligiblePlayers] = useState([]);
  const [loadingPlayers, setLoadingPlayers] = useState(false);
  const [playersError, setPlayersError] = useState('');
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);

  const [searchInput, setSearchInput] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [selectedPlayer, setSelectedPlayer] = useState(null);

  const searchInputRef = useRef(null);
  const autocompleteRef = useRef(null);

  const tournamentId = tournament?.id;
  const teamId = myTeam?.id;
  const members = myTeam?.members || [];
  const rosterCount = myTeam?.rosterCount ?? members.length;
  const maxPlayers = myTeam?.maxPlayersPerTeam || tournament?.maxPlayersPerTeam || 10;
  const isSquadFull = rosterCount >= maxPlayers;

  const isAuthorizedCaptain = Boolean(isCaptain);
  const isTerminalStatus =
    tournament?.status === 'COMPLETED' || tournament?.status === 'CANCELLED';
  const isRegistrationOpen = tournament?.status === 'REGISTRATION';
  const canAddPlayer =
    isAuthorizedCaptain && !isTerminalStatus && (isRegistrationOpen || isMarketOpen);

  // Close recruitment drawer immediately if registration & market become closed (e.g., market expires)
  useEffect(() => {
    if (!canAddPlayer) {
      setIsOpen(false);
      setDropdownOpen(false);
      setSelectedPlayer(null);
    }
  }, [canAddPlayer]);

  // Reset local search state when switching tournament or team
  useEffect(() => {
    setEligiblePlayers([]);
    setHasLoadedOnce(false);
    setPlayersError('');
    setSearchInput('');
    setDropdownOpen(false);
    setHighlightedIndex(-1);
    setSelectedPlayer(null);
    setIsOpen(false);
  }, [tournamentId, teamId]);

  const loadEligiblePlayers = useCallback(async () => {
    if (!tournamentId || !teamId) return;
    setLoadingPlayers(true);
    setPlayersError('');
    try {
      const data = await getTeamEligiblePlayers(tournamentId, teamId);
      setEligiblePlayers(Array.isArray(data?.players) ? data.players : []);
      setHasLoadedOnce(true);
    } catch (err) {
      setPlayersError(err.message || 'Unable to load eligible players.');
    } finally {
      setLoadingPlayers(false);
    }
  }, [tournamentId, teamId]);

  // Fetch once when opening Invite Player (never re-fetch per keystroke)
  useEffect(() => {
    if (isOpen && !hasLoadedOnce && !loadingPlayers) {
      loadEligiblePlayers();
    }
  }, [isOpen, hasLoadedOnce, loadingPlayers, loadEligiblePlayers]);

  // Focus input & open dropdown when Invite Player drawer opens
  useEffect(() => {
    if (isOpen) {
      setDropdownOpen(true);
      const id = window.setTimeout(() => {
        searchInputRef.current?.focus();
      }, 30);
      return () => window.clearTimeout(id);
    }
    return undefined;
  }, [isOpen]);

  // Close dropdown on click outside
  useEffect(() => {
    if (!dropdownOpen) return undefined;
    function handleOutsideClick(event) {
      if (autocompleteRef.current && !autocompleteRef.current.contains(event.target)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [dropdownOpen]);

  const memberUserIds = useMemo(
    () =>
      new Set(
        members
          .map((m) => m.user?.id || m.userId)
          .filter(Boolean)
      ),
    [members]
  );

  const pendingInviteUserIds = useMemo(
    () =>
      new Set(
        (teamInvites || [])
          .filter((inv) => inv.status === 'PENDING')
          .map((inv) => inv.user?.id || inv.userId)
          .filter(Boolean)
      ),
    [teamInvites]
  );

  // Exclude players already on this team's roster
  const availablePlayers = useMemo(
    () => (eligiblePlayers || []).filter((p) => p?.id && !memberUserIds.has(p.id)),
    [eligiblePlayers, memberUserIds]
  );

  // Instant case-insensitive autocomplete filtering across first name, last name, full name, and Intra login
  const normalizedQuery = useMemo(
    () => searchInput.trim().replace(/\s+/g, ' ').replace(/^@+/, '').toLowerCase(),
    [searchInput]
  );

  const filteredPlayers = useMemo(() => {
    if (!normalizedQuery) return availablePlayers;
    return availablePlayers
      .map((player) => ({
        player,
        score: scorePlayerMatch(player, normalizedQuery),
      }))
      .filter((item) => item.score > 0)
      .sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        return formatPlayerName(a.player).localeCompare(formatPlayerName(b.player));
      })
      .map((item) => item.player);
  }, [availablePlayers, normalizedQuery]);

  // Reset highlighted keyboard row whenever filtered list changes
  useEffect(() => {
    setHighlightedIndex(filteredPlayers.length > 0 ? 0 : -1);
  }, [filteredPlayers]);

  // Clear selection if selected player becomes invited or joins team
  useEffect(() => {
    if (
      selectedPlayer &&
      (pendingInviteUserIds.has(selectedPlayer.id) || memberUserIds.has(selectedPlayer.id))
    ) {
      setSelectedPlayer(null);
    }
  }, [selectedPlayer, pendingInviteUserIds, memberUserIds]);

  function handleTogglePanel() {
    if (!canAddPlayer) return;
    if (onClearFeedback) onClearFeedback();
    setIsOpen((prev) => {
      const next = !prev;
      if (!next) {
        setDropdownOpen(false);
      }
      return next;
    });
  }

  function handleSelectPlayer(player) {
    if (!player?.id) return;
    if (pendingInviteUserIds.has(player.id) || isSquadFull) return;
    if (onClearFeedback) onClearFeedback();
    setSelectedPlayer(player);
    setDropdownOpen(false);
  }

  function handleSearchChange(event) {
    const value = event.target.value;
    setSearchInput(value);
    setDropdownOpen(true);
    if (onClearFeedback) onClearFeedback();
  }

  function handleSearchKeyDown(event) {
    if (!dropdownOpen && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      setDropdownOpen(true);
      return;
    }

    if (event.key === 'Escape') {
      setDropdownOpen(false);
      return;
    }

    if (!dropdownOpen || filteredPlayers.length === 0) return;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setHighlightedIndex((prev) => (prev + 1) % filteredPlayers.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setHighlightedIndex((prev) =>
        prev <= 0 ? filteredPlayers.length - 1 : prev - 1
      );
    } else if (event.key === 'Enter' && highlightedIndex >= 0) {
      const candidate = filteredPlayers[highlightedIndex];
      if (candidate && !pendingInviteUserIds.has(candidate.id) && !isSquadFull) {
        event.preventDefault();
        handleSelectPlayer(candidate);
      }
    }
  }

  function handleChangeSelection() {
    setSelectedPlayer(null);
    setDropdownOpen(true);
    window.setTimeout(() => {
      searchInputRef.current?.focus();
    }, 20);
  }

  async function handleConfirmSend() {
    if (!canAddPlayer || !selectedPlayer?.id || sendingInvite) return;
    const ok = await onSendInvite(selectedPlayer, teamId);
    if (ok) {
      setSelectedPlayer(null);
      setSearchInput('');
      setDropdownOpen(false);
    }
  }

  return (
    <section className="rounded-2xl border-2 border-[#213448] bg-white p-5 shadow-2xs sm:p-6">
      {/* Header Row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-block rounded-full bg-[#213448] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#EAE0CF]">
              Captain Controls · Own Team Only
            </span>
            <span className="rounded-full bg-[#EAE0CF]/70 px-2.5 py-0.5 text-[10px] font-bold text-[#213448]">
              {rosterCount} / {maxPlayers} Squad Spots
            </span>
            {!isRegistrationOpen && isMarketOpen && !isTerminalStatus && (
              <span
                data-testid="captain-market-window-badge"
                className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-emerald-800"
              >
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-600" />
                Market Open
                {marketSession?.closesAt && marketRemainingMs > 0
                  ? ` · ${formatRemainingShort(marketRemainingMs)}`
                  : ''}
              </span>
            )}
            {!canAddPlayer && !loadingMarketStatus && (
              <span
                data-testid="captain-recruitment-locked-badge"
                className="rounded-full border border-slate-300 bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-600"
              >
                Recruitment Closed
              </span>
            )}
          </div>
          <h4 className="mt-1.5 text-base font-extrabold text-[#213448]">
            Team Recruitment · {myTeam.name}
          </h4>
          <p className="mt-0.5 text-xs leading-relaxed text-[#547792]">
            {isTerminalStatus
              ? `This tournament is ${tournament.status}. Player additions are permanently closed.`
              : !canAddPlayer
                ? 'Tournament registration is closed and the tournament market is currently CLOSED. Player additions will unlock automatically while the market is open.'
                : !isRegistrationOpen && isMarketOpen
                  ? `Registration is closed, but the tournament market is OPEN. Search eligible ${tournament.campus} students and send invitations before the market closes.`
                  : `Search eligible ${tournament.campus} campus students by name or 42 Intra login and send a team invitation. Players join your squad once they accept.`}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {onRefreshMarketStatus && !isRegistrationOpen && !isTerminalStatus && (
            <button
              type="button"
              disabled={loadingMarketStatus}
              onClick={onRefreshMarketStatus}
              className="inline-flex min-h-[36px] items-center justify-center rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#547792] transition hover:border-[#94B4C1] hover:text-[#213448] disabled:opacity-60"
            >
              {loadingMarketStatus ? 'Checking...' : 'Check Market'}
            </button>
          )}
          <Button
            type="button"
            size="sm"
            variant={isOpen ? 'outline' : 'primary'}
            className="sm:!w-auto"
            disabled={!canAddPlayer || loadingMarketStatus}
            data-testid="captain-invite-player-toggle"
            onClick={handleTogglePanel}
          >
            {isOpen ? 'Close Search' : '+ Invite Player'}
          </Button>
        </div>
      </div>

      {!canAddPlayer && !loadingMarketStatus && (
        <div
          data-testid="captain-recruitment-closed-notice"
          className="mt-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-[#547792]"
        >
          {isTerminalStatus
            ? `Player additions are disabled because ${tournament.name} is ${tournament.status}.`
            : `Registration is closed (${tournament.status}) and the market for ${tournament.name} is currently CLOSED. Wait for your BDS coordinator to open the tournament market.`}
        </div>
      )}

      {/* Persistent Feedback Banners */}
      {inviteError && (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700"
        >
          {inviteError}
        </div>
      )}
      {inviteSuccess && (
        <div
          role="status"
          className="mt-4 rounded-xl border border-[#94B4C1] bg-[#EAE0CF]/45 px-4 py-3 text-sm font-medium text-[#213448]"
        >
          {inviteSuccess}
        </div>
      )}

      {/* Expandable Autocomplete Player Search & Invitation Drawer */}
      {canAddPlayer && isOpen && (
        <div className="mt-5 space-y-4 border-t border-slate-100 pt-5">
          {isSquadFull && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-900">
              {myTeam.name} has reached the maximum squad size ({maxPlayers} players). Remove a
              member before inviting additional players.
            </div>
          )}

          {/* Autocomplete Search Input + Attached Live Results Dropdown */}
          <div ref={autocompleteRef} className="relative">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-[#547792]"
                >
                  <svg
                    className="h-4 w-4"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M21 21l-4.35-4.35m1.85-5.15a7 7 0 11-14 0 7 7 0 0114 0z"
                    />
                  </svg>
                </span>
                <input
                  ref={searchInputRef}
                  id="captain-invite-player-search"
                  type="text"
                  role="combobox"
                  aria-expanded={dropdownOpen}
                  aria-controls="captain-invite-player-listbox"
                  aria-autocomplete="list"
                  autoComplete="off"
                  value={searchInput}
                  onFocus={() => setDropdownOpen(true)}
                  onChange={handleSearchChange}
                  onKeyDown={handleSearchKeyDown}
                  placeholder="Search players by name or Intra login..."
                  aria-label="Search players by name or Intra login"
                  className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-10 text-sm text-[#213448] placeholder:text-slate-400 transition focus:border-[#547792] focus:outline-none focus:ring-2 focus:ring-[#94B4C1]/40"
                />
                {searchInput && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchInput('');
                      setDropdownOpen(true);
                      searchInputRef.current?.focus();
                    }}
                    aria-label="Clear search"
                    className="absolute inset-y-0 right-0 flex items-center pr-3 text-[#547792] hover:text-[#213448]"
                  >
                    <svg
                      className="h-4 w-4"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={loadEligiblePlayers}
                disabled={loadingPlayers}
                className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-[#213448] transition hover:border-[#94B4C1] hover:bg-slate-50 disabled:opacity-60"
              >
                <svg
                  className={`h-3.5 w-3.5 ${loadingPlayers ? 'animate-spin' : ''}`}
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                  />
                </svg>
                <span>{loadingPlayers ? 'Loading...' : 'Refresh List'}</span>
              </button>
            </div>

            {/* Search Helper Counter */}
            {!loadingPlayers && !playersError && (
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-[#547792]">
                <span>
                  {normalizedQuery
                    ? `Showing ${filteredPlayers.length} matching player${filteredPlayers.length === 1 ? '' : 's'} of ${availablePlayers.length} eligible`
                    : `${availablePlayers.length} eligible player${availablePlayers.length === 1 ? '' : 's'} available on ${tournament.campus} campus`}
                </span>
                <div className="flex items-center gap-3">
                  {pendingInviteUserIds.size > 0 && (
                    <span className="text-[#213448]">
                      {pendingInviteUserIds.size} pending invite
                      {pendingInviteUserIds.size === 1 ? '' : 's'}
                    </span>
                  )}
                  {!dropdownOpen && availablePlayers.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setDropdownOpen(true);
                        searchInputRef.current?.focus();
                      }}
                      className="font-bold text-[#213448] underline underline-offset-2 hover:text-[#547792]"
                    >
                      Show player list
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Dynamic Autocomplete Dropdown (Directly below search bar; closes when a player is selected) */}
            {dropdownOpen && (
              <div className="mt-2 overflow-hidden rounded-xl border border-[#94B4C1]/80 bg-white shadow-lg ring-1 ring-[#213448]/5">
                {loadingPlayers ? (
                  <div className="flex items-center justify-center gap-2.5 p-6 text-sm font-semibold text-[#547792]">
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#94B4C1] border-t-[#213448]" />
                    Loading eligible campus players...
                  </div>
                ) : playersError ? (
                  <div
                    role="alert"
                    className="flex flex-wrap items-center justify-between gap-3 bg-red-50 px-4 py-3 text-sm text-red-700"
                  >
                    <span>{playersError}</span>
                    <button
                      type="button"
                      onClick={loadEligiblePlayers}
                      className="text-xs font-bold underline hover:text-red-900"
                    >
                      Retry
                    </button>
                  </div>
                ) : availablePlayers.length === 0 ? (
                  <div className="px-4 py-6 text-center">
                    <p className="text-sm font-bold text-[#213448]">No players found</p>
                    <p className="mt-1 text-xs text-[#547792]">
                      All active {tournament.campus} students are already assigned to teams in this
                      tournament, or no eligible student accounts exist yet.
                    </p>
                  </div>
                ) : filteredPlayers.length === 0 ? (
                  <div className="px-4 py-6 text-center">
                    <p className="text-sm font-bold text-[#213448]">No players found</p>
                    <p className="mt-1 text-xs text-[#547792]">
                      No eligible players match &ldquo;{searchInput.trim()}&rdquo;. Try typing a
                      first name, last name, or part of a 42 Intra login.
                    </p>
                  </div>
                ) : (
                  <div
                    id="captain-invite-player-listbox"
                    role="listbox"
                    aria-label="Matching eligible players"
                    className="max-h-80 space-y-2 overflow-y-auto bg-[#0f1c2b] p-2.5"
                  >
                    {filteredPlayers.map((player, index) => {
                      const isSelected = selectedPlayer?.id === player.id;
                      const isHighlighted = index === highlightedIndex;
                      const alreadyInvited = pendingInviteUserIds.has(player.id);
                      const disabled = alreadyInvited || isSquadFull;

                      return (
                        <div
                          key={player.id}
                          role="option"
                          aria-selected={isSelected}
                          onMouseEnter={() => setHighlightedIndex(index)}
                        >
                          <FootballPlayerCard
                            variant="compact"
                            player={player}
                            selected={isSelected}
                            highlighted={isHighlighted && !disabled}
                            disabled={disabled}
                            subtitle={player.campus ? `${player.campus} Campus` : 'Eligible Student'}
                            onClick={() => handleSelectPlayer(player)}
                            actions={
                              <>
                                {onOpenPlayer && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onOpenPlayer({
                                        user: player,
                                        role: 'PLAYER',
                                        teamName: 'Unassigned (Eligible)',
                                      });
                                    }}
                                    className="hidden rounded-lg border border-white/20 bg-white/10 px-2 py-1 text-[11px] font-semibold text-[#EAE0CF] transition hover:bg-white/20 sm:inline-flex"
                                  >
                                    Profile
                                  </button>
                                )}

                                {alreadyInvited ? (
                                  <span className="rounded-full border border-amber-300/70 bg-amber-400/20 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-200">
                                    Invite Pending
                                  </span>
                                ) : isSelected ? (
                                  <span className="rounded-full bg-[#EAE0CF] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#213448]">
                                    Selected
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={disabled}
                                    onClick={() => handleSelectPlayer(player)}
                                    className="rounded-lg border border-[#EAE0CF]/60 bg-[#EAE0CF] px-2.5 py-1 text-xs font-extrabold text-[#213448] transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-50"
                                  >
                                    Select
                                  </button>
                                )}
                              </>
                            }
                          />
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Selected Player Preview + Send Invitation Action */}
          {selectedPlayer && (
            <div className="space-y-3 rounded-2xl border border-[#94B4C1]/60 bg-[#142334] p-4 shadow-sm">
              <FootballPlayerCard
                variant="compact"
                player={selectedPlayer}
                selected
                subtitle={
                  selectedPlayer.campus ? `${selectedPlayer.campus} Campus` : 'Eligible Student'
                }
                badge={
                  <span className="rounded-full bg-[#EAE0CF] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#213448]">
                    Selected
                  </span>
                }
              />

              <div className="flex flex-col gap-3 border-t border-white/10 pt-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-[11px] leading-relaxed text-[#94B4C1]">
                  An official invitation will be sent to{' '}
                  <strong className="text-[#EAE0CF]">{formatPlayerName(selectedPlayer)}</strong>.
                  They will only be added to{' '}
                  <strong className="text-[#EAE0CF]">{myTeam.name}</strong> after accepting it.
                </p>

                <div className="flex flex-col gap-2 min-[360px]:flex-row sm:shrink-0">
                  <button
                    type="button"
                    disabled={sendingInvite}
                    onClick={handleChangeSelection}
                    className="inline-flex min-h-[36px] items-center justify-center rounded-lg border border-white/25 bg-white/10 px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-white/20 disabled:opacity-60"
                  >
                    Change
                  </button>
                  <button
                    type="button"
                    disabled={isSquadFull || !canAddPlayer || sendingInvite}
                    data-testid="captain-send-invite-btn"
                    onClick={handleConfirmSend}
                    className="inline-flex min-h-[36px] items-center justify-center rounded-lg bg-[#EAE0CF] px-4 py-1.5 text-xs font-black text-[#213448] transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {sendingInvite ? 'Sending Invitation...' : 'Send Invitation'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
