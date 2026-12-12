import { useEffect } from 'react';
import { Button } from '../Button';
import { TeamCrest } from './TournamentVisuals';

/**
 * Confirmation dialog before undoing/removing a team's assignment from a group.
 * Preserves the team record, squad members, tournament registration, and matches.
 */
export function ConfirmRemoveFromGroupModal({
  open,
  target,
  removing = false,
  error = '',
  onConfirm,
  onCancel,
}) {
  useEffect(() => {
    if (!open) return undefined;
    function onKeyDown(event) {
      if (event.key === 'Escape' && !removing && typeof onCancel === 'function') {
        onCancel();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, removing, onCancel]);

  if (!open || !target?.team || !target?.groupId) return null;

  const { team, groupName } = target;
  const rosterCount = team.rosterCount ?? team.members?.length ?? 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-remove-group-title"
      onClick={() => {
        if (!removing && typeof onCancel === 'function') onCancel();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#213448]/60 p-3 backdrop-blur-[2px] sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
      >
        <div className="shrink-0 bg-gradient-to-r from-[#213448] to-[#547792] px-4 py-3.5 text-white sm:px-5 sm:py-4">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#94B4C1]">
            Undo Group Assignment
          </p>
          <h3 id="confirm-remove-group-title" className="mt-0.5 text-base font-extrabold tracking-tight sm:text-lg">
            Remove Club from Group
          </h3>
        </div>

        <div className="space-y-4 overflow-y-auto p-4 sm:p-5">
          <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/80 p-3.5">
            <TeamCrest team={team} size="sm" />
            <div className="min-w-0">
              <p className="truncate text-sm font-extrabold text-[#213448]">{team.name}</p>
              <p className="truncate text-xs text-[#547792]">
                Currently assigned to <strong className="text-[#213448]">{groupName || 'this group'}</strong>
              </p>
            </div>
          </div>

          <p className="text-sm leading-relaxed text-[#213448]">
            Are you sure you want to remove <strong>{team.name}</strong> from{' '}
            <strong>{groupName || 'this group'}</strong>?
          </p>

          <ul className="space-y-1.5 rounded-xl border border-[#94B4C1]/60 bg-[#EAE0CF]/35 px-4 py-3 text-xs text-[#213448]">
            <li>Only the group assignment is removed.</li>
            <li>
              <strong>{team.name}</strong>, its {rosterCount}{' '}
              {rosterCount === 1 ? 'player membership' : 'player memberships'}, and all existing match records remain preserved.
            </li>
            <li>You can immediately reassign this club to another group afterwards.</li>
          </ul>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
            >
              {error}
            </div>
          )}

          <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-3 sm:flex-row sm:justify-end">
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="sm:!w-auto"
              disabled={removing}
              onClick={onCancel}
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              variant="primary"
              className="sm:!w-auto"
              loading={removing}
              onClick={onConfirm}
            >
              {removing ? 'Removing...' : 'Remove from Group'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
