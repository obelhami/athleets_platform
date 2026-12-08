import { useEffect, useState } from 'react';
import { formatCompetitionDate } from '../../utils/tournamentTheme';

/**
 * Original geometric football competition emblems (not official trademarked logos).
 */
export function CompetitionCrest({ themeId = 'default', className = 'h-12 w-12' }) {
  if (themeId === 'league') {
    // Shield + Crowned Pitch Emblem (Domestic League inspired)
    return (
      <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
        <path
          d="M32 6L52 14V31C52 44.5 43.2 53.6 32 58C20.8 53.6 12 44.5 12 31V14L32 6Z"
          fill="#213448"
          stroke="#EAE0CF"
          strokeWidth="2.5"
        />
        <path
          d="M21 20L26 26L32 18L38 26L43 20L41 31H23L21 20Z"
          fill="#EAE0CF"
        />
        <circle cx="32" cy="41" r="7" stroke="#94B4C1" strokeWidth="2" />
        <path d="M27.5 41H36.5M32 36.5V45.5" stroke="#94B4C1" strokeWidth="1.6" />
      </svg>
    );
  }

  if (themeId === 'champions') {
    // Nocturnal Star-Ring Emblem (European Club Cup inspired)
    return (
      <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
        <circle cx="32" cy="32" r="25" fill="#142038" stroke="#94B4C1" strokeWidth="2.5" />
        <circle cx="32" cy="32" r="18" stroke="#EAE0CF" strokeWidth="1.5" strokeDasharray="3 4" />
        <path
          d="M32 17L35.6 26.8L46 27.2L37.8 33.6L40.6 43.6L32 37.8L23.4 43.6L26.2 33.6L18 27.2L28.4 26.8L32 17Z"
          fill="#EAE0CF"
        />
        <circle cx="32" cy="32" r="4" fill="#213448" />
      </svg>
    );
  }

  if (themeId === 'worldcup') {
    // Championship Chalice Emblem (International Finals inspired)
    return (
      <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
        <circle cx="32" cy="32" r="26" fill="#213448" stroke="#d4af6a" strokeWidth="2.5" />
        <path
          d="M22 18H42V25C42 31.2 37.5 36 32 36C26.5 36 22 31.2 22 25V18Z"
          fill="#EAE0CF"
        />
        <path
          d="M22 21H17C17 26.5 19.3 30 23.2 30.8M42 21H47C47 26.5 44.7 30 40.8 30.8"
          stroke="#d4af6a"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path d="M32 36V44M24 46H40" stroke="#EAE0CF" strokeWidth="3" strokeLinecap="round" />
        <circle cx="32" cy="25" r="3.5" fill="#4a1c2d" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
      <rect x="8" y="8" width="48" height="48" rx="14" fill="#213448" stroke="#94B4C1" strokeWidth="2.5" />
      <circle cx="32" cy="32" r="14" stroke="#EAE0CF" strokeWidth="2" />
      <path d="M32 18V46M18 32H46" stroke="#94B4C1" strokeWidth="1.6" />
      <circle cx="32" cy="32" r="4.5" fill="#EAE0CF" />
    </svg>
  );
}

/**
 * Team emblem using real team.logoUrl when available, falling back to a crisp club shield.
 */
export function TeamCrest({ team, size = 'md' }) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [team?.logoUrl]);

  const sizeClasses = {
    sm: 'h-9 w-9 text-xs rounded-lg',
    md: 'h-12 w-12 text-sm rounded-xl',
    lg: 'h-14 w-14 text-base rounded-xl',
  }[size] || 'h-12 w-12 text-sm rounded-xl';

  const initials = (team?.name || 'TM')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0])
    .join('')
    .toUpperCase();

  if (team?.logoUrl && !imgFailed) {
    return (
      <img
        src={team.logoUrl}
        alt={`${team.name} crest`}
        onError={() => setImgFailed(true)}
        className={`${sizeClasses} shrink-0 border border-slate-200 bg-white object-cover shadow-xs`}
      />
    );
  }

  return (
    <div
      className={`${sizeClasses} flex shrink-0 items-center justify-center border border-[#94B4C1]/50 bg-gradient-to-br from-[#213448] to-[#547792] font-extrabold tracking-tight text-[#EAE0CF] shadow-xs`}
      aria-hidden="true"
    >
      {initials || 'FC'}
    </div>
  );
}

/**
 * Player avatar using the existing 42 Intra avatarUrl (no generated fake avatars).
 */
export function PlayerAvatar({ player, size = 'md' }) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [player?.avatarUrl]);

  const sizeClasses = {
    xs: 'h-7 w-7 text-[10px]',
    sm: 'h-9 w-9 text-xs',
    md: 'h-10 w-10 text-xs',
    lg: 'h-16 w-16 text-lg',
  }[size] || 'h-10 w-10 text-xs';

  const initials =
    `${player?.firstName?.[0] || ''}${player?.lastName?.[0] || ''}`.toUpperCase() ||
    (player?.intraLogin?.[0] || '?').toUpperCase();

  if (player?.avatarUrl && !imgFailed) {
    return (
      <img
        src={player.avatarUrl}
        alt={`${player.firstName || ''} ${player.lastName || ''}`.trim() || 'Player avatar'}
        onError={() => setImgFailed(true)}
        className={`${sizeClasses} shrink-0 rounded-full border-2 border-[#EAE0CF] object-cover shadow-xs`}
      />
    );
  }

  return (
    <div
      className={`${sizeClasses} flex shrink-0 items-center justify-center rounded-full border border-[#94B4C1]/60 bg-[#EAE0CF] font-bold text-[#213448]`}
      aria-hidden="true"
    >
      {initials}
    </div>
  );
}

/**
 * Modal showing real API profile fields when clicking a player's name or avatar.
 */
export function PlayerProfileModal({ entry, onClose }) {
  useEffect(() => {
    if (!entry) return undefined;
    function onKeyDown(e) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [entry, onClose]);

  if (!entry) return null;

  const { user: player, role, teamName, groupName, joinedAt } = entry;
  const fullName = player
    ? `${player.firstName || ''} ${player.lastName || ''}`.trim() || player.intraLogin || player.email
    : 'Unknown Player';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="player-profile-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#213448]/60 p-4 backdrop-blur-[2px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
      >
        <div className="relative bg-gradient-to-br from-[#213448] via-[#2e4863] to-[#547792] px-5 pb-6 pt-5 text-white">
          <div className="flex items-start justify-between gap-3">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider ${
                role === 'CAPTAIN'
                  ? 'bg-[#EAE0CF] text-[#213448]'
                  : 'border border-white/25 bg-white/10 text-[#EAE0CF]'
              }`}
            >
              {role === 'CAPTAIN' ? 'Team Captain' : 'Squad Player'}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close player profile"
              className="rounded-lg p-1.5 text-[#94B4C1] transition hover:bg-white/10 hover:text-white"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <div className="mt-4 flex items-center gap-4">
            <PlayerAvatar player={player} size="lg" />
            <div className="min-w-0">
              <h3 id="player-profile-title" className="truncate text-lg font-extrabold tracking-tight text-white">
                {fullName}
              </h3>
              {player?.intraLogin && (
                <p className="truncate font-mono text-xs font-semibold text-[#EAE0CF]">
                  @{player.intraLogin}
                </p>
              )}
              {player?.campus && (
                <p className="mt-0.5 text-xs text-[#94B4C1]">{player.campus} Campus</p>
              )}
            </div>
          </div>
        </div>

        <div className="space-y-4 p-5">
          <dl className="divide-y divide-slate-100 text-sm">
            <div className="flex items-center justify-between gap-4 py-2.5">
              <dt className="text-xs font-semibold uppercase tracking-wider text-[#547792]">Team</dt>
              <dd className="truncate font-bold text-[#213448]">{teamName || '—'}</dd>
            </div>
            {groupName && (
              <div className="flex items-center justify-between gap-4 py-2.5">
                <dt className="text-xs font-semibold uppercase tracking-wider text-[#547792]">Group</dt>
                <dd className="font-semibold text-[#213448]">{groupName}</dd>
              </div>
            )}
            <div className="flex items-center justify-between gap-4 py-2.5">
              <dt className="text-xs font-semibold uppercase tracking-wider text-[#547792]">Squad Role</dt>
              <dd className="font-semibold text-[#213448]">{role || 'PLAYER'}</dd>
            </div>
            {player?.email && (
              <div className="flex items-center justify-between gap-4 py-2.5">
                <dt className="text-xs font-semibold uppercase tracking-wider text-[#547792]">Email</dt>
                <dd className="min-w-0 break-all text-right font-medium text-[#213448]">{player.email}</dd>
              </div>
            )}
            {joinedAt && (
              <div className="flex items-center justify-between gap-4 py-2.5">
                <dt className="text-xs font-semibold uppercase tracking-wider text-[#547792]">Registered</dt>
                <dd className="font-medium text-[#213448]">{formatCompetitionDate(joinedAt)}</dd>
              </div>
            )}
          </dl>

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-3">
            {player?.intraLogin && (
              <a
                href={`https://profile.intra.42.fr/users/${encodeURIComponent(player.intraLogin)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[38px] items-center justify-center rounded-lg border border-[#94B4C1] bg-[#EAE0CF]/40 px-3.5 py-2 text-xs font-semibold text-[#213448] transition hover:bg-[#EAE0CF]"
              >
                42 Intra Profile &nearr;
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-[38px] items-center justify-center rounded-lg bg-[#213448] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#547792]"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
