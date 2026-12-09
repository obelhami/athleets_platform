import { useEffect, useMemo, useState } from 'react';
import { Button } from '../Button';

const GOAL_TYPE_OPTIONS = [
  { value: 'GOAL', label: 'Goal (Open Play)' },
  { value: 'PENALTY_GOAL', label: 'Penalty Goal (PENALTY_GOAL)' },
  { value: 'OWN_GOAL', label: 'Own Goal (OWN_GOAL)' },
];

function formatMemberLabel(member) {
  const u = member?.user;
  if (!u) return 'Unknown Player';
  const fullName = `${u.firstName || ''} ${u.lastName || ''}`.trim();
  const login = u.intraLogin ? `@${u.intraLogin}` : '';
  const roleTag = member.role === 'CAPTAIN' ? ' [Captain]' : '';
  if (fullName && login) return `${fullName} (${login})${roleTag}`;
  return `${fullName || login || 'Player'}${roleTag}`;
}

/**
 * Accessible modal for recording live match goals and yellow/red cards.
 * Only lists real confirmed TeamMember players belonging to the selected team.
 */
export function MatchEventModal({
  open,
  mode, // 'GOAL' | 'YELLOW_CARD' | 'RED_CARD'
  match,
  onClose,
  onSave,
}) {
  const isGoalMode = mode === 'GOAL';
  const isYellowCard = mode === 'YELLOW_CARD';

  const teams = useMemo(() => {
    if (!match) return [];
    return [
      match.homeTeam && { ...match.homeTeam, side: 'Home' },
      match.awayTeam && { ...match.awayTeam, side: 'Away' },
    ].filter(Boolean);
  }, [match]);

  const [teamId, setTeamId] = useState('');
  const [goalType, setGoalType] = useState('GOAL');
  const [playerId, setPlayerId] = useState('');
  const [assistPlayerId, setAssistPlayerId] = useState('');
  const [minute, setMinute] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open || !match) return;
    setTeamId(match.homeTeamId || '');
    setGoalType('GOAL');
    setPlayerId('');
    setAssistPlayerId('');
    setMinute('');
    setError('');
  }, [open, mode, match?.id, match?.homeTeamId]);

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
    setPlayerId('');
    setAssistPlayerId('');
  }, [teamId]);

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

  const eventType = isGoalMode ? goalType : isYellowCard ? 'YELLOW_CARD' : 'RED_CARD';

  const modalTitle = isGoalMode
    ? 'Add Goal'
    : isYellowCard
      ? 'Add Yellow Card'
      : 'Add Red Card';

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
      await onSave({
        type: eventType,
        teamId,
        playerId,
        assistPlayerId: isGoalMode && goalType !== 'OWN_GOAL' && assistPlayerId ? assistPlayerId : null,
        minute: parsedMinute,
      });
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#213448]/60 p-4 backdrop-blur-[2px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
      >
        {/* Modal Banner */}
        <div className="flex items-center justify-between gap-3 bg-[#213448] px-5 py-4 text-white">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#94B4C1]">
              Live Match Event · {match.homeTeam?.name} vs {match.awayTeam?.name}
            </p>
            <h3 id="match-event-modal-title" className="mt-0.5 text-lg font-extrabold">
              {modalTitle}
            </h3>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-[#94B4C1] transition hover:bg-white/10 hover:text-white"
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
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
            <label htmlFor="event-team" className="block text-xs font-bold text-[#213448]">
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
                    onClick={() => setTeamId(t.id)}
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
          {isGoalMode && (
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
          )}

          {/* Player Selection (depends strictly on selectedTeamMembers) */}
          <div className="space-y-1.5">
            <label htmlFor="event-player" className="block text-xs font-bold text-[#213448]">
              {isGoalMode ? 'Scoring Player' : 'Player Receiving Card'} ({selectedTeam?.name || 'Team'})
            </label>

            {selectedTeamMembers.length === 0 ? (
              <div className="rounded-xl border border-dashed border-amber-300 bg-amber-50 p-3 text-xs font-medium text-amber-900">
                No registered players found in <strong>{selectedTeam?.name}</strong>. Assign players to
                this team roster before recording player events.
              </div>
            ) : (
              <select
                id="event-player"
                value={playerId}
                onChange={(e) => setPlayerId(e.target.value)}
                required
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#213448] focus:border-[#213448] focus:outline-none focus:ring-2 focus:ring-[#94B4C1]/40"
              >
                <option value="">Choose player from {selectedTeam?.name}...</option>
                {selectedTeamMembers.map((m) => {
                  const uid = m.user?.id || m.userId;
                  return (
                    <option key={m.id || uid} value={uid}>
                      {formatMemberLabel(m)}
                    </option>
                  );
                })}
              </select>
            )}
          </div>

          {/* Optional Assist Selector (only for GOAL / PENALTY_GOAL) */}
          {isGoalMode && goalType !== 'OWN_GOAL' && (
            <div className="space-y-1.5">
              <label htmlFor="event-assist" className="block text-xs font-bold text-[#213448]">
                Assist Provider (Optional)
              </label>
              <select
                id="event-assist"
                value={assistPlayerId}
                onChange={(e) => setAssistPlayerId(e.target.value)}
                disabled={selectedTeamMembers.length < 2 || !playerId}
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#213448] focus:border-[#213448] focus:outline-none focus:ring-2 focus:ring-[#94B4C1]/40 disabled:bg-slate-50 disabled:text-slate-400"
              >
                <option value="">No assist</option>
                {assistCandidates.map((m) => {
                  const uid = m.user?.id || m.userId;
                  return (
                    <option key={m.id || uid} value={uid}>
                      {formatMemberLabel(m)}
                    </option>
                  );
                })}
              </select>
            </div>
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

          <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={submitting}
              onClick={onClose}
              className="!w-auto"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              loading={submitting}
              disabled={selectedTeamMembers.length === 0 || !playerId || submitting}
              className="!w-auto"
            >
              {submitting ? 'Saving...' : `Save ${modalTitle.replace('Add ', '')}`}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
