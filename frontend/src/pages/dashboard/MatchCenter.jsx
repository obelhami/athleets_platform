import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Button } from '../../components/Button';
import { MatchEventModal } from '../../components/match/MatchEventModal';
import { getEventPresentation, MatchTimeline } from '../../components/match/MatchTimeline';
import { PlayerAvatar, TeamCrest } from '../../components/tournament/TournamentVisuals';
import {
  addMatchEvent,
  deleteMatchEvent,
  finishMatch,
  getMatchById,
  startMatch,
  updateMatchEvent,
} from '../../services/auth';
import { formatMatchKickoff } from '../../utils/matchSchedule';
import { getStatusBadgeStyle } from '../../utils/tournamentTheme';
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

const STATUS_BANNER = {
  SCHEDULED: {
    label: 'SCHEDULED',
    badgeClasses: 'border-[#EAE0CF]/50 bg-[#EAE0CF]/20 text-[#EAE0CF]',
  },
  LIVE: {
    label: 'LIVE',
    badgeClasses: 'border-emerald-300 bg-emerald-400 text-[#213448]',
  },
  FINISHED: {
    label: 'FINISHED',
    badgeClasses: 'border-white/30 bg-white/15 text-white',
  },
  CANCELLED: {
    label: 'CANCELLED',
    badgeClasses: 'border-red-300/60 bg-red-500/30 text-red-100',
  },
};

export function MatchCenter() {
  const { matchId } = useParams();
  const { toast } = useToast();

  const [match, setMatch] = useState(null);
  const [canManage, setCanManage] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');

  const [eventModalMode, setEventModalMode] = useState(null); // 'GOAL' | 'YELLOW_CARD' | 'RED_CARD' | null
  const [editingEvent, setEditingEvent] = useState(null);
  const [deletingEvent, setDeletingEvent] = useState(null);
  const [confirmFinishOpen, setConfirmFinishOpen] = useState(false);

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
          to="/dashboard/matches"
          className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#213448] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#547792]"
        >
          &larr; Back to Matches
        </Link>
      </div>
    );
  }

  const statusMeta = STATUS_BANNER[match.status] || STATUS_BANNER.SCHEDULED;
  const kickoff = formatMatchKickoff(match.scheduledAt);
  const isLive = match.status === 'LIVE';
  const isScheduled = match.status === 'SCHEDULED';
  const isFinished = match.status === 'FINISHED';
  const tournamentStatus = match.tournament?.status;
  const isTournamentInProgress = tournamentStatus === 'ONGOING';
  const tournamentStatusInfo = getStatusBadgeStyle(tournamentStatus);

  const winnerName =
    isFinished && match.winnerTeamId
      ? match.winnerTeamId === match.homeTeamId
        ? match.homeTeam?.name
        : match.awayTeam?.name
      : null;

  return (
    <div className="space-y-6">
      {/* Match Broadcast Header */}
      <section className="relative overflow-hidden rounded-2xl border border-[#213448]/15 bg-gradient-to-br from-[#142038] via-[#213448] to-[#2c4761] p-5 text-white shadow-md sm:p-7">
        <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#94B4C1] via-[#EAE0CF] to-[#547792]" />

        <div className="relative space-y-6">
          {/* Top Breadcrumb + Refresh */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <Link
                to="/dashboard/matches"
                className="inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-[#EAE0CF] transition hover:bg-white/15"
              >
                &larr; Matches
              </Link>
              {match.tournament && (
                <Link
                  to={`/dashboard/tournaments/${match.tournament.id}`}
                  className="inline-flex min-h-[34px] max-w-full items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-[#94B4C1] transition hover:bg-white/15 hover:text-white"
                >
                  <span className="truncate">{match.tournament.name}</span>
                </Link>
              )}
            </div>

            <div className="flex items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-extrabold uppercase tracking-wider ${statusMeta.badgeClasses}`}
              >
                {isLive && (
                  <span className="h-2 w-2 animate-pulse rounded-full bg-red-600" />
                )}
                {statusMeta.label}
              </span>
              <button
                type="button"
                onClick={loadMatch}
                className="inline-flex min-h-[34px] items-center rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/20"
              >
                Refresh
              </button>
            </div>
          </div>

          {/* Competition Meta */}
          <div className="text-center text-xs text-[#94B4C1]">
            <p className="font-bold uppercase tracking-wider text-[#EAE0CF]">
              {match.tournament?.name || 'Tournament'}
              {match.group?.name ? ` · ${match.group.name}` : ''}
              {' · '}
              {(match.stage || 'MATCH').replace(/_/g, ' ')} · Round {match.roundNumber}
              {match.legNumber ? ` · Leg ${match.legNumber}` : ''}
            </p>
            <p className="mt-1">
              {kickoff ? `Kickoff: ${kickoff.full}` : 'Kickoff schedule: Not scheduled'}
            </p>
          </div>

          {/* Scoreboard */}
          <div className="grid grid-cols-1 items-center gap-4 rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur-xs sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:p-6">
            {/* Home Team */}
            <div className="flex min-w-0 items-center justify-center gap-3 sm:justify-end sm:text-right">
              <div className="order-2 min-w-0 sm:order-1">
                <p className="break-words text-base font-extrabold tracking-tight text-white sm:text-xl lg:text-2xl">
                  {match.homeTeam?.name || 'Home Club'}
                </p>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#94B4C1]">
                  Home Team
                </p>
              </div>
              <div className="order-1 shrink-0 sm:order-2">
                <TeamCrest team={match.homeTeam} size="lg" />
              </div>
            </div>

            {/* Large Score Box */}
            <div className="mx-auto flex shrink-0 flex-col items-center justify-center rounded-2xl border border-white/20 bg-[#142038] px-5 py-2.5 shadow-lg sm:px-6 sm:py-3">
              <span className="whitespace-nowrap text-3xl font-black tracking-widest text-[#EAE0CF] sm:text-4xl">
                {match.homeScore ?? 0} <span className="text-[#94B4C1]">–</span> {match.awayScore ?? 0}
              </span>
              <span className="mt-1 text-[10px] font-bold uppercase tracking-widest text-[#94B4C1]">
                {isLive ? 'Live Score' : isFinished ? 'Final Score' : 'Score'}
              </span>
            </div>

            {/* Away Team */}
            <div className="flex min-w-0 items-center justify-center gap-3 sm:justify-start sm:text-left">
              <div className="shrink-0">
                <TeamCrest team={match.awayTeam} size="lg" />
              </div>
              <div className="min-w-0">
                <p className="break-words text-base font-extrabold tracking-tight text-white sm:text-xl lg:text-2xl">
                  {match.awayTeam?.name || 'Away Club'}
                </p>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#94B4C1]">
                  Away Team
                </p>
              </div>
            </div>
          </div>

          {isFinished && (
            <div className="flex flex-wrap items-center justify-center gap-2.5 text-center">
              <span className="inline-flex items-center gap-2 rounded-full border border-[#EAE0CF]/40 bg-[#EAE0CF]/15 px-4 py-1 text-xs font-extrabold text-[#EAE0CF]">
                {winnerName ? `Full Time · Winner: ${winnerName}` : 'Full Time · Match Drawn'}
              </span>
              {match.stage === 'GROUP' && match.tournament?.id && (
                <Link
                  to={`/dashboard/tournaments/${match.tournament.id}`}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#EAE0CF] px-3.5 py-1 text-xs font-extrabold text-[#213448] transition hover:bg-white"
                >
                  View Standings &amp; Knockout Bracket &rarr;
                </Link>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Alerts */}
      {actionError && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
        >
          {actionError}
        </div>
      )}
      {actionSuccess && (
        <div
          role="status"
          className="rounded-xl border border-[#94B4C1] bg-[#EAE0CF]/45 px-4 py-3 text-sm font-semibold text-[#213448]"
        >
          {actionSuccess}
        </div>
      )}

      {/* Organizer Live Management Bar (STRICTLY hidden for PLAYER or unauthorized BDS) */}
      {canManage && (
        <section className="rounded-2xl border-2 border-[#213448] bg-white p-5 shadow-2xs">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#547792]">
                Match Control Panel
              </p>
              <h3 className="mt-0.5 text-base font-extrabold text-[#213448]">
                {isScheduled
                  ? isTournamentInProgress
                    ? 'Ready to Kick Off'
                    : 'Match Start Unavailable'
                  : isLive
                    ? 'Match In Progress — Live Event Controls'
                    : isFinished
                      ? 'Match Finished — Post-Match Event Corrections Available'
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
                      ? 'This match remains FINISHED. You can still edit or delete recorded events in the timeline below to correct scores, standings, and statistics.'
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
                      to={`/dashboard/tournaments/${match.tournament.id}`}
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
    </div>
  );
}
