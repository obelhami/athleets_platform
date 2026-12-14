import { useEffect, useState } from 'react';
import { getTeamDeletePreview } from '../../services/auth';
import { Button } from '../Button';
import { TeamCrest } from './TournamentVisuals';

/**
 * Confirmation dialog before removing a team from a tournament (BDS / SUPER_USER only).
 * Displays roster/invite cleanup, logo release, affected matches, and knockout cascade warning.
 */
export function ConfirmDeleteTeamModal({
  open,
  tournament,
  team,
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
    if (!open || !tournament?.id || !team?.id) {
      setImpact(null);
      setPreviewError('');
      setAcknowledgeCascade(false);
      return undefined;
    }

    setLoadingPreview(true);
    setPreviewError('');
    setAcknowledgeCascade(false);
    getTeamDeletePreview(tournament.id, team.id)
      .then((res) => {
        if (!active) return;
        setImpact(res?.impact || null);
      })
      .catch((err) => {
        if (!active) return;
        setPreviewError(err.message || 'Unable to inspect team deletion impact.');
      })
      .finally(() => {
        if (active) setLoadingPreview(false);
      });

    return () => {
      active = false;
    };
  }, [open, tournament?.id, team?.id]);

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

  if (!open || !team || !tournament) return null;

  const rosterCount = impact?.rosterCount ?? team._count?.members ?? team.members?.length ?? 0;
  const pendingInvitesCount = impact?.pendingInvitesCount ?? 0;
  const directMatches = impact?.directMatches || [];
  const downstreamMatches = impact?.downstreamKnockoutMatches || [];
  const affectedMatches = [...directMatches, ...downstreamMatches];
  const hasMatchImpact = Boolean(impact?.hasMatchImpact && affectedMatches.length > 0);
  const hasLiveOrFinishedImpact = Boolean(impact?.hasLiveOrFinishedImpact);

  const canConfirm =
    !deleting &&
    !loadingPreview &&
    !previewError &&
    (!hasLiveOrFinishedImpact || acknowledgeCascade);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-delete-team-title"
      data-testid="confirm-delete-team-modal"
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
            Remove Club From Competition
          </p>
          <h3
            id="confirm-delete-team-title"
            className="mt-0.5 text-base font-extrabold tracking-tight sm:text-lg"
          >
            Delete {team.name}?
          </h3>
        </div>

        {/* Body */}
        <div className="space-y-4 overflow-y-auto p-4 sm:p-5">
          {/* Club Summary Card */}
          <div className="rounded-xl border border-slate-200 bg-[#F7F9FB] p-3.5">
            <div className="flex items-center gap-3">
              <TeamCrest team={team} size="md" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-extrabold text-[#213448]">{team.name}</p>
                <p className="mt-0.5 truncate text-xs text-[#547792]">
                  {tournament.name}
                  {impact?.groupName || team.group?.name
                    ? ` · ${impact?.groupName || team.group?.name}`
                    : ''}
                </p>
              </div>
              {team.captain && (
                <span className="shrink-0 rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[10px] font-bold text-[#213448]">
                  Capt: {team.captain.firstName || team.captain.intraLogin}
                </span>
              )}
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-slate-200/80 pt-2.5 text-xs text-[#547792]">
              <span>
                <strong className="text-[#213448]">{rosterCount}</strong> squad membership
                {rosterCount === 1 ? '' : 's'}
              </span>
              {pendingInvitesCount > 0 && (
                <span>
                  <strong className="text-[#213448]">{pendingInvitesCount}</strong> pending invite
                  {pendingInvitesCount === 1 ? '' : 's'}
                </span>
              )}
              {team.logoUrl && (
                <span className="text-[#213448]">Logo will be released in this tournament</span>
              )}
            </div>
          </div>

          {/* Consequences Summary */}
          <div className="rounded-xl border border-red-200 bg-red-50/90 px-4 py-3 text-xs leading-relaxed text-red-900">
            <p className="font-bold">This action cannot be undone.</p>
            <ul className="mt-1.5 list-disc space-y-1 pl-4">
              <li>
                Removes <strong>{team.name}</strong> from <strong>{tournament.name}</strong> and
                clears its captain, roster memberships, and pending team invitations.
              </li>
              <li>
                <strong>Player user accounts are preserved</strong> — players remain on Athleets and
                become free to join another club in this tournament.
              </li>
              {team.logoUrl && (
                <li>
                  Releases this club&apos;s logo so other clubs in {tournament.name} can use it
                  again.
                </li>
              )}
            </ul>
          </div>

          {/* Match / Knockout Impact */}
          {loadingPreview ? (
            <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-[#547792]">
              <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#94B4C1] border-t-[#213448]" />
              Checking fixtures, match events, and knockout progression...
            </div>
          ) : previewError ? (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
            >
              {previewError}
            </div>
          ) : hasMatchImpact ? (
            <div
              data-testid="delete-team-match-impact"
              className="space-y-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950"
            >
              <p className="font-extrabold">
                {hasLiveOrFinishedImpact
                  ? `Critical Match Impact: ${affectedMatches.length} Match${affectedMatches.length === 1 ? '' : 'es'} (Including Active/Finished Results) Will Be Removed`
                  : `Fixture Impact: ${affectedMatches.length} Scheduled Match${affectedMatches.length === 1 ? '' : 'es'} Will Be Removed`}
              </p>
              <p className="leading-relaxed">
                Deleting this club permanently deletes its associated fixtures
                {impact?.eventsCount
                  ? ` and ${impact.eventsCount} recorded match event${impact.eventsCount === 1 ? '' : 's'}`
                  : ''}
                , and automatically recalculates group/league standings and tournament statistics:
              </p>

              <ul className="max-h-44 space-y-1.5 overflow-y-auto rounded-lg border border-amber-200 bg-white/85 p-2.5">
                {affectedMatches.map((m) => (
                  <li
                    key={m.id}
                    className="flex flex-wrap items-center justify-between gap-2 text-[11px]"
                  >
                    <span className="min-w-0 font-bold text-[#213448]">
                      {m.stageLabel}: {m.homeTeam?.name || 'Home'} vs {m.awayTeam?.name || 'Away'}
                      {m.status === 'FINISHED' || m.status === 'LIVE'
                        ? ` (${m.homeScore ?? 0}–${m.awayScore ?? 0})`
                        : ''}
                    </span>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        m.status === 'FINISHED' || m.status === 'LIVE'
                          ? 'bg-red-100 text-red-800'
                          : 'bg-slate-100 text-[#213448]'
                      }`}
                    >
                      {m.status}
                    </span>
                  </li>
                ))}
              </ul>

              {hasLiveOrFinishedImpact && (
                <label className="flex cursor-pointer items-start gap-2 pt-1 font-semibold text-red-900">
                  <input
                    type="checkbox"
                    checked={acknowledgeCascade}
                    onChange={(e) => setAcknowledgeCascade(e.target.checked)}
                    data-testid="confirm-delete-team-cascade-checkbox"
                    className="mt-0.5 h-4 w-4 rounded border-red-400 text-red-700 focus:ring-red-600"
                  />
                  <span>
                    I understand deleting {team.name} will permanently remove{' '}
                    {impact?.liveOrFinishedMatchesCount} live/finished match
                    {impact?.liveOrFinishedMatchesCount === 1 ? '' : 'es'} and recalculate
                    standings/knockout progression.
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
              onClick={() => onConfirm(hasMatchImpact)}
              data-testid="confirm-delete-team-submit"
              className="inline-flex min-h-[38px] cursor-pointer items-center justify-center rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {deleting
                ? 'Deleting Team...'
                : hasMatchImpact
                  ? `Delete Team & ${affectedMatches.length} Match${affectedMatches.length === 1 ? '' : 'es'}`
                  : 'Delete Team'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
