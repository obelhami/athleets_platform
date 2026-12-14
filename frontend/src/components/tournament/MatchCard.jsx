import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Button } from '../Button';
import {
  combineLocalDateAndTimeToIso,
  formatMatchKickoff,
  getFinishedMatchWeightClasses,
  getMatchDisplayStatus,
  getMatchStatusBadge,
  splitIsoToLocalDateAndTime,
} from '../../utils/matchSchedule';
import { TeamCrest } from './TournamentVisuals';

/**
 * Reusable responsive football match card.
 * - Read-only when canSchedule is false (PLAYER view — zero schedule controls rendered).
 * - Inline date picker + time selector + Save/Reschedule flow when canSchedule is true (BDS / SUPER_USER).
 */
export function MatchCard({
  match,
  theme,
  isLeague = false,
  canSchedule = false,
  myTeamId = '',
  onSaveSchedule,
  onDeleteMatch,
  isNextUpcoming = false,
}) {
  const location = useLocation();
  const displayStatus = getMatchDisplayStatus(match);
  const statusBadge = getMatchStatusBadge(displayStatus);
  const kickoff = formatMatchKickoff(match.scheduledAt);
  const isLive = displayStatus === 'LIVE';
  const showScore = isLive || displayStatus === 'FINISHED';
  const isLocked = ['LIVE', 'FINISHED', 'CANCELLED'].includes(displayStatus);
  const { homeNameClass, awayNameClass, homeScoreClass, awayScoreClass } =
    getFinishedMatchWeightClasses(match);
  const involvesMyTeam =
    Boolean(myTeamId) && (match.homeTeamId === myTeamId || match.awayTeamId === myTeamId);

  const [editing, setEditing] = useState(false);
  const [dateValue, setDateValue] = useState('');
  const [timeValue, setTimeValue] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [savedNotice, setSavedNotice] = useState('');

  useEffect(() => {
    if (!editing) {
      const split = splitIsoToLocalDateAndTime(match.scheduledAt);
      setDateValue(split.date);
      setTimeValue(split.time);
    }
  }, [match.scheduledAt, editing]);

  function openEditor() {
    const split = splitIsoToLocalDateAndTime(match.scheduledAt);
    setDateValue(split.date);
    setTimeValue(split.time);
    setError('');
    setSavedNotice('');
    setEditing(true);
  }

  function closeEditor() {
    setError('');
    setEditing(false);
  }

  async function handleSubmitSchedule(event) {
    event.preventDefault();
    if (saving || typeof onSaveSchedule !== 'function') return;

    setError('');
    setSavedNotice('');

    const combined = combineLocalDateAndTimeToIso(dateValue, timeValue);
    if (combined.error) {
      setError(combined.error);
      return;
    }

    setSaving(true);
    try {
      const res = await onSaveSchedule(match.id, combined.iso);
      setEditing(false);
      setSavedNotice(res?.message || (match.scheduledAt ? 'Match rescheduled.' : 'Match scheduled.'));
    } catch (err) {
      setError(err.message || 'Unable to save schedule.');
    } finally {
      setSaving(false);
    }
  }

  const stageLabel =
    match.stage === 'LIGA'
      ? 'League'
      : match.stage === 'GROUP'
        ? 'Group Stage'
        : (match.stage || 'Match').replace(/_/g, ' ');

  return (
    <article
      className={`min-w-0 overflow-hidden rounded-2xl border transition ${
        isLive
          ? 'border-emerald-300 bg-emerald-50/35 ring-1 ring-emerald-200/80'
          : involvesMyTeam
            ? 'border-[#213448] bg-white shadow-2xs ring-2 ring-[#94B4C1]/45'
            : isNextUpcoming
              ? 'border-[#547792] bg-white shadow-2xs ring-1 ring-[#94B4C1]/40'
              : displayStatus === 'UNSCHEDULED'
                ? 'border-amber-200/90 bg-white shadow-2xs'
                : 'border-slate-200 bg-white shadow-2xs'
      }`}
    >
      {/* Clean Fixture Header Strip */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 border-b px-3.5 py-2.5 text-xs sm:px-4 ${
          isLive
            ? 'border-emerald-200/70 bg-emerald-50/75'
            : 'border-slate-100 bg-[#F7F9FB]/80'
        }`}
      >
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <span className="break-words font-semibold text-[#213448]">
            {stageLabel} · Round {match.roundNumber}
          </span>
          {match.legNumber && (
            <span className="rounded-md bg-slate-200/70 px-1.5 py-0.5 text-[10px] font-semibold text-[#213448]">
              Leg {match.legNumber}
            </span>
          )}
          {!isLeague && match.group?.name && (
            <span className="rounded-md bg-[#EAE0CF]/70 px-1.5 py-0.5 text-[10px] font-semibold text-[#213448]">
              {match.group.name}
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {isNextUpcoming && !isLive && (
            <span className="rounded-full border border-[#94B4C1] bg-[#EAE0CF] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#213448]">
              Next Up
            </span>
          )}
          {isLive ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
              <span className="h-1.5 w-1.5 rounded-full bg-white motion-safe:animate-pulse" />
              Live
            </span>
          ) : (
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${statusBadge.classes}`}
            >
              {statusBadge.shortLabel}
            </span>
          )}
        </div>
      </div>

      {/* Teams & Scoreboard (Clickable link directly to Match Center) */}
      <div className="p-3.5 sm:p-4">
        <Link
          to={`/dashboard/matches/${match.id}`}
          state={{ returnTo: location.pathname }}
          className="group block rounded-xl focus:outline-none focus:ring-2 focus:ring-[#94B4C1]/60"
        >
          {/* Mobile (<sm): clean two-row fixture scoreboard */}
          <div className="space-y-2 sm:hidden">
            <div
              className={`flex items-center justify-between gap-2.5 rounded-xl px-3 py-2 ${
                isLive ? 'bg-white/90' : 'bg-[#F7F9FB]'
              }`}
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <TeamCrest team={match.homeTeam} size="sm" />
                <p
                  className={`line-clamp-2 break-words text-sm leading-tight text-[#213448] group-hover:underline ${homeNameClass}`}
                >
                  {match.homeTeam?.name || 'Home Club'}
                </p>
              </div>
              {showScore ? (
                <span
                  className={`shrink-0 rounded-lg px-2.5 py-1 text-sm tabular-nums ${homeScoreClass} ${
                    isLive ? 'bg-emerald-700 text-white' : 'bg-[#213448] text-[#EAE0CF]'
                  }`}
                >
                  {match.homeScore ?? 0}
                </span>
              ) : null}
            </div>

            <div
              className={`flex items-center justify-between gap-2.5 rounded-xl px-3 py-2 ${
                isLive ? 'bg-white/90' : 'bg-[#F7F9FB]'
              }`}
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <TeamCrest team={match.awayTeam} size="sm" />
                <p
                  className={`line-clamp-2 break-words text-sm leading-tight text-[#213448] group-hover:underline ${awayNameClass}`}
                >
                  {match.awayTeam?.name || 'Away Club'}
                </p>
              </div>
              {showScore ? (
                <span
                  className={`shrink-0 rounded-lg px-2.5 py-1 text-sm tabular-nums ${awayScoreClass} ${
                    isLive ? 'bg-emerald-700 text-white' : 'bg-[#213448] text-[#EAE0CF]'
                  }`}
                >
                  {match.awayScore ?? 0}
                </span>
              ) : null}
            </div>
          </div>

          {/* Tablet & Desktop (sm+): clean 3-column scoreboard */}
          <div className="hidden items-center gap-3 sm:grid sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
            <div className="flex min-w-0 items-center justify-end gap-2.5 text-right">
              <p
                className={`line-clamp-2 break-words text-sm leading-snug text-[#213448] group-hover:underline ${homeNameClass}`}
              >
                {match.homeTeam?.name || 'Home Club'}
              </p>
              <TeamCrest team={match.homeTeam} size="sm" />
            </div>

            <div
              className={`w-fit shrink-0 justify-self-center rounded-xl px-3.5 py-1.5 text-center text-xs tracking-wider tabular-nums ${
                isLive ? 'bg-emerald-700 text-white' : 'bg-[#213448] text-[#EAE0CF]'
              }`}
            >
              {showScore ? (
                <span className="inline-flex items-center gap-1">
                  <span className={homeScoreClass}>{match.homeScore ?? 0}</span>
                  <span className="font-normal opacity-80">–</span>
                  <span className={awayScoreClass}>{match.awayScore ?? 0}</span>
                </span>
              ) : (
                <span className="font-bold">vs</span>
              )}
            </div>

            <div className="flex min-w-0 items-center justify-start gap-2.5 text-left">
              <TeamCrest team={match.awayTeam} size="sm" />
              <p
                className={`line-clamp-2 break-words text-sm leading-snug text-[#213448] group-hover:underline ${awayNameClass}`}
              >
                {match.awayTeam?.name || 'Away Club'}
              </p>
            </div>
          </div>
        </Link>

        {/* Schedule Row */}
        <div className="mt-3.5 flex flex-col gap-2.5 border-t border-slate-100 pt-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            {kickoff ? (
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#213448]">
                <svg
                  aria-hidden="true"
                  className="h-3.5 w-3.5 shrink-0 text-[#547792]"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                  />
                </svg>
                <span className="break-words">{kickoff.full}</span>
              </div>
            ) : (
              <div className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                <span>Not scheduled</span>
              </div>
            )}
          </div>

          <div className="flex flex-col gap-2 min-[380px]:flex-row min-[380px]:flex-wrap min-[380px]:items-center sm:shrink-0">
            <Link
              to={`/dashboard/matches/${match.id}`}
              state={{ returnTo: location.pathname }}
              className="inline-flex min-h-[36px] w-full items-center justify-center rounded-lg border border-[#94B4C1] bg-[#EAE0CF]/40 px-3 py-1.5 text-xs font-bold text-[#213448] transition hover:bg-[#EAE0CF] min-[380px]:w-auto"
            >
              {canSchedule && displayStatus !== 'FINISHED' ? 'Match Control →' : 'Match Center →'}
            </Link>
            {canSchedule && displayStatus === 'FINISHED' && (
              <Link
                to={`/dashboard/matches/${match.id}`}
                state={{ returnTo: location.pathname, openEditResult: true }}
                data-testid="match-card-edit-result"
                className="inline-flex min-h-[36px] w-full items-center justify-center rounded-lg border border-[#213448]/25 bg-white px-3 py-1.5 text-xs font-bold text-[#213448] transition hover:border-[#213448] hover:bg-[#F7F9FB] min-[380px]:w-auto"
              >
                Edit Result
              </Link>
            )}
            {canSchedule && !isLocked && !editing && (
              <Button
                size="sm"
                variant={kickoff ? 'outline' : 'primary'}
                className="!min-h-[36px] min-[380px]:!w-auto !px-3 !py-1.5 !text-xs"
                onClick={openEditor}
              >
                {kickoff ? 'Reschedule' : 'Schedule Match'}
              </Button>
            )}
            {canSchedule && typeof onDeleteMatch === 'function' && (
              <button
                type="button"
                onClick={() => onDeleteMatch(match)}
                data-testid={`delete-match-btn-${match.id}`}
                aria-label={`Delete ${match.homeTeam?.name || 'Home'} vs ${match.awayTeam?.name || 'Away'}`}
                className="inline-flex min-h-[36px] w-full cursor-pointer items-center justify-center rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700 transition hover:border-red-300 hover:bg-red-100 min-[380px]:w-auto"
              >
                Delete
              </button>
            )}
          </div>
        </div>

        {savedNotice && !editing && (
          <div
            role="status"
            className="mt-2.5 rounded-lg border border-[#94B4C1] bg-[#EAE0CF]/40 px-3 py-1.5 text-xs font-semibold text-[#213448]"
          >
            {savedNotice}
          </div>
        )}

        {/* Organizer-only Inline Date & Time Scheduling Form */}
        {canSchedule && !isLocked && editing && (
          <form
            onSubmit={handleSubmitSchedule}
            className="mt-3 space-y-3 rounded-xl border border-[#94B4C1]/60 bg-slate-50/90 p-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-extrabold text-[#213448]">
                {kickoff ? 'Edit Match Schedule' : 'Set Match Date & Kickoff Time'}
              </p>
              <span className="text-[10px] font-semibold text-[#547792]">Explicit schedule</span>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700"
              >
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div className="min-w-0 space-y-1">
                <label
                  htmlFor={`match-date-${match.id}`}
                  className="block text-[11px] font-semibold text-[#213448]"
                >
                  Match Date
                </label>
                <input
                  id={`match-date-${match.id}`}
                  type="date"
                  value={dateValue}
                  onChange={(e) => setDateValue(e.target.value)}
                  required
                  className="w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-[#213448] focus:border-[#213448] focus:outline-none focus:ring-2 focus:ring-[#94B4C1]/40"
                />
              </div>

              <div className="min-w-0 space-y-1">
                <label
                  htmlFor={`match-time-${match.id}`}
                  className="block text-[11px] font-semibold text-[#213448]"
                >
                  Kickoff Time
                </label>
                <input
                  id={`match-time-${match.id}`}
                  type="time"
                  value={timeValue}
                  onChange={(e) => setTimeValue(e.target.value)}
                  required
                  className="w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-[#213448] focus:border-[#213448] focus:outline-none focus:ring-2 focus:ring-[#94B4C1]/40"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                type="submit"
                size="sm"
                loading={saving}
                className="!min-h-[36px] !w-auto !px-4 !text-xs"
              >
                {saving
                  ? 'Saving...'
                  : kickoff
                    ? 'Save Reschedule'
                    : 'Save Schedule'}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={saving}
                onClick={closeEditor}
                className="!min-h-[36px] !w-auto !px-3.5 !text-xs"
              >
                Cancel
              </Button>
            </div>
          </form>
        )}
      </div>
    </article>
  );
}
