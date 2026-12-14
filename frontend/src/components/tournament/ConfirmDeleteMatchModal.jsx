import { useEffect, useState } from 'react';
import { getMatchDeletePreview } from '../../services/auth';
import {
  formatMatchKickoff,
  getMatchDisplayStatus,
  getMatchStatusBadge,
} from '../../utils/matchSchedule';
import { Button } from '../Button';
import { TeamCrest } from './TournamentVisuals';

/**
 * Confirmation dialog for deleting a match (BDS / SUPER_USER only).
 * Inspects downstream knockout bracket impact on open so managers never silently
 * invalidate or destroy downstream live/finished knockout fixtures.
 */
export function ConfirmDeleteMatchModal({
  open,
  match,
  deleting = false,
  error = '',
  onConfirm,
  onCancel,
}) {
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [previewError, setPreviewError] = useState('');
  const [impact, setImpact] = useState(null);
  const [acknowledgeCascade, setAcknowledgeCascade] = useState(false);

  useEffect(() => {
    let active = true;
    if (!open || !match?.id) {
      setImpact(null);
      setPreviewError('');
      setAcknowledgeCascade(false);
      return undefined;
    }

    setLoadingPreview(true);
    setPreviewError('');
    setAcknowledgeCascade(false);
    getMatchDeletePreview(match.id)
      .then((res) => {
        if (!active) return;
        setImpact(res?.impact || null);
      })
      .catch((err) => {
        if (!active) return;
        setPreviewError(err.message || 'Unable to inspect knockout bracket impact.');
      })
      .finally(() => {
        if (active) setLoadingPreview(false);
      });

    return () => {
      active = false;
    };
  }, [open, match?.id]);

  useEffect(() => {
    if (!open) return undefined;
    function onKeyDown(event) {
      if (event.key === 'Escape' && !deleting && typeof onCancel === 'function') {
        onCancel();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, deleting, onCancel]);

  if (!open || !match) return null;

  const displayStatus = getMatchDisplayStatus(match);
  const badge = getMatchStatusBadge(displayStatus);
  const kickoff = formatMatchKickoff(match.scheduledAt);
  const eventsCount = impact?.eventsCount ?? match._count?.events ?? match.events?.length ?? 0;
  const downstreamMatches = impact?.downstreamMatches || [];
  const hasDownstreamImpact = Boolean(impact?.hasDownstreamImpact && downstreamMatches.length > 0);
  const hasLiveOrFinishedDownstream = Boolean(impact?.hasLiveOrFinishedDownstream);

  const stageLabel = (match.stage || 'MATCH').replace(/_/g, ' ');
  const homeName = match.homeTeam?.name || 'Home Club';
  const awayName = match.awayTeam?.name || 'Away Club';

  const canConfirm =
    !deleting &&
    !loadingPreview &&
    (!hasLiveOrFinishedDownstream || acknowledgeCascade);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-delete-match-title"
      data-testid="confirm-delete-match-modal"
      onClick={() => {
        if (!deleting && typeof onCancel === 'function') onCancel();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#213448]/65 p-3 backdrop-blur-[2px] sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
      >
        {/* Header */}
        <div className="shrink-0 bg-gradient-to-r from-[#213448] to-[#547792] px-4 py-3.5 text-white sm:px-5 sm:py-4">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#EAE0CF]/80">
            Permanent Match Deletion
          </p>
          <h3
            id="confirm-delete-match-title"
            className="mt-0.5 text-base font-extrabold tracking-tight sm:text-lg"
          >
            Delete {homeName} vs {awayName}?
          </h3>
        </div>

        {/* Body */}
        <div className="space-y-4 overflow-y-auto p-4 sm:p-5">
          {/* Match Summary Card */}
          <div className="rounded-xl border border-slate-200 bg-[#F7F9FB] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="font-semibold text-[#547792]">
                {match.tournament?.name ? `${match.tournament.name} · ` : ''}
                {stageLabel} · Round {match.roundNumber || 1}
              </span>
              <span
                className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${badge.lightClasses}`}
              >
                {badge.shortLabel}
              </span>
            </div>

            <div className="mt-3 flex items-center justify-between gap-2">
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <TeamCrest team={match.homeTeam} size="sm" />
                <span className="truncate text-sm font-bold text-[#213448]">{homeName}</span>
              </div>
              <span className="shrink-0 rounded-lg bg-[#213448] px-2.5 py-1 text-xs font-bold text-[#EAE0CF] tabular-nums">
                {displayStatus === 'LIVE' || displayStatus === 'FINISHED'
                  ? `${match.homeScore ?? 0} – ${match.awayScore ?? 0}`
                  : 'vs'}
              </span>
              <div className="flex min-w-0 flex-1 items-center justify-end gap-2 text-right">
                <span className="truncate text-sm font-bold text-[#213448]">{awayName}</span>
                <TeamCrest team={match.awayTeam} size="sm" />
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 pt-2.5 text-xs text-[#547792]">
              <span>{kickoff ? kickoff.full : 'Not scheduled yet'}</span>
              {eventsCount > 0 && (
                <span className="font-semibold text-[#213448]">
                  {eventsCount} recorded event{eventsCount === 1 ? '' : 's'}
                </span>
              )}
            </div>
          </div>

          {/* Irreversible Warning */}
          <div className="rounded-xl border border-red-200 bg-red-50/90 px-4 py-3 text-xs leading-relaxed text-red-900">
            <p className="font-bold">This action cannot be undone.</p>
            <p className="mt-1">
              Deleting this match permanently removes it from the database along with its recorded
              goals, assists, and cards. Participating teams, squads, players, and groups remain
              untouched.
            </p>
          </div>

          {/* Downstream Knockout Impact Check */}
          {loadingPreview ? (
            <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-[#547792]">
              <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#94B4C1] border-t-[#213448]" />
              Checking knockout bracket impact...
            </div>
          ) : previewError ? (
            <div
              role="alert"
              className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900"
            >
              {previewError}
            </div>
          ) : hasDownstreamImpact ? (
            <div
              data-testid="delete-match-knockout-warning"
              className="space-y-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950"
            >
              <p className="font-extrabold">
                {hasLiveOrFinishedDownstream
                  ? 'Critical Bracket Warning: Active or Finished Downstream Fixtures Affected'
                  : 'Knockout Bracket Impact: Downstream Fixtures Will Be Removed'}
              </p>
              <p className="leading-relaxed">
                {hasLiveOrFinishedDownstream
                  ? 'Deleting this knockout match invalidates downstream fixture(s) that are already LIVE or FINISHED. Confirming will permanently remove the following downstream match(es) and their events so the bracket remains consistent:'
                  : 'Deleting this knockout match will also remove the following unplayed downstream fixture(s) that depend on this match so no orphaned bracket pairings remain:'}
              </p>

              <ul className="space-y-1.5 rounded-lg border border-amber-200 bg-white/85 p-2.5">
                {downstreamMatches.map((ds) => (
                  <li
                    key={ds.id}
                    className="flex flex-wrap items-center justify-between gap-2 text-[11px]"
                  >
                    <span className="font-bold text-[#213448]">
                      {ds.stageLabel}: {ds.homeTeam?.name || 'Home'} vs {ds.awayTeam?.name || 'Away'}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        ds.status === 'FINISHED' || ds.status === 'LIVE'
                          ? 'bg-red-100 text-red-800'
                          : 'bg-slate-100 text-[#213448]'
                      }`}
                    >
                      {ds.status}
                      {ds.eventsCount > 0 ? ` · ${ds.eventsCount} events` : ''}
                    </span>
                  </li>
                ))}
              </ul>

              {hasLiveOrFinishedDownstream && (
                <label className="flex cursor-pointer items-start gap-2 pt-1 font-semibold text-red-900">
                  <input
                    type="checkbox"
                    checked={acknowledgeCascade}
                    onChange={(e) => setAcknowledgeCascade(e.target.checked)}
                    data-testid="confirm-cascade-checkbox"
                    className="mt-0.5 h-4 w-4 rounded border-red-400 text-red-700 focus:ring-red-600"
                  />
                  <span>
                    I understand this will permanently delete this match and the affected{' '}
                    {downstreamMatches.length} downstream fixture
                    {downstreamMatches.length === 1 ? '' : 's'}.
                  </span>
                </label>
              )}
            </div>
          ) : null}

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
            >
              {error}
            </div>
          )}

          {/* Footer Buttons */}
          <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-3 sm:flex-row sm:justify-end">
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="sm:!w-auto"
              disabled={deleting}
              onClick={onCancel}
            >
              Cancel
            </Button>
            <button
              type="button"
              disabled={!canConfirm}
              onClick={() => onConfirm(hasDownstreamImpact)}
              data-testid="confirm-delete-match-btn"
              className="inline-flex min-h-[38px] cursor-pointer items-center justify-center rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {deleting
                ? 'Deleting...'
                : hasDownstreamImpact
                  ? `Delete Match & ${downstreamMatches.length} Downstream`
                  : 'Delete Match'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
