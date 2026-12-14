import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { getUserAvatarUrl } from '../../services/auth';
import { formatCompetitionDate } from '../../utils/tournamentTheme';
import { getCardClassificationLabel } from '../../utils/playerCardClassification';
import { FootballPlayerCard } from './FootballPlayerCard';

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

function resolveSafeLogoUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return trimmed.startsWith('/') && !trimmed.startsWith('//') ? trimmed : '';
  }
}

/**
 * Team emblem using real team.logoUrl (or logoUrl + name) when available,
 * falling back cleanly to a crisp club shield monogram if unset or failed to load.
 */
export function TeamCrest({ team, name, logoUrl, size = 'md', className = '' }) {
  const [imgFailed, setImgFailed] = useState(false);
  const resolvedName = team?.name || name || 'Club';
  const rawLogo = team?.logoUrl ?? logoUrl;
  const safeLogoUrl = resolveSafeLogoUrl(rawLogo);

  useEffect(() => {
    setImgFailed(false);
  }, [safeLogoUrl]);

  const sizeClasses = {
    xs: 'h-6 w-6 text-[10px] rounded-md',
    sm: 'h-9 w-9 text-xs rounded-lg',
    md: 'h-12 w-12 text-sm rounded-xl',
    lg: 'h-14 w-14 text-base rounded-xl',
  }[size] || 'h-12 w-12 text-sm rounded-xl';

  const initials = resolvedName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0])
    .join('')
    .toUpperCase();

  const isLocalCrest = safeLogoUrl.startsWith('/team-logos/');

  if (safeLogoUrl && !imgFailed) {
    return (
      <img
        src={safeLogoUrl}
        alt={`${resolvedName} crest`}
        onError={() => setImgFailed(true)}
        className={`${sizeClasses} shrink-0 border border-slate-200 bg-white ${
          isLocalCrest ? 'object-contain p-0.5' : 'object-cover'
        } shadow-xs ${className}`}
      />
    );
  }

  return (
    <div
      className={`${sizeClasses} flex shrink-0 items-center justify-center border border-[#94B4C1]/50 bg-gradient-to-br from-[#213448] to-[#547792] font-extrabold tracking-tight text-[#EAE0CF] shadow-xs ${className}`}
      aria-hidden="true"
    >
      {initials || 'FC'}
    </div>
  );
}

export function resolvePlayerAvatarSrc(player) {
  const rawAvatarUrl =
    typeof player?.avatarUrl === 'string' ? player.avatarUrl.trim() : '';
  if (!rawAvatarUrl) return '';

  const userId = player?.id || player?.playerId || '';

  try {
    const parsed = new URL(rawAvatarUrl);
    // 42 Intra CDN images require server-side OAuth bearer authentication;
    // load via the authenticated Athleets avatar endpoint without exposing any tokens.
    if (parsed.protocol === 'https:' && parsed.hostname === 'cdn.intra.42.fr') {
      return userId ? getUserAvatarUrl(userId) : '';
    }
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return rawAvatarUrl;
    }
    return '';
  } catch {
    return rawAvatarUrl.startsWith('/') ? rawAvatarUrl : '';
  }
}

/**
 * Player avatar using the player's actual 42 Intra avatarUrl returned by the backend.
 * Protected cdn.intra.42.fr assets are fetched via the authenticated /api/users/:id/avatar
 * endpoint (backed by server-side 42 OAuth). Keyed by resolved URL so changing players
 * never flashes another player's photo. Falls back to initials when missing/broken.
 */
export function PlayerAvatar({ player, size = 'md' }) {
  const [failedUrl, setFailedUrl] = useState(null);

  const avatarSrc = resolvePlayerAvatarSrc(player);
  const imgFailed = Boolean(avatarSrc && failedUrl === avatarSrc);

  const sizeClasses = {
    xs: 'h-7 w-7 text-[10px]',
    sm: 'h-9 w-9 text-xs',
    md: 'h-10 w-10 text-xs',
    lg: 'h-16 w-16 text-lg',
  }[size] || 'h-10 w-10 text-xs';

  const initials =
    `${player?.firstName?.[0] || ''}${player?.lastName?.[0] || ''}`.toUpperCase() ||
    (player?.intraLogin?.[0] || '?').toUpperCase();

  const fullName =
    `${player?.firstName || ''} ${player?.lastName || ''}`.trim() ||
    (player?.intraLogin ? `@${player.intraLogin}` : 'Player');

  if (avatarSrc && !imgFailed) {
    return (
      <img
        key={avatarSrc}
        src={avatarSrc}
        alt={`${fullName} 42 Intra avatar`}
        decoding="async"
        onError={() => setFailedUrl(avatarSrc)}
        className={`${sizeClasses} shrink-0 rounded-full border-2 border-[#EAE0CF] bg-[#213448]/10 object-cover shadow-xs`}
      />
    );
  }

  return (
    <div
      title={fullName}
      className={`${sizeClasses} flex shrink-0 items-center justify-center rounded-full border border-[#94B4C1]/60 bg-[#EAE0CF] font-bold text-[#213448]`}
      aria-hidden="true"
    >
      {initials}
    </div>
  );
}

/**
 * Modal showing the Athleets Ultimate Collectible Shield Card and real API profile fields.
 * Rendered via React Portal into document.body so it is always centered in the browser
 * viewport regardless of scroll position or ancestor overflow/transform rules, with
 * leak-free background scroll locking and scrollbar-width compensation.
 */
export function PlayerProfileModal({
  entry,
  onClose,
  playerStatsById = null,
  playerCardThemesById = null,
}) {
  const [closing, setClosing] = useState(false);
  const closeTimerRef = useRef(null);
  const isOpen = Boolean(entry);

  const clearPendingCloseTimer = useCallback(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const handleRequestClose = useCallback(() => {
    if (closing) return;
    setClosing(true);
    clearPendingCloseTimer();
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      onClose();
    }, 160);
  }, [closing, clearPendingCloseTimer, onClose]);

  // Reset closing state when a new player card opens & clean up timer on unmount
  useEffect(() => {
    setClosing(false);
    clearPendingCloseTimer();
    return clearPendingCloseTimer;
  }, [entry, clearPendingCloseTimer]);

  // Escape key handler
  useEffect(() => {
    if (!isOpen) return undefined;
    function onKeyDown(e) {
      if (e.key === 'Escape') {
        handleRequestClose();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, handleRequestClose]);

  // Lock background page scrolling while modal is open, prevent scrollbar layout shift,
  // and guarantee exact scroll position is preserved when closing.
  useEffect(() => {
    if (!isOpen) return undefined;

    const scrollY = window.scrollY || window.pageYOffset || 0;
    const html = document.documentElement;
    const body = document.body;
    const scrollbarWidth = Math.max(0, window.innerWidth - html.clientWidth);

    const prevHtmlOverflow = html.style.overflow;
    const prevHtmlScrollBehavior = html.style.scrollBehavior;
    const prevBodyOverflow = body.style.overflow;
    const prevBodyPaddingRight = body.style.paddingRight;
    const prevBodyTouchAction = body.style.touchAction;

    html.style.overflow = 'hidden';
    body.style.overflow = 'hidden';
    body.style.touchAction = 'none';
    if (scrollbarWidth > 0) {
      const computedPad = Number.parseFloat(window.getComputedStyle(body).paddingRight) || 0;
      body.style.paddingRight = `${computedPad + scrollbarWidth}px`;
    }

    return () => {
      html.style.overflow = prevHtmlOverflow;
      body.style.overflow = prevBodyOverflow;
      body.style.paddingRight = prevBodyPaddingRight;
      body.style.touchAction = prevBodyTouchAction;

      // Ensure exact scroll position is preserved without smooth-scroll drift
      const currentY = window.scrollY || window.pageYOffset || 0;
      if (Math.abs(currentY - scrollY) > 1) {
        html.style.scrollBehavior = 'auto';
        window.scrollTo(0, scrollY);
        html.style.scrollBehavior = prevHtmlScrollBehavior;
      }
    };
  }, [isOpen]);

  if (!entry) return null;

  const { user: player, role, team, teamName, groupName, joinedAt } = entry;
  const playerId = player?.id || player?.playerId || '';
  const resolvedStats =
    entry.stats || (playerId && playerStatsById ? playerStatsById[playerId] || null : null);
  const resolvedTheme =
    entry.cardTheme ||
    (playerId && playerCardThemesById ? playerCardThemesById[playerId] || 'elite' : 'elite');
  const classificationLabel = getCardClassificationLabel(resolvedTheme);
  const fullName = player
    ? `${player.firstName || ''} ${player.lastName || ''}`.trim() || player.intraLogin || player.email
    : 'Unknown Player';

  const modalContent = (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="player-profile-title"
      data-testid="player-profile-modal-backdrop"
      data-closing={closing ? 'true' : 'false'}
      onClick={handleRequestClose}
      className="athleets-modal-backdrop fixed inset-0 z-[100] flex items-center justify-center overscroll-contain bg-[#091320]/80 p-3 backdrop-blur-sm sm:p-4"
    >
      <div
        data-testid="player-profile-modal-panel"
        data-closing={closing ? 'true' : 'false'}
        onClick={(e) => e.stopPropagation()}
        className="athleets-modal-panel flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-3xl border border-[#94B4C1]/35 bg-white shadow-2xl"
      >
        {/* Always-visible Modal Header Bar */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/10 bg-[#101d2c] px-4 py-3">
          <span
            data-testid="player-profile-classification-badge"
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[10px] font-black uppercase tracking-wider ${resolvedTheme === 'legend'
              ? 'border-[#f6dfa8]/70 bg-[#38290e]/90 text-[#f6dfa8]'
              : resolvedTheme === 'special'
                ? 'border-[#7dd3fc]/70 bg-[#0d2a49]/90 text-[#bae6fd]'
                : 'border-white/20 bg-white/10 text-[#EAE0CF]'
              }`}
          >
            {classificationLabel}
          </span>
          <h3 id="player-profile-title" className="sr-only">
            {fullName}
          </h3>
          <button
            type="button"
            onClick={handleRequestClose}
            aria-label="Close player profile"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-white/10 text-[#EAE0CF] transition hover:bg-white/20 hover:text-white"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Single Smooth Scrollable Body (Card Showcase + Real Profile Details) */}
        <div
          data-testid="player-profile-modal-scroll"
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain touch-pan-y"
        >
          {/* Full Collectible Shield Card Showcase Stage */}
          <div className="bg-[radial-gradient(ellipse_at_top,_#1e344b_0%,_#101d2c_58%,_#0a131f_100%)] px-4 pb-5 pt-3.5">
            <FootballPlayerCard
              player={player}
              role={role}
              team={team}
              teamName={teamName}
              groupName={groupName}
              stats={resolvedStats}
              variant="full"
              theme={resolvedTheme}
              testId="player-profile-modal-card"
            />
          </div>

          <div className="space-y-4 p-4 sm:p-5">
            <dl className="divide-y divide-slate-100 text-sm">
              <div className="flex items-center justify-between gap-4 py-2">
                <dt className="text-xs font-semibold uppercase tracking-wider text-[#547792]">Team</dt>
                <dd className="flex min-w-0 items-center gap-2 font-bold text-[#213448]">
                  {(team || teamName) && (
                    <TeamCrest team={team || { name: teamName }} size="xs" />
                  )}
                  <span className="truncate">{team?.name || teamName || '—'}</span>
                </dd>
              </div>
              {groupName && (
                <div className="flex items-center justify-between gap-4 py-2">
                  <dt className="text-xs font-semibold uppercase tracking-wider text-[#547792]">Group</dt>
                  <dd className="font-semibold text-[#213448]">{groupName}</dd>
                </div>
              )}
              {role && (
                <div className="flex items-center justify-between gap-4 py-2">
                  <dt className="text-xs font-semibold uppercase tracking-wider text-[#547792]">Squad Role</dt>
                  <dd className="font-semibold text-[#213448]">{role}</dd>
                </div>
              )}
              {player?.email && (
                <div className="flex items-center justify-between gap-4 py-2">
                  <dt className="text-xs font-semibold uppercase tracking-wider text-[#547792]">Email</dt>
                  <dd className="min-w-0 break-all text-right font-medium text-[#213448]">{player.email}</dd>
                </div>
              )}
              {joinedAt && (
                <div className="flex items-center justify-between gap-4 py-2">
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
                  42 Intra Profile &#8599;
                </a>
              )}
              <button
                type="button"
                onClick={handleRequestClose}
                className="inline-flex min-h-[38px] items-center justify-center rounded-lg bg-[#213448] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#547792]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
}
