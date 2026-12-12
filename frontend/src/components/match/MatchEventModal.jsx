import { useEffect, useMemo, useState } from 'react';
import { Button } from '../Button';
import { PlayerAvatar } from '../tournament/TournamentVisuals';

const GOAL_TYPE_OPTIONS = [
  { value: 'GOAL', label: 'Goal (Open Play)' },
  { value: 'PENALTY_GOAL', label: 'Penalty Goal (PENALTY_GOAL)' },
  { value: 'OWN_GOAL', label: 'Own Goal (OWN_GOAL)' },
];

const CARD_TYPE_OPTIONS = [
  { value: 'YELLOW_CARD', label: 'Yellow Card (YELLOW_CARD)' },
  { value: 'RED_CARD', label: 'Red Card (RED_CARD)' },
];

const GOAL_TYPES = ['GOAL', 'PENALTY_GOAL', 'OWN_GOAL'];

function formatPlayerName(user) {
  if (!user) return 'Player';
  const full = `${user.firstName || ''} ${user.lastName || ''}`.trim();
  return full || (user.intraLogin ? `@${user.intraLogin}` : 'Player');
}

/**
 * Reusable visual squad player selector that renders each player's real 42 Intra CDN avatar.
 */
function MatchMemberPicker({
  id,
  label,
  members = [],
  selectedUserId = '',
  onSelect,
  allowNone = false,
  noneLabel = 'No assist',
  disabled = false,
  emptyMessage = 'No registered players found in this team.',
}) {
  const [search, setSearch] = useState('');

  useEffect(() => {
    setSearch('');
  }, [members]);

  const filteredMembers = useMemo(() => {
    const q = search.trim().replace(/^@+/, '').toLowerCase();
    if (!q) return members;
    return members.filter((m) => {
      const u = m.user;
      const full = `${u?.firstName || ''} ${u?.lastName || ''}`.toLowerCase();
      const login = (u?.intraLogin || '').toLowerCase();
      return full.includes(q) || login.includes(q);
    });
  }, [members, search]);

  const selectedMember = useMemo(
    () => members.find((m) => (m.user?.id || m.userId) === selectedUserId) || null,
    [members, selectedUserId]
  );

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={id} className="block text-xs font-bold text-[#213448]">
          {label}
        </label>
        {selectedMember?.user && (
          <span className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-[#EAE0CF]/70 py-0.5 pl-0.5 pr-2.5 text-[11px] font-bold text-[#213448]">
            <PlayerAvatar key={selectedMember.user.id} player={selectedMember.user} size="xs" />
            <span className="truncate">{formatPlayerName(selectedMember.user)}</span>
          </span>
        )}
      </div>

      {members.length === 0 ? (
        <div className="rounded-xl border border-dashed border-amber-300 bg-amber-50 p-3 text-xs font-medium text-amber-900">
          {emptyMessage}
        </div>
      ) : (
        <div
          className={`space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 ${
            disabled ? 'pointer-events-none opacity-60' : ''
          }`}
        >
          {members.length > 5 && (
            <input
              id={id}
              type="search"
              value={search}
              disabled={disabled}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter team squad by name or @intra..."
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-[#213448] placeholder:text-slate-400 focus:border-[#213448] focus:outline-none"
            />
          )}

          <div
            role="listbox"
            aria-label={label}
            className="max-h-44 space-y-1.5 overflow-y-auto pr-0.5"
          >
            {allowNone && (
              <button
                type="button"
                role="option"
                aria-selected={!selectedUserId}
                disabled={disabled}
                onClick={() => onSelect('')}
                className={`flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs font-semibold transition ${
                  !selectedUserId
                    ? 'border-[#213448] bg-[#213448] text-white'
                    : 'border-slate-200 bg-white text-[#547792] hover:border-[#94B4C1] hover:text-[#213448]'
                }`}
              >
                <span>{noneLabel}</span>
                {!selectedUserId && <span className="text-[10px] font-bold text-[#EAE0CF]">Selected</span>}
              </button>
            )}

            {filteredMembers.length === 0 ? (
              <p className="py-3 text-center text-xs text-[#547792]">No squad players match.</p>
            ) : (
              filteredMembers.map((m) => {
                const u = m.user;
                const uid = u?.id || m.userId;
                const active = selectedUserId === uid;
                const name = formatPlayerName(u);

                return (
                  <button
                    key={m.id || uid}
                    type="button"
                    role="option"
                    aria-selected={active}
                    disabled={disabled}
                    onClick={() => onSelect(uid)}
                    className={`flex w-full min-w-0 items-center justify-between gap-2.5 rounded-lg border px-2.5 py-2 text-left transition ${
                      active
                        ? 'border-[#213448] bg-[#EAE0CF]/65 ring-1 ring-[#213448]/30'
                        : 'border-slate-200 bg-white hover:border-[#94B4C1]'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <PlayerAvatar key={uid} player={u} size="sm" />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-[#213448]">
                          {name}
                          {m.role === 'CAPTAIN' && (
                            <span className="ml-1.5 rounded bg-[#213448] px-1 py-0.5 text-[9px] font-bold text-[#EAE0CF]">
                              C
                            </span>
                          )}
                        </p>
                        {u?.intraLogin && (
                          <p className="truncate font-mono text-[10px] text-[#547792]">
                            @{u.intraLogin}
                          </p>
                        )}
                      </div>
                    </div>

                    {active && (
                      <span className="shrink-0 rounded-full bg-[#213448] px-2 py-0.5 text-[10px] font-bold text-[#EAE0CF]">
                        Selected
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
  );
}

/**
 * Accessible modal for creating AND editing live match goals and yellow/red cards.
 * Only lists real confirmed TeamMember players belonging to the selected team,
 * displaying each player's real 42 Intra CDN avatar.
 */
export function MatchEventModal({
  open,
  mode, // 'GOAL' | 'YELLOW_CARD' | 'RED_CARD' (used when creating)
  initialEvent = null, // existing MatchEvent when editing
  match,
  onClose,
  onSave,
}) {
  const isEditing = Boolean(initialEvent?.id);
  const isGoalMode = isEditing
    ? GOAL_TYPES.includes(initialEvent.type)
    : mode === 'GOAL';

  const teams = useMemo(() => {
    if (!match) return [];
    return [
      match.homeTeam && { ...match.homeTeam, side: 'Home' },
      match.awayTeam && { ...match.awayTeam, side: 'Away' },
    ].filter(Boolean);
  }, [match]);

  const [teamId, setTeamId] = useState('');
  const [goalType, setGoalType] = useState('GOAL');
  const [cardType, setCardType] = useState('YELLOW_CARD');
  const [playerId, setPlayerId] = useState('');
  const [assistPlayerId, setAssistPlayerId] = useState('');
  const [minute, setMinute] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Prepopulate form cleanly whenever modal opens for create or edit
  useEffect(() => {
    if (!open || !match) return;
    setError('');
    if (initialEvent?.id) {
      setTeamId(initialEvent.teamId || match.homeTeamId || '');
      if (GOAL_TYPES.includes(initialEvent.type)) {
        setGoalType(initialEvent.type);
      } else {
        setCardType(initialEvent.type === 'RED_CARD' ? 'RED_CARD' : 'YELLOW_CARD');
      }
      setPlayerId(initialEvent.playerId || '');
      setAssistPlayerId(initialEvent.assistPlayerId || '');
      setMinute(typeof initialEvent.minute === 'number' ? String(initialEvent.minute) : '');
    } else {
      setTeamId(match.homeTeamId || '');
      setGoalType('GOAL');
      setCardType(mode === 'RED_CARD' ? 'RED_CARD' : 'YELLOW_CARD');
      setPlayerId('');
      setAssistPlayerId('');
      setMinute('');
    }
  }, [open, mode, initialEvent, match]);

  useEffect(() => {
    if (!open) return undefined;
    function handleKey(e) {
      if (e.key === 'Escape' && !submitting) onClose();
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, submitting, onClose]);

  const selectedTeam = useMemo(
    () => teams.find((t) => t.id === teamId) || null,
    [teams, teamId]
  );

  const selectedTeamMembers = useMemo(
    () => selectedTeam?.members || [],
    [selectedTeam]
  );

  const assistCandidates = useMemo(
    () => selectedTeamMembers.filter((m) => (m.user?.id || m.userId) !== playerId),
    [selectedTeamMembers, playerId]
  );

  useEffect(() => {
    if (goalType === 'OWN_GOAL' || !isGoalMode) {
      setAssistPlayerId('');
    }
  }, [goalType, isGoalMode]);

  useEffect(() => {
    if (assistPlayerId && assistPlayerId === playerId) {
      setAssistPlayerId('');
    }
  }, [playerId, assistPlayerId]);

  if (!open || !match) return null;

  const eventType = isGoalMode ? goalType : cardType;

  const modalTitle = isEditing
    ? isGoalMode
      ? 'Edit Goal Event'
      : cardType === 'RED_CARD'
        ? 'Edit Red Card'
        : 'Edit Yellow Card'
    : isGoalMode
      ? 'Add Goal'
      : cardType === 'RED_CARD'
        ? 'Add Red Card'
        : 'Add Yellow Card';

  function handleSelectTeam(nextTeamId) {
    if (nextTeamId === teamId) return;
    setTeamId(nextTeamId);
    // Clear selected players when switching to the other team so invalid cross-team selections cannot occur
    setPlayerId('');
    setAssistPlayerId('');
    setError('');
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting) return;
    setError('');

    if (!teamId) {
      setError('Select the team.');
      return;
    }
    if (!playerId) {
      setError(isGoalMode ? 'Select the scoring player.' : 'Select the player receiving the card.');
      return;
    }
    if (isGoalMode && goalType !== 'OWN_GOAL' && assistPlayerId && assistPlayerId === playerId) {
      setError('A player cannot assist their own goal.');
      return;
    }

    let parsedMinute = null;
    if (minute.trim() !== '') {
      const n = Number(minute.trim());
      if (!Number.isInteger(n) || n < 0 || n > 150) {
        setError('Match minute must be a whole number between 0 and 150.');
        return;
      }
      parsedMinute = n;
    }

    setSubmitting(true);
    try {
      await onSave(
        {
          type: eventType,
          teamId,
          playerId,
          assistPlayerId:
            isGoalMode && goalType !== 'OWN_GOAL' && assistPlayerId ? assistPlayerId : null,
          minute: parsedMinute,
        },
        initialEvent?.id || null
      );
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to save match event.');
    } finally {
      setSubmitting(false);
    }
  }

  const opposingTeam = teams.find((t) => t.id !== teamId) || null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="match-event-modal-title"
      onClick={() => {
        if (!submitting) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#213448]/60 p-3 backdrop-blur-[2px] sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
      >
        {/* Modal Banner */}
        <div className="flex shrink-0 items-center justify-between gap-3 bg-[#213448] px-4 py-3.5 text-white sm:px-5 sm:py-4">
          <div className="min-w-0">
            <p className="truncate text-[10px] font-bold uppercase tracking-widest text-[#94B4C1]">
              {isEditing
                ? match.status === 'FINISHED'
                  ? 'Edit Finished Match Event'
                  : 'Edit Live Match Event'
                : 'Live Match Event'}{' '}
              · {match.homeTeam?.name} vs {match.awayTeam?.name}
            </p>
            <h3 id="match-event-modal-title" className="mt-0.5 text-base font-extrabold sm:text-lg">
              {modalTitle}
            </h3>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Close modal"
            className="shrink-0 rounded-lg p-1.5 text-[#94B4C1] transition hover:bg-white/10 hover:text-white"
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 overflow-y-auto p-4 sm:p-5">
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700"
            >
              {error}
            </div>
          )}

          {/* Team Selector */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-[#213448]">
              {isGoalMode && goalType === 'OWN_GOAL'
                ? "Committing Player's Team"
                : 'Select Team'}
            </label>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {teams.map((t) => {
                const active = teamId === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => handleSelectTeam(t.id)}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left transition ${
                      active
                        ? 'border-[#213448] bg-[#213448] text-white'
                        : 'border-slate-300 bg-white text-[#213448] hover:border-[#547792]'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-extrabold">{t.name}</p>
                      <p
                        className={`text-[10px] font-semibold ${
                          active ? 'text-[#EAE0CF]' : 'text-[#547792]'
                        }`}
                      >
                        {t.side} · {(t.members || []).length} players
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Goal Type Selector */}
          {isGoalMode ? (
            <div className="space-y-1.5">
              <label htmlFor="event-goal-type" className="block text-xs font-bold text-[#213448]">
                Goal Type
              </label>
              <select
                id="event-goal-type"
                value={goalType}
                onChange={(e) => setGoalType(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-[#213448] focus:border-[#213448] focus:outline-none focus:ring-2 focus:ring-[#94B4C1]/40"
              >
                {GOAL_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>

              {goalType === 'OWN_GOAL' && opposingTeam && (
                <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-900">
                  Own Goal rule: Select the player from <strong>{selectedTeam?.name}</strong> who
                  committed the own goal. The score will automatically increment for{' '}
                  <strong>{opposingTeam.name}</strong>.
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-1.5">
              <label htmlFor="event-card-type" className="block text-xs font-bold text-[#213448]">
                Card Type
              </label>
              <select
                id="event-card-type"
                value={cardType}
                onChange={(e) => setCardType(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-[#213448] focus:border-[#213448] focus:outline-none focus:ring-2 focus:ring-[#94B4C1]/40"
              >
                {CARD_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Player Selection with real 42 Intra CDN Avatars (strictly selectedTeamMembers) */}
          <MatchMemberPicker
            id="event-player-search"
            label={`${isGoalMode ? 'Scoring Player' : 'Player Receiving Card'} (${selectedTeam?.name || 'Team'})`}
            members={selectedTeamMembers}
            selectedUserId={playerId}
            onSelect={(uid) => {
              setPlayerId(uid);
              setError('');
            }}
            emptyMessage={`No registered players found in ${selectedTeam?.name || 'this team'}. Assign players to this team roster before recording player events.`}
          />

          {/* Optional Assist Selector with real 42 Intra CDN Avatars (GOAL / PENALTY_GOAL only) */}
          {isGoalMode && goalType !== 'OWN_GOAL' && (
            <MatchMemberPicker
              id="event-assist-search"
              label="Assist Provider (Optional)"
              members={assistCandidates}
              selectedUserId={assistPlayerId}
              onSelect={(uid) => {
                setAssistPlayerId(uid);
                setError('');
              }}
              allowNone
              noneLabel="No assist"
              disabled={selectedTeamMembers.length < 2 || !playerId}
              emptyMessage="At least 2 players are needed in the squad to select an assist provider."
            />
          )}

          {/* Optional Match Minute */}
          <div className="space-y-1.5">
            <label htmlFor="event-minute" className="block text-xs font-bold text-[#213448]">
              Match Minute (Optional)
            </label>
            <input
              id="event-minute"
              type="number"
              min={0}
              max={150}
              value={minute}
              onChange={(e) => setMinute(e.target.value)}
              placeholder="e.g. 24"
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#213448] placeholder:text-slate-400 focus:border-[#213448] focus:outline-none focus:ring-2 focus:ring-[#94B4C1]/40"
            />
          </div>

          <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={submitting}
              onClick={onClose}
              className="sm:!w-auto"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              loading={submitting}
              disabled={selectedTeamMembers.length === 0 || !playerId || submitting}
              className="sm:!w-auto"
            >
              {submitting
                ? 'Saving...'
                : isEditing
                  ? 'Save Changes'
                  : `Save ${modalTitle.replace('Add ', '')}`}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
