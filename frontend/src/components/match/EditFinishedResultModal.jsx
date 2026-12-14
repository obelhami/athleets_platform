import { useEffect, useMemo, useState } from 'react';
import { getTournamentMatches } from '../../services/auth';
import { getKnockoutStageLabel } from '../../utils/knockoutBracket';
import { Button } from '../Button';
import { PlayerAvatar, TeamCrest } from '../tournament/TournamentVisuals';

const GOAL_EVENT_TYPES = new Set(['GOAL', 'PENALTY_GOAL', 'OWN_GOAL']);

const GOAL_TYPE_OPTIONS = [
  { value: 'GOAL', label: 'Goal (Open Play)' },
  { value: 'PENALTY_GOAL', label: 'Penalty Goal' },
  { value: 'OWN_GOAL', label: 'Own Goal' },
];

const KNOCKOUT_NEXT_STAGE = {
  ROUND_OF_16: 'QUARTER_FINAL',
  QUARTER_FINAL: 'SEMI_FINAL',
  SEMI_FINAL: 'FINAL',
};

function formatPlayerName(user) {
  if (!user) return 'Player';
  const full = `${user.firstName || ''} ${user.lastName || ''}`.trim();
  return full || (user.intraLogin ? `@${user.intraLogin}` : 'Player');
}

function computeScoresFromGoalList(homeTeamId, awayTeamId, goals = []) {
  let homeScore = 0;
  let awayScore = 0;
  for (const g of goals) {
    if (g.type === 'GOAL' || g.type === 'PENALTY_GOAL') {
      if (g.teamId === homeTeamId) homeScore += 1;
      else if (g.teamId === awayTeamId) awayScore += 1;
    } else if (g.type === 'OWN_GOAL') {
      if (g.teamId === homeTeamId) awayScore += 1;
      else if (g.teamId === awayTeamId) homeScore += 1;
    }
  }
  return { homeScore, awayScore };
}

function resolveWinnerFromScore(homeTeamId, awayTeamId, hs, as) {
  if (!Number.isInteger(hs) || !Number.isInteger(as)) return null;
  if (hs > as) return homeTeamId;
  if (as > hs) return awayTeamId;
  return null;
}

function previewDownstreamImpact(match, tournamentMatches, newWinnerId) {
  if (!match || !KNOCKOUT_NEXT_STAGE[match.stage]) {
    return { affected: [], blocked: [], winnerChanged: false };
  }

  const oldWinnerId =
    match.winnerTeamId ||
    resolveWinnerFromScore(match.homeTeamId, match.awayTeamId, match.homeScore ?? 0, match.awayScore ?? 0);

  if (!oldWinnerId || oldWinnerId === newWinnerId) {
    return { affected: [], blocked: [], winnerChanged: false };
  }

  const oldLoserId = oldWinnerId === match.homeTeamId ? match.awayTeamId : match.homeTeamId;
  const newLoserId = newWinnerId
    ? newWinnerId === match.homeTeamId
      ? match.awayTeamId
      : match.homeTeamId
    : null;

  const teamNameById = new Map();
  if (match.homeTeam?.id) teamNameById.set(match.homeTeam.id, match.homeTeam.name);
  if (match.awayTeam?.id) teamNameById.set(match.awayTeam.id, match.awayTeam.name);
  for (const tm of tournamentMatches) {
    if (tm.homeTeam?.id) teamNameById.set(tm.homeTeam.id, tm.homeTeam.name);
    if (tm.awayTeam?.id) teamNameById.set(tm.awayTeam.id, tm.awayTeam.name);
  }

  const queue = [
    {
      targetStage: KNOCKOUT_NEXT_STAGE[match.stage],
      oldTeamId: oldWinnerId,
      newTeamId: newWinnerId,
    },
  ];
  if (match.stage === 'SEMI_FINAL' && oldLoserId) {
    queue.push({
      targetStage: 'PLAYOFF',
      oldTeamId: oldLoserId,
      newTeamId: newLoserId,
    });
  }

  const affected = [];
  const blocked = [];
  const seenIds = new Set();

  while (queue.length > 0) {
    const edge = queue.shift();
    const candidates = tournamentMatches.filter(
      (m) =>
        m.stage === edge.targetStage &&
        (m.homeTeamId === edge.oldTeamId || m.awayTeamId === edge.oldTeamId)
    );
    for (const m of candidates) {
      if (seenIds.has(m.id)) continue;
      seenIds.add(m.id);

      const stageLabel = getKnockoutStageLabel(m.stage);
      const oldHomeName = m.homeTeam?.name || 'Home';
      const oldAwayName = m.awayTeam?.name || 'Away';

      if (m.status === 'LIVE' || m.status === 'FINISHED') {
        blocked.push({
          id: m.id,
          stageLabel,
          status: m.status,
          summary: `${stageLabel}: ${oldHomeName} vs ${oldAwayName} (${m.status})`,
        });
        continue;
      }

      if (m.status !== 'SCHEDULED') continue;

      const isHomeSlot = m.homeTeamId === edge.oldTeamId;
      const newTeamName = edge.newTeamId ? teamNameById.get(edge.newTeamId) || 'Winner' : 'TBD (Draw)';
      const updatedMatchup = isHomeSlot
        ? `${newTeamName} vs ${oldAwayName}`
        : `${oldHomeName} vs ${newTeamName}`;

      affected.push({
        id: m.id,
        stageLabel,
        currentMatchup: `${oldHomeName} vs ${oldAwayName}`,
        updatedMatchup,
        drawBlocked: !edge.newTeamId,
      });

      const nextHop = m.stage !== 'PLAYOFF' ? KNOCKOUT_NEXT_STAGE[m.stage] : null;
      if (nextHop) {
        queue.push({
          targetStage: nextHop,
          oldTeamId: edge.oldTeamId,
          newTeamId: edge.newTeamId,
        });
      }
    }
  }

  return { affected, blocked, winnerChanged: true };
}

export function EditFinishedResultModal({
  open,
  match,
  loading = false,
  onClose,
  onSubmit,
}) {
  const [homeScore, setHomeScore] = useState('0');
  const [awayScore, setAwayScore] = useState('0');
  const [goalEvents, setGoalEvents] = useState([]);
  const [confirmStep, setConfirmStep] = useState(false);
  const [error, setError] = useState('');
  const [tournamentMatches, setTournamentMatches] = useState([]);

  // Inline goal editor state
  const [goalFormOpen, setGoalFormOpen] = useState(false);
  const [editingIndex, setEditingIndex] = useState(null);
  const [goalTeamId, setGoalTeamId] = useState('');
  const [goalType, setGoalType] = useState('GOAL');
  const [goalPlayerId, setGoalPlayerId] = useState('');
  const [goalAssistId, setGoalAssistId] = useState('');
  const [goalMinute, setGoalMinute] = useState('');
  const [goalFormError, setGoalFormError] = useState('');

  const homeMembers = useMemo(() => match?.homeTeam?.members || [], [match]);
  const awayMembers = useMemo(() => match?.awayTeam?.members || [], [match]);

  const cardCount = useMemo(
    () => (match?.events || []).filter((ev) => !GOAL_EVENT_TYPES.has(ev.type)).length,
    [match]
  );

  useEffect(() => {
    if (!open || !match) return;
    setHomeScore(String(match.homeScore ?? 0));
    setAwayScore(String(match.awayScore ?? 0));
    setGoalEvents(
      (match.events || [])
        .filter((ev) => GOAL_EVENT_TYPES.has(ev.type))
        .map((ev) => ({
          id: ev.id,
          type: ev.type,
          teamId: ev.teamId,
          playerId: ev.playerId,
          assistPlayerId: ev.assistPlayerId || '',
          minute: typeof ev.minute === 'number' ? ev.minute : null,
          player: ev.player || null,
          assistPlayer: ev.assistPlayer || null,
        }))
    );
    setConfirmStep(false);
    setError('');
    setGoalFormOpen(false);
    setEditingIndex(null);
    setGoalFormError('');

    let active = true;
    if (match.tournament?.id && KNOCKOUT_NEXT_STAGE[match.stage]) {
      getTournamentMatches(match.tournament.id)
        .then((res) => {
          if (active && Array.isArray(res?.matches)) {
            setTournamentMatches(res.matches);
          }
        })
        .catch(() => {
          if (active) setTournamentMatches([]);
        });
    } else {
      setTournamentMatches([]);
    }
    return () => {
      active = false;
    };
  }, [open, match]);

  const memberById = useMemo(() => {
    const map = new Map();
    for (const m of [...homeMembers, ...awayMembers]) {
      if (m?.user?.id) map.set(m.user.id, m.user);
    }
    return map;
  }, [homeMembers, awayMembers]);

  const activeTeamMembers = useMemo(
    () => (goalTeamId === match?.awayTeamId ? awayMembers : homeMembers),
    [goalTeamId, match?.awayTeamId, homeMembers, awayMembers]
  );

  const eventScoreTotals = useMemo(
    () =>
      match
        ? computeScoresFromGoalList(match.homeTeamId, match.awayTeamId, goalEvents)
        : { homeScore: 0, awayScore: 0 },
    [match, goalEvents]
  );

  const parsedHome = Number(homeScore);
  const parsedAway = Number(awayScore);
  const validScores =
    homeScore !== '' &&
    awayScore !== '' &&
    Number.isInteger(parsedHome) &&
    parsedHome >= 0 &&
    parsedHome <= 99 &&
    Number.isInteger(parsedAway) &&
    parsedAway >= 0 &&
    parsedAway <= 99;

  const newWinnerId = useMemo(() => {
    if (!match || !validScores) return null;
    return resolveWinnerFromScore(match.homeTeamId, match.awayTeamId, parsedHome, parsedAway);
  }, [match, validScores, parsedHome, parsedAway]);

  const impact = useMemo(
    () => previewDownstreamImpact(match, tournamentMatches, newWinnerId),
    [match, tournamentMatches, newWinnerId]
  );

  if (!open || !match) return null;

  const hasAdminForfeitGoals =
    validScores &&
    (parsedHome > eventScoreTotals.homeScore || parsedAway > eventScoreTotals.awayScore);

  const isKnockoutStage = Boolean(KNOCKOUT_NEXT_STAGE[match.stage]);
  const oldWinnerId =
    match.winnerTeamId ||
    resolveWinnerFromScore(match.homeTeamId, match.awayTeamId, match.homeScore ?? 0, match.awayScore ?? 0);
  const winnerChanged = Boolean(isKnockoutStage && validScores && oldWinnerId !== newWinnerId);

  function openAddGoalForm() {
    setEditingIndex(null);
    setGoalTeamId(match.homeTeamId);
    setGoalType('GOAL');
    setGoalPlayerId(homeMembers[0]?.user?.id || '');
    setGoalAssistId('');
    setGoalMinute('');
    setGoalFormError('');
    setGoalFormOpen(true);
  }

  function openEditGoalForm(index) {
    const item = goalEvents[index];
    if (!item) return;
    setEditingIndex(index);
    setGoalTeamId(item.teamId);
    setGoalType(item.type);
    setGoalPlayerId(item.playerId);
    setGoalAssistId(item.assistPlayerId || '');
    setGoalMinute(typeof item.minute === 'number' ? String(item.minute) : '');
    setGoalFormError('');
    setGoalFormOpen(true);
  }

  function handleSaveGoalRow() {
    if (!goalTeamId || !goalPlayerId) {
      setGoalFormError('Please select both the team and goal scorer.');
      return;
    }
    if (goalType !== 'OWN_GOAL' && goalAssistId && goalAssistId === goalPlayerId) {
      setGoalFormError('Goal scorer and assisting player cannot be the same player.');
      return;
    }

    let resolvedMinute = null;
    if (goalMinute.trim() !== '') {
      const m = Number(goalMinute);
      if (!Number.isInteger(m) || m < 0 || m > 150) {
        setGoalFormError('Match minute must be a whole number between 0 and 150.');
        return;
      }
      resolvedMinute = m;
    }

    const nextEntry = {
      id: editingIndex !== null ? goalEvents[editingIndex]?.id || null : null,
      type: goalType,
      teamId: goalTeamId,
      playerId: goalPlayerId,
      assistPlayerId: goalType === 'OWN_GOAL' ? '' : goalAssistId || '',
      minute: resolvedMinute,
      player: memberById.get(goalPlayerId) || null,
      assistPlayer:
        goalType !== 'OWN_GOAL' && goalAssistId ? memberById.get(goalAssistId) || null : null,
    };

    const nextList =
      editingIndex !== null
        ? goalEvents.map((g, idx) => (idx === editingIndex ? nextEntry : g))
        : [...goalEvents, nextEntry];

    const prevTotals = computeScoresFromGoalList(match.homeTeamId, match.awayTeamId, goalEvents);
    const nextTotals = computeScoresFromGoalList(match.homeTeamId, match.awayTeamId, nextList);

    setGoalEvents(nextList);
    // Sync score fields upward or cleanly with goal events
    if (parsedHome === prevTotals.homeScore && parsedAway === prevTotals.awayScore) {
      setHomeScore(String(nextTotals.homeScore));
      setAwayScore(String(nextTotals.awayScore));
    } else {
      setHomeScore(String(Math.max(Number.isInteger(parsedHome) ? parsedHome : 0, nextTotals.homeScore)));
      setAwayScore(String(Math.max(Number.isInteger(parsedAway) ? parsedAway : 0, nextTotals.awayScore)));
    }

    setGoalFormOpen(false);
    setEditingIndex(null);
    setGoalFormError('');
    setError('');
  }

  function handleRemoveGoalRow(index) {
    const prevTotals = computeScoresFromGoalList(match.homeTeamId, match.awayTeamId, goalEvents);
    const nextList = goalEvents.filter((_, idx) => idx !== index);
    const nextTotals = computeScoresFromGoalList(match.homeTeamId, match.awayTeamId, nextList);

    setGoalEvents(nextList);
    if (parsedHome === prevTotals.homeScore && parsedAway === prevTotals.awayScore) {
      setHomeScore(String(nextTotals.homeScore));
      setAwayScore(String(nextTotals.awayScore));
    }
    if (editingIndex === index) {
      setGoalFormOpen(false);
      setEditingIndex(null);
    }
    setError('');
  }

  function handleReviewClick() {
    if (!validScores) {
      setError('Both scores must be whole numbers between 0 and 99.');
      return;
    }
    if (parsedHome < eventScoreTotals.homeScore || parsedAway < eventScoreTotals.awayScore) {
      setError(
        `Entered score (${parsedHome}–${parsedAway}) cannot be lower than recorded goal events (${eventScoreTotals.homeScore}–${eventScoreTotals.awayScore}). Adjust scores or remove extra goal events.`
      );
      return;
    }
    if (isKnockoutStage && impact.affected.some((a) => a.drawBlocked)) {
      setError(
        'Cannot save a draw for a knockout match when a downstream fixture already depends on the winner.'
      );
      return;
    }
    setError('');
    setConfirmStep(true);
  }

  async function handleConfirmSubmit() {
    if (loading) return;
    await onSubmit({
      homeScore: parsedHome,
      awayScore: parsedAway,
      goalEvents: goalEvents.map((g) => ({
        ...(g.id ? { id: g.id } : {}),
        type: g.type,
        teamId: g.teamId,
        playerId: g.playerId,
        assistPlayerId: g.assistPlayerId || null,
        minute: g.minute,
      })),
    });
  }

  const newWinnerName =
    newWinnerId === match.homeTeamId
      ? match.homeTeam?.name
      : newWinnerId === match.awayTeamId
        ? match.awayTeam?.name
        : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-result-dialog-title"
      onClick={() => {
        if (!loading) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#213448]/65 p-3 backdrop-blur-[2px] sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
      >
        {/* Header */}
        <div className="flex shrink-0 items-start justify-between gap-3 bg-[#213448] px-4 py-3.5 text-white sm:px-6 sm:py-4">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#94B4C1]">
              Post-Match Administration · Remains FINISHED
            </p>
            <h3 id="edit-result-dialog-title" className="mt-0.5 text-base font-extrabold sm:text-lg">
              Edit Finished Match Result
            </h3>
            <p className="mt-0.5 text-xs text-[#EAE0CF]">
              Current saved score: {match.homeTeam?.name} {match.homeScore ?? 0} –{' '}
              {match.awayScore ?? 0} {match.awayTeam?.name}
            </p>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-[#94B4C1] transition hover:bg-white/10 hover:text-white disabled:opacity-50"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="space-y-4 overflow-y-auto p-4 text-sm text-[#213448] sm:p-6">
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
            >
              {error}
            </div>
          )}

          {/* 1. Score Editor */}
          <div className="space-y-3 rounded-xl border border-slate-200 bg-[#F7F9FB] p-3.5 sm:p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#213448]">
                Official Final Score
              </p>
              <span className="text-[11px] font-medium text-[#547792]">
                {hasAdminForfeitGoals
                  ? `Goal events: ${eventScoreTotals.homeScore}–${eventScoreTotals.awayScore} (plus admin/forfait goals)`
                  : `Matches recorded goal events (${eventScoreTotals.homeScore}–${eventScoreTotals.awayScore})`}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200 bg-white p-3">
                <div className="flex items-center gap-2">
                  <TeamCrest team={match.homeTeam} size="sm" />
                  <label
                    htmlFor="edit-result-home-score"
                    className="min-w-0 truncate text-xs font-bold text-[#213448]"
                  >
                    {match.homeTeam?.name || 'Home Team'}
                  </label>
                </div>
                <input
                  id="edit-result-home-score"
                  data-testid="edit-result-home-input"
                  type="number"
                  min="0"
                  max="99"
                  step="1"
                  value={homeScore}
                  disabled={loading || confirmStep}
                  onChange={(e) => {
                    setHomeScore(e.target.value);
                    setError('');
                  }}
                  className="mt-2.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-center text-2xl font-extrabold tabular-nums text-[#213448] focus:border-[#213448] focus:outline-none focus:ring-2 focus:ring-[#94B4C1]/40 disabled:bg-slate-100"
                />
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-3">
                <div className="flex items-center gap-2">
                  <TeamCrest team={match.awayTeam} size="sm" />
                  <label
                    htmlFor="edit-result-away-score"
                    className="min-w-0 truncate text-xs font-bold text-[#213448]"
                  >
                    {match.awayTeam?.name || 'Away Team'}
                  </label>
                </div>
                <input
                  id="edit-result-away-score"
                  data-testid="edit-result-away-input"
                  type="number"
                  min="0"
                  max="99"
                  step="1"
                  value={awayScore}
                  disabled={loading || confirmStep}
                  onChange={(e) => {
                    setAwayScore(e.target.value);
                    setError('');
                  }}
                  className="mt-2.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-center text-2xl font-extrabold tabular-nums text-[#213448] focus:border-[#213448] focus:outline-none focus:ring-2 focus:ring-[#94B4C1]/40 disabled:bg-slate-100"
                />
              </div>
            </div>

            {!confirmStep && (
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <span className="text-[11px] font-semibold text-[#547792]">Forfeit presets:</span>
                <button
                  type="button"
                  data-testid="forfeit-home-preset"
                  onClick={() => {
                    setHomeScore(String(Math.max(3, eventScoreTotals.homeScore)));
                    setAwayScore(String(Math.max(0, eventScoreTotals.awayScore)));
                    setError('');
                  }}
                  className="cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-[#213448] transition hover:border-[#94B4C1]"
                >
                  3–0 ({match.homeTeam?.name || 'Home'} win)
                </button>
                <button
                  type="button"
                  data-testid="forfeit-away-preset"
                  onClick={() => {
                    setHomeScore(String(Math.max(0, eventScoreTotals.homeScore)));
                    setAwayScore(String(Math.max(3, eventScoreTotals.awayScore)));
                    setError('');
                  }}
                  className="cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-[#213448] transition hover:border-[#94B4C1]"
                >
                  0–3 ({match.awayTeam?.name || 'Away'} win)
                </button>
              </div>
            )}
          </div>

          {/* 2. Goal Events Editor (Add / Edit / Remove scorers & assists) */}
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-3.5 sm:p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#213448]">
                  Goal Events ({goalEvents.length})
                </h4>
                <p className="text-[11px] text-[#547792]">
                  Manage scorers &amp; assists.{' '}
                  {cardCount > 0
                    ? `${cardCount} recorded card event${cardCount === 1 ? '' : 's'} remain untouched.`
                    : 'All card events remain untouched.'}
                </p>
              </div>
              {!confirmStep && !goalFormOpen && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  data-testid="edit-result-add-goal-btn"
                  onClick={openAddGoalForm}
                  className="!w-auto"
                >
                  + Add Goal
                </Button>
              )}
            </div>

            {goalEvents.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/70 px-3.5 py-3 text-center text-xs text-[#547792]">
                No individual goal scorers recorded (valid for 0–0 or administrative/forfeit scores).
              </div>
            ) : (
              <div className="space-y-2">
                {goalEvents.map((g, idx) => {
                  const isHomeClub = g.teamId === match.homeTeamId;
                  const creditedTeamName =
                    g.type === 'OWN_GOAL'
                      ? `${isHomeClub ? match.homeTeam?.name : match.awayTeam?.name} (OG)`
                      : isHomeClub
                        ? match.homeTeam?.name
                        : match.awayTeam?.name;
                  const scorer = g.player || memberById.get(g.playerId);
                  const assister = g.assistPlayerId
                    ? g.assistPlayer || memberById.get(g.assistPlayerId)
                    : null;

                  return (
                    <div
                      key={g.id || `draft-goal-${idx}`}
                      data-testid="edit-result-goal-row"
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-[#F7F9FB]/70 px-3 py-2"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <PlayerAvatar player={scorer} size="xs" />
                        <div className="min-w-0 text-xs">
                          <p className="truncate font-bold text-[#213448]">
                            {formatPlayerName(scorer)}
                            {typeof g.minute === 'number' ? ` · ${g.minute}'` : ''}
                            {g.type === 'PENALTY_GOAL'
                              ? ' (Pen)'
                              : g.type === 'OWN_GOAL'
                                ? ' (Own Goal)'
                                : ''}
                          </p>
                          <p className="truncate text-[11px] text-[#547792]">
                            {creditedTeamName}
                            {assister ? ` · Assist: ${formatPlayerName(assister)}` : ''}
                          </p>
                        </div>
                      </div>

                      {!confirmStep && (
                        <div className="flex shrink-0 items-center gap-1.5 text-xs">
                          <button
                            type="button"
                            onClick={() => openEditGoalForm(idx)}
                            className="cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-semibold text-[#213448] hover:border-[#94B4C1]"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveGoalRow(idx)}
                            className="cursor-pointer rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 font-semibold text-red-700 hover:bg-red-100"
                          >
                            Remove
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Inline Add / Edit Goal Subform */}
            {goalFormOpen && !confirmStep && (
              <div
                data-testid="edit-result-goal-subform"
                className="space-y-3 rounded-xl border border-[#94B4C1] bg-slate-50 p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-extrabold text-[#213448]">
                    {editingIndex !== null ? 'Edit Goal Event' : 'Add Goal Event'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setGoalFormOpen(false);
                      setGoalFormError('');
                    }}
                    className="cursor-pointer text-xs font-semibold text-[#547792] hover:text-[#213448]"
                  >
                    Cancel
                  </button>
                </div>

                {goalFormError && (
                  <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700">
                    {goalFormError}
                  </p>
                )}

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="draft-goal-team"
                      className="mb-1 block text-[11px] font-bold text-[#213448]"
                    >
                      Scoring / Player Team
                    </label>
                    <select
                      id="draft-goal-team"
                      data-testid="draft-goal-team-select"
                      value={goalTeamId}
                      onChange={(e) => {
                        const tid = e.target.value;
                        const roster = tid === match.awayTeamId ? awayMembers : homeMembers;
                        setGoalTeamId(tid);
                        setGoalPlayerId(roster[0]?.user?.id || '');
                        setGoalAssistId('');
                        setGoalFormError('');
                      }}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold text-[#213448]"
                    >
                      <option value={match.homeTeamId}>{match.homeTeam?.name || 'Home Team'}</option>
                      <option value={match.awayTeamId}>{match.awayTeam?.name || 'Away Team'}</option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="draft-goal-type"
                      className="mb-1 block text-[11px] font-bold text-[#213448]"
                    >
                      Goal Type
                    </label>
                    <select
                      id="draft-goal-type"
                      data-testid="draft-goal-type-select"
                      value={goalType}
                      onChange={(e) => {
                        const nextType = e.target.value;
                        setGoalType(nextType);
                        if (nextType === 'OWN_GOAL') setGoalAssistId('');
                        setGoalFormError('');
                      }}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold text-[#213448]"
                    >
                      {GOAL_TYPE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="draft-goal-scorer"
                      className="mb-1 block text-[11px] font-bold text-[#213448]"
                    >
                      Goal Scorer
                    </label>
                    <select
                      id="draft-goal-scorer"
                      data-testid="draft-goal-scorer-select"
                      value={goalPlayerId}
                      onChange={(e) => {
                        const pid = e.target.value;
                        setGoalPlayerId(pid);
                        if (goalAssistId === pid) setGoalAssistId('');
                        setGoalFormError('');
                      }}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold text-[#213448]"
                    >
                      <option value="">Select scorer...</option>
                      {activeTeamMembers.map((m) => (
                        <option key={m.user?.id || m.userId} value={m.user?.id || m.userId}>
                          {formatPlayerName(m.user)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="draft-goal-assist"
                      className="mb-1 block text-[11px] font-bold text-[#213448]"
                    >
                      Assisting Player (Optional)
                    </label>
                    <select
                      id="draft-goal-assist"
                      data-testid="draft-goal-assist-select"
                      value={goalType === 'OWN_GOAL' ? '' : goalAssistId}
                      disabled={goalType === 'OWN_GOAL'}
                      onChange={(e) => {
                        setGoalAssistId(e.target.value);
                        setGoalFormError('');
                      }}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold text-[#213448] disabled:bg-slate-100"
                    >
                      <option value="">No assist</option>
                      {activeTeamMembers
                        .filter((m) => (m.user?.id || m.userId) !== goalPlayerId)
                        .map((m) => (
                          <option key={m.user?.id || m.userId} value={m.user?.id || m.userId}>
                            {formatPlayerName(m.user)}
                          </option>
                        ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="draft-goal-minute"
                      className="mb-1 block text-[11px] font-bold text-[#213448]"
                    >
                      Minute (Optional)
                    </label>
                    <input
                      id="draft-goal-minute"
                      type="number"
                      min="0"
                      max="150"
                      placeholder="e.g. 67"
                      value={goalMinute}
                      onChange={(e) => setGoalMinute(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#213448]"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    size="sm"
                    data-testid="draft-goal-save-btn"
                    onClick={handleSaveGoalRow}
                    className="!w-auto"
                  >
                    {editingIndex !== null ? 'Update Goal' : 'Add to Result'}
                  </Button>
                </div>
              </div>
            )}
          </div>

          {/* 3. Knockout Impact Warning */}
          {winnerChanged && (impact.affected.length > 0 || impact.blocked.length > 0) && (
            <div
              data-testid="knockout-impact-warning"
              className={`rounded-xl border p-3.5 text-xs ${
                impact.blocked.length > 0
                  ? 'border-red-300 bg-red-50 text-red-900'
                  : 'border-amber-300 bg-amber-50 text-amber-950'
              }`}
            >
              <p className="font-extrabold uppercase tracking-wider">
                {impact.blocked.length > 0
                  ? 'Protected Downstream Bracket Match'
                  : 'Knockout Qualification Will Update'}
              </p>

              {impact.blocked.length > 0 ? (
                <div className="mt-1.5 space-y-1">
                  <p>
                    Downstream fixture(s) already started or completed will <strong>not</strong> be
                    overwritten automatically:
                  </p>
                  {impact.blocked.map((b) => (
                    <p key={b.id} className="font-semibold">
                      • {b.summary}
                    </p>
                  ))}
                </div>
              ) : (
                <div className="mt-1.5 space-y-1">
                  <p>Saving this change will automatically update unstarted downstream fixture(s):</p>
                  {impact.affected.map((a) => (
                    <p key={a.id} className="font-semibold">
                      • {a.stageLabel}: {a.currentMatchup} &rarr; {a.updatedMatchup}
                    </p>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 4. Confirmation Summary */}
          {confirmStep && (
            <div
              data-testid="edit-result-confirm-box"
              className="rounded-xl border-2 border-[#547792] bg-[#EAE0CF]/45 p-4 text-xs text-[#213448]"
            >
              <p className="font-bold uppercase tracking-wider">Confirm Official Result Update</p>
              <div className="mt-2 grid gap-1.5 text-sm">
                <p>
                  Old Result:{' '}
                  <strong>
                    {match.homeTeam?.name} {match.homeScore ?? 0} – {match.awayScore ?? 0}{' '}
                    {match.awayTeam?.name}
                  </strong>
                </p>
                <p>
                  New Result:{' '}
                  <strong>
                    {match.homeTeam?.name} {homeScore} – {awayScore} {match.awayTeam?.name}
                  </strong>{' '}
                  ({newWinnerName ? `Winner: ${newWinnerName}` : 'Draw'})
                </p>
              </div>
              <p className="mt-2 text-xs text-[#547792]">
                Goal events synced: <strong>{goalEvents.length}</strong> · Card events preserved:{' '}
                <strong>{cardCount}</strong> · Status remains <strong>FINISHED</strong>
              </p>
              {impact.affected.length > 0 && impact.blocked.length === 0 && (
                <p className="mt-1 text-xs font-semibold text-[#213448]">
                  Next-round fixture update: {impact.affected.map((a) => `${a.stageLabel}: ${a.updatedMatchup}`).join('; ')}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-slate-100 bg-slate-50 px-4 py-3.5 sm:flex-row sm:justify-end sm:px-6">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={loading}
            onClick={() => {
              if (confirmStep) setConfirmStep(false);
              else onClose();
            }}
            className="sm:!w-auto"
          >
            {confirmStep ? 'Back' : 'Cancel'}
          </Button>

          {!confirmStep ? (
            <Button
              type="button"
              size="sm"
              data-testid="edit-result-review-btn"
              disabled={goalFormOpen}
              onClick={handleReviewClick}
              className="sm:!w-auto"
            >
              Review &amp; Confirm
            </Button>
          ) : (
            <Button
              type="button"
              size="sm"
              data-testid="edit-result-confirm-save-btn"
              loading={loading}
              onClick={handleConfirmSubmit}
              className="sm:!w-auto"
            >
              {loading ? 'Saving Result...' : 'Confirm & Save Result'}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
