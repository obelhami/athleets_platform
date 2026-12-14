import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Button } from '../../components/Button';
import { EditFinishedResultModal } from '../../components/match/EditFinishedResultModal';
import { MatchBoard } from '../../components/match/MatchBoard';
import { MatchEventModal } from '../../components/match/MatchEventModal';
import { getEventPresentation, MatchTimeline } from '../../components/match/MatchTimeline';
import { ConfirmDeleteMatchModal } from '../../components/tournament/ConfirmDeleteMatchModal';
import { PlayerAvatar, TeamCrest } from '../../components/tournament/TournamentVisuals';
import {
  addMatchEvent,
  deleteMatch,
  deleteMatchEvent,
  finishMatch,
  getMatchById,
  getTournaments,
  startMatch,
  updateFinishedMatchResult,
  updateMatchEvent,
} from '../../services/auth';
import { getStatusBadgeStyle } from '../../utils/tournamentTheme';
import { buildTournamentUrl } from '../../utils/tournamentRoutes';
import { useToast } from '../../context/ToastContext';

export const MATCH_UPDATED_EVENT = 'athleets:match-updated';
export const MATCH_UPDATED_STORAGE_KEY = 'athleets_last_match_update';

function dispatchMatchUpdated(matchObj) {
  if (!matchObj?.id) return;
  const detail = {
    matchId: matchObj.id,
    tournamentId: matchObj.tournamentId || matchObj.tournament?.id || null,
    stage: matchObj.stage || null,
    status: matchObj.status || null,
    at: Date.now(),
  };
  try {
    window.dispatchEvent(new CustomEvent(MATCH_UPDATED_EVENT, { detail }));
  } catch {
    // Ignore CustomEvent errors
  }
  try {
    localStorage.setItem(MATCH_UPDATED_STORAGE_KEY, JSON.stringify(detail));
  } catch {
    // Ignore storage quota errors
  }
}

export function MatchCenter() {
  const { matchId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [allTournaments, setAllTournaments] = useState([]);

  useEffect(() => {
    let active = true;
    getTournaments()
      .then((res) => {
        if (active && Array.isArray(res?.tournaments)) {
          setAllTournaments(res.tournaments);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const [match, setMatch] = useState(null);
  const [canManage, setCanManage] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');
  const [propagationWarning, setPropagationWarning] = useState('');
  const [downstreamSummary, setDownstreamSummary] = useState([]);

  const [eventModalMode, setEventModalMode] = useState(null); // 'GOAL' | 'YELLOW_CARD' | 'RED_CARD' | null
  const [editingEvent, setEditingEvent] = useState(null);
  const [deletingEvent, setDeletingEvent] = useState(null);
  const [confirmFinishOpen, setConfirmFinishOpen] = useState(false);

  // Edit finished match result modal state
  const [editResultOpen, setEditResultOpen] = useState(false);
  const autoOpenedEditResultRef = useRef(false);
  const [deleteMatchOpen, setDeleteMatchOpen] = useState(false);
  const [deletingMatch, setDeletingMatch] = useState(false);
  const [deleteMatchError, setDeleteMatchError] = useState('');

  const loadMatch = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await getMatchById(matchId);
      setMatch(data?.match || null);
      setCanManage(Boolean(data?.canManage));
    } catch (err) {
      setError(err.message || 'Unable to load match details.');
    } finally {
      setLoading(false);
    }
  }, [matchId]);

  useEffect(() => {
    const incomingReturn = location.state?.returnTo;
    if (
      matchId &&
      typeof incomingReturn === 'string' &&
      incomingReturn.startsWith('/tournaments/')
    ) {
      try {
        sessionStorage.setItem(`athleets_match_return:${matchId}`, incomingReturn);
      } catch {
        // Ignore sessionStorage errors
      }
    }
  }, [matchId, location.state]);

  const savedTournamentReturn = useMemo(() => {
    const incoming = location.state?.returnTo;
    if (typeof incoming === 'string' && incoming.startsWith('/tournaments/')) {
      return incoming;
    }
    if (!matchId) return '';
    try {
      const stored = sessionStorage.getItem(`athleets_match_return:${matchId}`);
      return stored && stored.startsWith('/tournaments/') ? stored : '';
    } catch {
      return '';
    }
  }, [matchId, location.state]);

  const backToMatchesUrl = useMemo(() => {
    if (match?.tournament?.id) {
      return buildTournamentUrl(
        match.tournament,
        'matches',
        allTournaments
      );
    }
    if (savedTournamentReturn) {
      return savedTournamentReturn;
    }
    return '/tournaments';
  }, [match?.tournament, allTournaments, savedTournamentReturn]);

  useEffect(() => {
    setActionError('');
    setActionSuccess('');
    setConfirmFinishOpen(false);
    setEventModalMode(null);
    setEditingEvent(null);
    setDeletingEvent(null);
    loadMatch();
  }, [loadMatch]);

  async function handleStartMatch() {
    if (actionLoading || !match) return;
    if (match.tournament?.status !== 'ONGOING') {
      const msg = 'Cannot start this match because its tournament is not in progress.';
      setActionError(msg);
      toast.error(msg);
      return;
    }
    setActionError('');
    setActionSuccess('');
    setActionLoading(true);
    try {
      const res = await startMatch(match.id);
      if (res?.match) setMatch(res.match);
      dispatchMatchUpdated(res?.match || { ...match, status: 'LIVE' });
      const msg = res?.message || 'Match is now LIVE.';
      setActionSuccess(msg);
      toast.success(msg);
    } catch (err) {
      const errMsg = err.message || 'Failed to start match.';
      setActionError(errMsg);
      toast.error(errMsg);
    } finally {
      setActionLoading(false);
    }
  }

  async function handleSaveEvent(payload, eventIdToUpdate = null) {
    setActionError('');
    setActionSuccess('');
    const res = eventIdToUpdate
      ? await updateMatchEvent(match.id, eventIdToUpdate, payload)
      : await addMatchEvent(match.id, payload);
    if (res?.match) {
      setMatch(res.match);
      dispatchMatchUpdated(res.match);
    } else {
      await loadMatch();
      dispatchMatchUpdated(match);
    }
    const msg =
      res?.message || (eventIdToUpdate ? 'Match event updated.' : 'Match event recorded.');
    setActionSuccess(msg);
    toast.success(msg);
  }

  async function handleConfirmDeleteEvent() {
    if (actionLoading || !match || !deletingEvent?.id) return;
    setActionError('');
    setActionSuccess('');
    setActionLoading(true);
    try {
      const res = await deleteMatchEvent(match.id, deletingEvent.id);
      if (res?.match) {
        setMatch(res.match);
        dispatchMatchUpdated(res.match);
      } else {
        await loadMatch();
        dispatchMatchUpdated(match);
      }
      setDeletingEvent(null);
      const delMsg = res?.message || 'Match event deleted and score recalculated.';
      setActionSuccess(delMsg);
      toast.success(delMsg);
    } catch (err) {
      const errMsg = err.message || 'Failed to delete match event.';
      setActionError(errMsg);
      toast.error(errMsg);
    } finally {
      setActionLoading(false);
    }
  }

  function openEditResultDialog() {
    if (!match || !canManage || match.status !== 'FINISHED') return;
    setEditResultOpen(true);
  }

  useEffect(() => {
    if (
      location.state?.openEditResult &&
      !autoOpenedEditResultRef.current &&
      !loading &&
      canManage &&
      match?.status === 'FINISHED'
    ) {
      autoOpenedEditResultRef.current = true;
      setEditResultOpen(true);
    }
  }, [location.state, loading, canManage, match]);

  async function handleSaveFinishedResult(payload) {
    if (actionLoading || !match || !canManage || match.status !== 'FINISHED') return;

    setActionError('');
    setActionSuccess('');
    setPropagationWarning('');
    setDownstreamSummary([]);
    setActionLoading(true);
    try {
      const res = await updateFinishedMatchResult(match.id, payload);
      if (res?.match) {
        setMatch(res.match);
        dispatchMatchUpdated(res.match);
      } else {
        await loadMatch();
        dispatchMatchUpdated(match);
      }
      setEditResultOpen(false);
      if (res?.propagationWarning) {
        setPropagationWarning(res.propagationWarning);
        toast.warning?.(res.propagationWarning) ?? toast.error(res.propagationWarning);
      } else {
        const updatedList = Array.isArray(res?.updatedDownstreamMatches)
          ? res.updatedDownstreamMatches
          : [];
        setDownstreamSummary(updatedList);
        const msg =
          updatedList.length > 0
            ? `Match result updated and ${updatedList.length} downstream fixture${updatedList.length === 1 ? '' : 's'} synchronized.`
            : res?.message || 'Finished match result updated.';
        setActionSuccess(msg);
        toast.success(msg);
      }
    } catch (err) {
      const errMsg = err.message || 'Failed to update finished match result.';
      setActionError(errMsg);
      toast.error(errMsg);
      setEditResultOpen(false);
    } finally {
      setActionLoading(false);
    }
  }

  async function handleConfirmFinish() {
    if (actionLoading || !match) return;
    setActionError('');
    setActionSuccess('');
    setActionLoading(true);
    try {
      const res = await finishMatch(match.id);
      if (res?.match) setMatch(res.match);
      dispatchMatchUpdated(res?.match || { ...match, status: 'FINISHED' });
      setConfirmFinishOpen(false);
      const finishMsg = res?.message || 'Match finished and final result saved.';
      setActionSuccess(finishMsg);
      toast.success(finishMsg);
    } catch (err) {
      const errMsg = err.message || 'Failed to finish match.';
      setActionError(errMsg);
      toast.error(errMsg);
    } finally {
      setActionLoading(false);
    }
  }

  // Group persisted events by playerId to display live badges alongside squad lineups
  const playerEventBadges = useMemo(() => {
    const map = new Map();
    for (const ev of match?.events || []) {
      if (!ev.playerId) continue;
      if (!map.has(ev.playerId)) {
        map.set(ev.playerId, { goals: 0, ownGoals: 0, yellow: 0, red: 0, assists: 0 });
      }
      const stat = map.get(ev.playerId);
      if (ev.type === 'GOAL' || ev.type === 'PENALTY_GOAL') stat.goals += 1;
      else if (ev.type === 'OWN_GOAL') stat.ownGoals += 1;
      else if (ev.type === 'YELLOW_CARD') stat.yellow += 1;
      else if (ev.type === 'RED_CARD') stat.red += 1;

      if (ev.assistPlayerId) {
        if (!map.has(ev.assistPlayerId)) {
          map.set(ev.assistPlayerId, { goals: 0, ownGoals: 0, yellow: 0, red: 0, assists: 0 });
        }
        map.get(ev.assistPlayerId).assists += 1;
      }
    }
    return map;
  }, [match?.events]);

  if (loading) {
    return (
      <div className="flex min-h-[260px] items-center justify-center rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
        <div className="flex items-center gap-3 text-sm font-semibold text-[#213448]">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#94B4C1] border-t-[#213448]" />
          Loading Match Center...
        </div>
      </div>
    );
  }

  if (error || !match) {
    return (
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error || 'Match not found.'}
        </div>
        <Link
          to={backToMatchesUrl}
          data-testid="back-to-matches-link"
          className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#213448] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#547792]"
        >
          <svg
            className="h-4 w-4 shrink-0"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            aria-hidden="true"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
          </svg>
          <span>Back to Matches</span>
        </Link>
      </div>
    );
  }

  const isLive = match.status === 'LIVE';
  const isScheduled = match.status === 'SCHEDULED';
  const isFinished = match.status === 'FINISHED';
  const tournamentStatus = match.tournament?.status;
  const isTournamentInProgress = tournamentStatus === 'ONGOING';
  const tournamentStatusInfo = getStatusBadgeStyle(tournamentStatus);

  return (
    <div className="min-w-0 space-y-6">
      {/* Redesigned Athleets x 1337 Match Board */}
      <MatchBoard
        match={match}
        allTournaments={allTournaments}
        backToMatchesUrl={backToMatchesUrl}
        onRefresh={loadMatch}
      />

      {/* Alerts */}
      {actionError && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
        >
          {actionError}
        </div>
      )}
      {propagationWarning && (
        <div
          role="alert"
          data-testid="propagation-warning-banner"
          className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-950"
        >
          {propagationWarning}
        </div>
      )}
      {actionSuccess && (
        <div
          role="status"
          className="rounded-xl border border-[#94B4C1] bg-[#EAE0CF]/45 px-4 py-3 text-sm font-semibold text-[#213448]"
        >
          <p>{actionSuccess}</p>
          {downstreamSummary.length > 0 && (
            <ul className="mt-1.5 space-y-0.5 text-xs font-medium text-[#547792]">
              {downstreamSummary.map((d) => (
                <li key={d.id}>
                  • {d.stageLabel}: {d.homeTeam?.name || 'Home'} vs {d.awayTeam?.name || 'Away'}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Organizer Live Management Bar (STRICTLY hidden for PLAYER or unauthorized BDS) */}
      {canManage && (
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="text-xs font-medium text-[#547792]">Match Controls</p>
              <h3 className="mt-0.5 text-base font-bold text-[#213448]">
                {isScheduled
                  ? isTournamentInProgress
                    ? 'Ready to Kick Off'
                    : 'Match Start Unavailable'
                  : isLive
                    ? 'Match In Progress — Live Event Controls'
                    : isFinished
                      ? 'Match Finished — Result & Event Corrections'
                      : `Match Status: ${match.status}`}
              </h3>
              <p className="mt-0.5 text-xs text-[#547792]">
                {isScheduled
                  ? isTournamentInProgress
                    ? 'Start the match to unlock live goal, assist, yellow card, and red card recording.'
                    : `Cannot start this match because its tournament is not in progress (current tournament status: ${tournamentStatusInfo.label}).`
                  : isLive
                    ? 'Every goal event recalculates the score automatically. Click Finish Match when full-time is reached.'
                    : isFinished
                      ? 'This match remains FINISHED. Use Edit Result to adjust the official final score (including forfeit decisions) without altering recorded events, or edit recorded events in the timeline below.'
                      : 'Event entry is disabled for cancelled matches.'}
              </p>
              {isScheduled && !isTournamentInProgress && (
                <div
                  role="status"
                  data-testid="match-start-blocked-notice"
                  className="mt-2.5 flex flex-wrap items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-medium text-amber-950"
                >
                  <span>
                    Cannot start this match because its tournament is not in progress.
                  </span>
                  {match.tournament?.id && (
                    <Link
                      to={buildTournamentUrl(match.tournament)}
                      className="font-bold text-[#213448] underline underline-offset-2 hover:text-[#547792]"
                    >
                      Open Tournament Lifecycle &rarr;
                    </Link>
                  )}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 gap-2 min-[400px]:grid-cols-2 sm:flex sm:flex-wrap sm:gap-2.5">
              {isScheduled && (
                <Button
                  size="sm"
                  data-testid="start-match-button"
                  loading={actionLoading}
                  disabled={!isTournamentInProgress || actionLoading}
                  title={
                    !isTournamentInProgress
                      ? 'Cannot start this match because its tournament is not in progress.'
                      : 'Start match'
                  }
                  onClick={handleStartMatch}
                  className="min-[400px]:col-span-2 sm:!w-auto"
                >
                  Start Match
                </Button>
              )}

              {isLive && (
                <>
                  <Button
                    size="sm"
                    onClick={() => setEventModalMode('GOAL')}
                    className="sm:!w-auto"
                  >
                    + Add Goal
                  </Button>
                  <Button
                    size="sm"
                    variant="cream"
                    onClick={() => setEventModalMode('YELLOW_CARD')}
                    className="sm:!w-auto"
                  >
                    + Add Yellow Card
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setEventModalMode('RED_CARD')}
                    className="border-red-300 text-red-700 hover:bg-red-50 sm:!w-auto"
                  >
                    + Add Red Card
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => setConfirmFinishOpen(true)}
                    className="sm:!w-auto"
                  >
                    Finish Match
                  </Button>
                </>
              )}

              {isFinished && (
                <Button
                  size="sm"
                  data-testid="edit-finished-result-btn"
                  disabled={actionLoading}
                  onClick={openEditResultDialog}
                  className="sm:!w-auto"
                >
                  Edit Result
                </Button>
              )}

              <button
                type="button"
                data-testid="match-center-delete-btn"
                disabled={actionLoading || deletingMatch}
                onClick={() => {
                  setDeleteMatchError('');
                  setDeleteMatchOpen(true);
                }}
                className="inline-flex min-h-[36px] cursor-pointer items-center justify-center rounded-xl border border-red-200 bg-red-50 px-3.5 py-1.5 text-xs font-bold text-red-700 transition hover:border-red-300 hover:bg-red-100 disabled:opacity-50"
              >
                Delete Match
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Chronological Timeline (Edit/Delete enabled for authorized managers while LIVE or FINISHED) */}
      <MatchTimeline
        events={match.events || []}
        homeTeamId={match.homeTeamId}
        isFinished={isFinished}
        canEditEvents={canManage && (isLive || isFinished)}
        onEditEvent={(ev) => {
          setEventModalMode(null);
          setEditingEvent(ev);
        }}
        onDeleteEvent={(ev) => setDeletingEvent(ev)}
      />

      {/* Team Squad Lineups */}
      <div className="grid gap-5 lg:grid-cols-2">
        {[
          { team: match.homeTeam, label: 'Home Squad' },
          { team: match.awayTeam, label: 'Away Squad' },
        ].map(({ team, label }) => {
          const members = team?.members || [];
          return (
            <section
              key={team?.id || label}
              className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs"
            >
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 bg-slate-50 px-5 py-3.5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <TeamCrest team={team} size="sm" />
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#547792]">
                      {label}
                    </p>
                    <h4 className="truncate text-sm font-extrabold text-[#213448]">
                      {team?.name || 'Club'}
                    </h4>
                  </div>
                </div>
                <span className="rounded-full bg-[#213448] px-2.5 py-0.5 text-[10px] font-bold text-[#EAE0CF]">
                  {members.length} players
                </span>
              </div>

              {members.length === 0 ? (
                <p className="p-5 text-xs text-[#547792]">No registered players on roster yet.</p>
              ) : (
                <ul className="divide-y divide-slate-100 p-4">
                  {members.map((member) => {
                    const p = member.user;
                    const uid = p?.id || member.userId;
                    const stats = playerEventBadges.get(uid);
                    const fullName = p
                      ? `${p.firstName || ''} ${p.lastName || ''}`.trim() || p.intraLogin || 'Player'
                      : 'Player';

                    return (
                      <li key={member.id || uid} className="flex items-center justify-between gap-2 py-2.5">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <PlayerAvatar key={uid} player={p} size="xs" />
                          <div className="min-w-0">
                            <p className="truncate text-xs font-bold text-[#213448]">
                              {fullName}
                              {member.role === 'CAPTAIN' && (
                                <span className="ml-1.5 rounded bg-[#213448] px-1 py-0.5 text-[9px] font-bold text-[#EAE0CF]">
                                  C
                                </span>
                              )}
                            </p>
                            {p?.intraLogin && (
                              <p className="truncate font-mono text-[10px] text-[#547792]">
                                @{p.intraLogin}
                              </p>
                            )}
                          </div>
                        </div>

                        {stats && (
                          <div className="flex shrink-0 flex-wrap items-center gap-1 text-[10px] font-bold">
                            {stats.goals > 0 && (
                              <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-emerald-800">
                                {stats.goals}G
                              </span>
                            )}
                            {stats.assists > 0 && (
                              <span className="rounded bg-[#EAE0CF] px-1.5 py-0.5 text-[#213448]">
                                {stats.assists}A
                              </span>
                            )}
                            {stats.yellow > 0 && (
                              <span className="rounded bg-yellow-100 px-1.5 py-0.5 text-yellow-900">
                                {stats.yellow}YC
                              </span>
                            )}
                            {stats.red > 0 && (
                              <span className="rounded bg-red-100 px-1.5 py-0.5 text-red-900">
                                {stats.red}RC
                              </span>
                            )}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          );
        })}
      </div>

      {/* Add or Edit Goal / Card Modal (organizer LIVE only) */}
      <MatchEventModal
        open={Boolean(eventModalMode) || Boolean(editingEvent)}
        mode={eventModalMode}
        initialEvent={editingEvent}
        match={match}
        onClose={() => {
          setEventModalMode(null);
          setEditingEvent(null);
        }}
        onSave={handleSaveEvent}
      />

      {/* Delete Match Event Confirmation Dialog */}
      {deletingEvent && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-event-dialog-title"
          onClick={() => {
            if (!actionLoading) setDeletingEvent(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#213448]/60 p-3 backdrop-blur-[2px] sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
          >
            <div className="shrink-0 bg-[#213448] px-4 py-3.5 text-white sm:px-5 sm:py-4">
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#94B4C1]">
                Confirm Event Removal
              </p>
              <h3 id="delete-event-dialog-title" className="mt-0.5 text-base font-extrabold sm:text-lg">
                Delete Match Event?
              </h3>
            </div>

            <div className="space-y-4 overflow-y-auto p-4 text-sm text-[#213448] sm:p-5">
              <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                <PlayerAvatar
                  key={deletingEvent.player?.id || deletingEvent.id}
                  player={deletingEvent.player}
                  size="sm"
                />
                <div className="min-w-0">
                  <p className="truncate text-sm font-extrabold text-[#213448]">
                    {getEventPresentation(deletingEvent).label}
                    {typeof deletingEvent.minute === 'number' ? ` · ${deletingEvent.minute}'` : ''}
                  </p>
                  <p className="truncate text-xs text-[#547792]">
                    {`${deletingEvent.player?.firstName || ''} ${deletingEvent.player?.lastName || ''}`.trim() ||
                      deletingEvent.player?.intraLogin ||
                      'Player'}{' '}
                    ({deletingEvent.team?.name || 'Team'})
                  </p>
                </div>
              </div>

              <p className="text-xs leading-relaxed text-[#547792]">
                Only this selected event will be deleted. The match score and tournament player
                statistics will automatically recalculate from the remaining persisted events.
              </p>

              <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-3 sm:flex-row sm:justify-end">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={actionLoading}
                  onClick={() => setDeletingEvent(null)}
                  className="sm:!w-auto"
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  size="sm"
                  loading={actionLoading}
                  onClick={handleConfirmDeleteEvent}
                  className="bg-red-700 hover:bg-red-800 sm:!w-auto"
                >
                  {actionLoading ? 'Deleting...' : 'Confirm Delete'}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Finish Match Confirmation Dialog */}
      {confirmFinishOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="finish-match-dialog-title"
          onClick={() => {
            if (!actionLoading) setConfirmFinishOpen(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#213448]/60 p-3 backdrop-blur-[2px] sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
          >
            <div className="shrink-0 bg-[#213448] px-4 py-3.5 text-white sm:px-5 sm:py-4">
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#94B4C1]">
                Confirm Match Completion
              </p>
              <h3 id="finish-match-dialog-title" className="mt-0.5 text-base font-extrabold sm:text-lg">
                Finish Match &amp; Lock Final Score?
              </h3>
            </div>

            <div className="space-y-4 overflow-y-auto p-4 text-sm text-[#213448] sm:p-5">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-center">
                <p className="break-words font-extrabold">
                  {match.homeTeam?.name} {match.homeScore ?? 0} – {match.awayScore ?? 0}{' '}
                  {match.awayTeam?.name}
                </p>
                <p className="mt-1 text-xs text-[#547792]">
                  {(match.events || []).length} recorded match event
                  {(match.events || []).length === 1 ? '' : 's'}
                </p>
              </div>

              <p className="text-xs leading-relaxed text-[#547792]">
                Finishing this match sets status to <strong>FINISHED</strong>, saves the final
                result to tournament standings and statistics, and disables further live event entry.
              </p>

              <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-3 sm:flex-row sm:justify-end">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={actionLoading}
                  onClick={() => setConfirmFinishOpen(false)}
                  className="sm:!w-auto"
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  size="sm"
                  loading={actionLoading}
                  onClick={handleConfirmFinish}
                  className="sm:!w-auto"
                >
                  {actionLoading ? 'Finishing...' : 'Confirm Finish Match'}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Finished Match Result Modal (Score + Goal Events + Knockout Impact) */}
      <EditFinishedResultModal
        open={editResultOpen && isFinished && canManage}
        match={match}
        loading={actionLoading}
        onClose={() => {
          if (!actionLoading) setEditResultOpen(false);
        }}
        onSubmit={handleSaveFinishedResult}
      />

      <ConfirmDeleteMatchModal
        open={deleteMatchOpen && canManage}
        match={match}
        deleting={deletingMatch}
        error={deleteMatchError}
        onCancel={() => {
          if (!deletingMatch) {
            setDeleteMatchError('');
            setDeleteMatchOpen(false);
          }
        }}
        onConfirm={async (confirmCascade = false) => {
          if (!match?.id || deletingMatch) return;
          setDeleteMatchError('');
          setDeletingMatch(true);
          try {
            const res = await deleteMatch(match.id, { confirmCascade });
            setDeleteMatchOpen(false);
            toast.success(res?.message || 'Match deleted successfully.');
            navigate(backToMatchesUrl);
          } catch (err) {
            const msg = err.message || 'Failed to delete match.';
            setDeleteMatchError(msg);
            toast.error(msg);
          } finally {
            setDeletingMatch(false);
          }
        }}
      />
    </div>
  );
}
