import { useEffect, useState } from 'react';
import { Button } from '../Button';
import { Input } from '../Input';
import { TeamLogoPicker } from './selectors/TeamLogoPicker';

/**
 * Modal for BDS / SUPER_USER to edit a club's name and crest/logo from the Athleets logo library.
 */
export function EditTeamModal({
  open,
  team,
  takenLogos = [],
  canDelete = false,
  saving = false,
  deleting = false,
  error = '',
  onSave,
  onDelete,
  onClose,
}) {
  const [name, setName] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (open && team) {
      setName(team.name || '');
      setLogoUrl(team.logoUrl || '');
      setConfirmDelete(false);
    }
  }, [open, team]);

  useEffect(() => {
    if (!open) return undefined;
    function onKeyDown(e) {
      if (e.key === 'Escape' && !saving && !deleting && typeof onClose === 'function') {
        onClose();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, saving, deleting, onClose]);

  if (!open || !team) return null;

  const busy = saving || deleting;

  function handleSubmit(e) {
    e.preventDefault();
    if (busy || typeof onSave !== 'function') return;
    onSave(team.id, {
      name: name.trim(),
      logoUrl: logoUrl.trim() || null,
    });
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-team-modal-title"
      data-testid="edit-team-modal"
      onClick={() => {
        if (!saving && typeof onClose === 'function') onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#213448]/60 p-3 backdrop-blur-[2px] sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
      >
        <div className="flex shrink-0 items-center justify-between gap-3 bg-gradient-to-r from-[#213448] to-[#547792] px-4 py-3.5 text-white sm:px-6 sm:py-4">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#94B4C1]">
              Club Identity &amp; Crest
            </p>
            <h3
              id="edit-team-modal-title"
              className="mt-0.5 truncate text-base font-extrabold tracking-tight sm:text-lg"
            >
              Edit {team.name}
            </h3>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Close modal"
            className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-white/10 text-[#EAE0CF] transition hover:bg-white/20 hover:text-white disabled:opacity-50"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="space-y-4 overflow-y-auto p-4 sm:p-6">
            {error && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700"
              >
                {error}
              </div>
            )}

            <Input
              id="edit-team-name-input"
              label="Club name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Club name"
              required
            />

            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-[#213448]">Club Crest / Logo</p>
              <TeamLogoPicker
                idPrefix="edit-team-logo"
                teamName={name || team.name}
                value={logoUrl}
                onChange={setLogoUrl}
                takenLogos={takenLogos}
                currentTeamId={team.id}
                disabled={busy}
              />
            </div>

            {canDelete && typeof onDelete === 'function' && (
              <div className="rounded-xl border border-red-200 bg-red-50/70 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs text-red-900">
                    <p className="font-bold">Delete Club</p>
                    <p className="text-red-800/90">
                      Removes this club from the tournament, releases its logo, and cleans up affected matches.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    data-testid="open-delete-team-confirm-btn"
                    onClick={() => onDelete(team)}
                    className="cursor-pointer rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-bold text-red-700 transition hover:bg-red-100 disabled:opacity-50"
                  >
                    Delete Team
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-slate-100 bg-[#F7F9FB] px-4 py-3 sm:flex-row sm:justify-end sm:px-6">
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="sm:!w-auto"
              disabled={busy}
              onClick={onClose}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              variant="primary"
              className="sm:!w-auto"
              loading={saving}
              disabled={busy || name.trim().length < 2}
              data-testid="save-edit-team-btn"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
