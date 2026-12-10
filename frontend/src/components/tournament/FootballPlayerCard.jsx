import { useCallback, useId, useRef, useState } from 'react';
import { resolvePlayerAvatarSrc, TeamCrest } from './TournamentVisuals';

export const CARD_THEMES = {
  elite: {
    id: 'elite',
    label: 'Elite',
    shellBg: 'linear-gradient(162deg, #101d2c 0%, #213448 42%, #18293b 76%, #0c1724 100%)',
    frameStops: ['#94B4C1', '#EAE0CF', '#547792', '#EAE0CF', '#94B4C1'],
    innerStroke: 'rgba(234, 224, 207, 0.32)',
    accentColor: '#EAE0CF',
    secondaryColor: '#94B4C1',
    spotlightColor: '#94B4C1',
    rayColor: '#EAE0CF',
    holoClass: 'athleets-fc-holo',
    dropShadow: 'drop-shadow(0 16px 24px rgba(10, 20, 34, 0.42))',
    hoverShadow: 'drop-shadow(0 24px 34px rgba(16, 36, 58, 0.58))',
    dividerGradient: 'from-transparent via-[#EAE0CF]/75 to-transparent',
    verticalDivider: 'from-transparent via-[#94B4C1]/60 to-transparent',
    compactBorder: 'border-[#94B4C1]/45 hover:border-[#EAE0CF]/80',
    compactBg: 'from-[#122030] via-[#213448] to-[#1a2d40]',
    compactBar: 'from-[#94B4C1] via-[#EAE0CF] to-[#547792]',
  },
  legend: {
    id: 'legend',
    label: 'Legend',
    shellBg: 'linear-gradient(162deg, #131924 0%, #242e3d 38%, #212a36 72%, #10151f 100%)',
    frameStops: ['#b68d40', '#f6dfa8', '#d4af6a', '#fff1cc', '#9f7730'],
    innerStroke: 'rgba(246, 223, 168, 0.44)',
    accentColor: '#f6dfa8',
    secondaryColor: '#d4af6a',
    spotlightColor: '#f6dfa8',
    rayColor: '#d4af6a',
    holoClass: 'athleets-fc-holo-legend',
    dropShadow: 'drop-shadow(0 16px 26px rgba(18, 14, 6, 0.48))',
    hoverShadow: 'drop-shadow(0 24px 38px rgba(180, 138, 56, 0.34))',
    dividerGradient: 'from-transparent via-[#f6dfa8]/85 to-transparent',
    verticalDivider: 'from-transparent via-[#d4af6a]/70 to-transparent',
    compactBorder: 'border-[#d4af6a]/60 hover:border-[#f6dfa8]',
    compactBg: 'from-[#141a24] via-[#232b38] to-[#1c232e]',
    compactBar: 'from-[#b68d40] via-[#f6dfa8] to-[#d4af6a]',
  },
  special: {
    id: 'special',
    label: 'Special',
    shellBg: 'linear-gradient(160deg, #0b1c34 0%, #1a3859 38%, #213448 70%, #0d223d 100%)',
    frameStops: ['#7dd3fc', '#EAE0CF', '#547792', '#bae6fd', '#38bdf8'],
    innerStroke: 'rgba(186, 230, 253, 0.42)',
    accentColor: '#e0f2fe',
    secondaryColor: '#7dd3fc',
    spotlightColor: '#7dd3fc',
    rayColor: '#bae6fd',
    holoClass: 'athleets-fc-holo-special',
    dropShadow: 'drop-shadow(0 16px 26px rgba(8, 28, 54, 0.48))',
    hoverShadow: 'drop-shadow(0 24px 38px rgba(56, 189, 248, 0.32))',
    dividerGradient: 'from-transparent via-[#bae6fd]/85 to-transparent',
    verticalDivider: 'from-transparent via-[#7dd3fc]/65 to-transparent',
    compactBorder: 'border-[#7dd3fc]/55 hover:border-[#bae6fd]',
    compactBg: 'from-[#0d2038] via-[#1b3a5c] to-[#152d47]',
    compactBar: 'from-[#38bdf8] via-[#bae6fd] to-[#94B4C1]',
  },
};

function getDisplayName(player) {
  if (!player) return 'Player';
  const full = `${player.firstName || ''} ${player.lastName || ''}`.trim();
  return full || (player.intraLogin ? `@${player.intraLogin}` : 'Player');
}

function getInitials(player) {
  const pair = `${player?.firstName?.[0] || ''}${player?.lastName?.[0] || ''}`.toUpperCase();
  if (pair) return pair;
  return (player?.intraLogin?.[0] || 'P').toUpperCase();
}

function formatStatValue(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  return '—';
}

function MatchWhistleIcon({ className = 'h-3.5 w-3.5' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect x="3.5" y="5" width="17" height="14" rx="2.5" stroke="currentColor" strokeWidth="1.8" />
      <line x1="12" y1="5" x2="12" y2="19" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="12" cy="12" r="2.7" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

function GoalIcon({ className = 'h-3.5 w-3.5' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="9.2" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M12 7.2L15.8 10L14.3 14.5H9.7L8.2 10L12 7.2Z"
        fill="currentColor"
        fillOpacity="0.92"
      />
      <path
        d="M12 2.8V7.2M15.8 10L20.8 8.6M14.3 14.5L17.6 19.4M9.7 14.5L6.4 19.4M8.2 10L3.2 8.6"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

function AssistIcon({ className = 'h-3.5 w-3.5' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M4.5 17.5C7.6 11.8 11.8 8.5 18.6 7.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M14.5 4.8L19.2 7.4L16.2 11.7"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="5.8" cy="18.2" r="2" fill="currentColor" />
    </svg>
  );
}

function DisciplineCardIcon({ color = 'yellow', className = 'h-3.5 w-2.5' }) {
  const fill = color === 'red' ? '#ef4444' : '#facc15';
  const stroke = color === 'red' ? '#fca5a5' : '#fef08a';
  return (
    <svg viewBox="0 0 14 18" fill="none" className={className} aria-hidden="true">
      <rect
        x="2"
        y="1.5"
        width="10"
        height="15"
        rx="2"
        transform="rotate(-7 7 9)"
        fill={fill}
        stroke={stroke}
        strokeWidth="1"
      />
    </svg>
  );
}

function CaptainCrownIcon({ className = 'h-3.5 w-3.5' }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M3 17.5L5.2 8.2L9.8 12.2L12 6.5L14.2 12.2L18.8 8.2L21 17.5H3ZM4 19.5H20V21H4V19.5Z" />
    </svg>
  );
}

function AthleetsEmblemMark({ className = 'h-4 w-4' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M12 2.5L20 6V12.2C20 17 16.6 20.4 12 22C7.4 20.4 4 17 4 12.2V6L12 2.5Z"
        stroke="currentColor"
        strokeWidth="1.7"
      />
      <path d="M12 6.5L15.6 15.5H13.6L12 11.4L10.4 15.5H8.4L12 6.5Z" fill="currentColor" />
    </svg>
  );
}

/**
 * Original gold football-goal SVG emblem for LEGEND cards (top goal scorer).
 * Zero emojis — pure bespoke metallic SVG integrated into the top frame.
 */
function LegendGoalBadgeIcon({ uid, className = 'h-4 w-5' }) {
  return (
    <svg viewBox="0 0 32 24" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`lg-gold-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fff4cc" />
          <stop offset="45%" stopColor="#f6dfa8" />
          <stop offset="100%" stopColor="#b68d40" />
        </linearGradient>
      </defs>
      {/* Goalposts & crossbar */}
      <path
        d="M3 20V6.5C3 5.4 3.9 4.5 5 4.5H27C28.1 4.5 29 5.4 29 6.5V20"
        stroke={`url(#lg-gold-${uid})`}
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Subtle goal net lines */}
      <path
        d="M8.5 5V19M14 5V19M19.5 5V19M24.5 5V19M4 10H28M4 15H28"
        stroke="#f6dfa8"
        strokeOpacity="0.45"
        strokeWidth="0.9"
      />
      {/* Radiant football hitting the top corner of the net */}
      <circle
        cx="21.5"
        cy="11.5"
        r="4.6"
        fill={`url(#lg-gold-${uid})`}
        stroke="#1b1508"
        strokeWidth="1"
      />
      <path
        d="M21.5 9.2L23.3 10.6L22.6 12.8H20.4L19.7 10.6L21.5 9.2Z"
        fill="#241b08"
      />
    </svg>
  );
}

/**
 * Prominent circular player portrait (border-radius: 50%) framed in a metallic
 * classification-matched ring. Reuses the exact existing 42 Intra avatar flow.
 */
function HeroShieldPortrait({ player, avatarSrc, imgFailed, onImgError, themeConfig, uid, size = 'full' }) {
  const fullName = getDisplayName(player);
  const initials = getInitials(player);
  const isGallery = size === 'gallery';

  const ringClasses = isGallery
    ? 'h-[86px] w-[86px] p-[2.5px]'
    : 'h-[154px] w-[154px] sm:h-[164px] sm:w-[164px] p-[3.5px]';

  const haloClasses = isGallery ? 'h-[104px] w-[104px]' : 'h-[192px] w-[192px]';

  return (
    <div
      data-testid="player-portrait-container"
      className={`relative flex w-full items-center justify-center ${
        isGallery ? 'py-1.5' : 'py-3'
      }`}
    >
      {/* Subtle radial classification spotlight halo behind the circular portrait */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute rounded-full opacity-35 blur-xl transition-opacity duration-300 group-hover/card:opacity-55 ${haloClasses}`}
        style={{ background: themeConfig.spotlightColor }}
      />

      {/* Metallic circular classification ring */}
      <div
        className={`relative shrink-0 rounded-full shadow-[0_10px_24px_rgba(0,0,0,0.45)] transition-transform duration-300 ease-out group-hover/card:scale-[1.03] ${ringClasses}`}
        style={{
          background: `linear-gradient(135deg, ${themeConfig.frameStops[1]}, ${themeConfig.frameStops[2]}, ${themeConfig.frameStops[3]}, ${themeConfig.frameStops[0]})`,
        }}
      >
        <div className="relative h-full w-full overflow-hidden rounded-full bg-[#101d2c] ring-2 ring-[#0c1724]/85">
          {avatarSrc && !imgFailed ? (
            <img
              key={avatarSrc}
              src={avatarSrc}
              alt={`${fullName} portrait`}
              decoding="async"
              onError={onImgError}
              data-testid="player-circular-avatar"
              className="h-full w-full rounded-full object-cover object-top transition-transform duration-500 ease-out group-hover/card:scale-[1.06]"
            />
          ) : (
            <div
              aria-hidden="true"
              data-testid="player-circular-avatar-fallback"
              className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-gradient-to-b from-[#2a445f] via-[#1c3045] to-[#101d2c]"
            >
              <svg
                viewBox="0 0 160 160"
                className="absolute inset-0 h-full w-full opacity-35"
                fill="none"
              >
                <defs>
                  <linearGradient id={`sil-body-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor={themeConfig.accentColor} stopOpacity="0.65" />
                    <stop offset="100%" stopColor={themeConfig.secondaryColor} stopOpacity="0.18" />
                  </linearGradient>
                </defs>
                <circle cx="80" cy="56" r="26" fill={`url(#sil-body-${uid})`} />
                <path
                  d="M28 158C33 114 53 94 80 94C107 94 127 114 132 158H28Z"
                  fill={`url(#sil-body-${uid})`}
                />
              </svg>
              <span
                className={`relative rounded-full border font-black tracking-wider shadow-md backdrop-blur-xs ${
                  isGallery ? 'px-2.5 py-1 text-base' : 'px-3.5 py-1.5 text-2xl'
                }`}
                style={{
                  borderColor: `${themeConfig.accentColor}66`,
                  backgroundColor: 'rgba(16, 29, 44, 0.78)',
                  color: themeConfig.accentColor,
                }}
              >
                {initials}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function CompactShieldPortrait({ player, avatarSrc, imgFailed, onImgError, themeConfig }) {
  const fullName = getDisplayName(player);
  const initials = getInitials(player);

  return (
    <div
      className="relative h-12 w-12 shrink-0 rounded-full p-[2px] shadow-sm transition-transform duration-300 group-hover/card:scale-105"
      style={{
        background: `linear-gradient(145deg, ${themeConfig.frameStops[1]}, ${themeConfig.frameStops[2]}, ${themeConfig.frameStops[0]})`,
      }}
    >
      <div className="athleets-fc-compact-portrait relative h-full w-full overflow-hidden rounded-full bg-[#132234] ring-1 ring-[#0c1724]/80">
        {avatarSrc && !imgFailed ? (
          <img
            key={avatarSrc}
            src={avatarSrc}
            alt={`${fullName} portrait`}
            decoding="async"
            onError={onImgError}
            data-testid="player-circular-avatar"
            className="h-full w-full rounded-full object-cover object-top"
          />
        ) : (
          <div
            aria-hidden="true"
            className="relative flex h-full w-full items-center justify-center rounded-full bg-gradient-to-b from-[#29435c] to-[#111e2d]"
          >
            <span
              className="text-xs font-black tracking-tight"
              style={{ color: themeConfig.accentColor }}
            >
              {initials}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * ATHLEETS ULTIMATE COLLECTIBLE PLAYER CARD
 *
 * Tournament-classified collectible football card:
 *  - LEGEND  (theme='legend')  : Tournament top goal scorer (assists tiebreaker) + gold goal SVG indicator
 *  - SPECIAL (theme='special') : Tournament top assist provider + ⚽️➡️ indicator
 *  - ELITE   (theme='elite')   : Default card
 *
 * Displays only real persisted football statistics:
 *  - MAT (Matches Played, if available; '—' otherwise)
 *  - GOL (Goals)
 *  - AST (Assists)
 *  - YEL (Yellow Cards)
 *  - RED (Red Cards)
 */
export function FootballPlayerCard({
  player,
  role = null,
  team = null,
  teamName = '',
  groupName = '',
  stats = null,
  variant = 'full',
  theme = 'elite',
  isSelf = false,
  selected = false,
  disabled = false,
  highlighted = false,
  subtitle = '',
  badge = null,
  actions = null,
  onClick = null,
  className = '',
  testId = undefined,
}) {
  const uid = useId().replace(/:/g, '');
  const tiltRef = useRef(null);
  const [isHovering, setIsHovering] = useState(false);
  const [failedUrl, setFailedUrl] = useState(null);

  const avatarSrc = resolvePlayerAvatarSrc(player);
  const imgFailed = Boolean(avatarSrc && failedUrl === avatarSrc);
  const handleImgError = useCallback(() => {
    if (avatarSrc) setFailedUrl(avatarSrc);
  }, [avatarSrc]);

  const themeConfig = CARD_THEMES[theme] || CARD_THEMES.elite;
  const isLegend = themeConfig.id === 'legend';
  const isSpecial = themeConfig.id === 'special';

  const fullName = getDisplayName(player);
  const resolvedTeamName = team?.name || teamName || '';
  const resolvedTeam = team || (resolvedTeamName ? { name: resolvedTeamName } : null);
  const isCaptain = role === 'CAPTAIN';
  const jerseyNumber =
    player?.jerseyNumber !== undefined && player?.jerseyNumber !== null && player?.jerseyNumber !== ''
      ? player.jerseyNumber
      : null;

  const hasNumericGoals = typeof stats?.goals === 'number' && Number.isFinite(stats.goals);
  const hasNumericAssists = typeof stats?.assists === 'number' && Number.isFinite(stats.assists);
  const matchesPlayed =
    typeof stats?.matchesPlayed === 'number' && Number.isFinite(stats.matchesPlayed)
      ? stats.matchesPlayed
      : undefined;

  const hasAnyStats = Boolean(
    hasNumericGoals ||
      hasNumericAssists ||
      typeof stats?.yellowCards === 'number' ||
      typeof stats?.redCards === 'number' ||
      matchesPlayed !== undefined
  );

  const primaryStats = [
    {
      key: 'matches',
      code: 'MAT',
      tooltip:
        matchesPlayed === undefined
          ? 'Per-player match appearances are not tracked in the current API'
          : `${matchesPlayed} matches played`,
      value: formatStatValue(matchesPlayed),
      icon: <MatchWhistleIcon className="h-3.5 w-3.5 opacity-85" />,
      valueColor: matchesPlayed === undefined ? 'text-white/55' : 'text-white',
    },
    {
      key: 'goals',
      code: 'GOL',
      tooltip: hasNumericGoals ? `${stats.goals} goals scored` : 'No goal telemetry yet',
      value: formatStatValue(stats?.goals),
      icon: <GoalIcon className="h-3.5 w-3.5" />,
      valueColor: stats?.goals > 0 ? 'text-[#EAE0CF]' : 'text-white',
    },
    {
      key: 'assists',
      code: 'AST',
      tooltip: hasNumericAssists ? `${stats.assists} assists provided` : 'No assist telemetry yet',
      value: formatStatValue(stats?.assists),
      icon: <AssistIcon className="h-3.5 w-3.5" />,
      valueColor: stats?.assists > 0 ? 'text-[#bae6fd]' : 'text-white',
    },
  ];

  const disciplineStats = [
    {
      key: 'yellow',
      code: 'YEL',
      tooltip:
        typeof stats?.yellowCards === 'number'
          ? `${stats.yellowCards} yellow cards`
          : 'Discipline data unavailable',
      value: formatStatValue(stats?.yellowCards),
      icon: <DisciplineCardIcon color="yellow" className="h-3.5 w-2.5" />,
      valueColor: stats?.yellowCards > 0 ? 'text-yellow-300' : 'text-white/90',
    },
    {
      key: 'red',
      code: 'RED',
      tooltip:
        typeof stats?.redCards === 'number'
          ? `${stats.redCards} red cards`
          : 'Discipline data unavailable',
      value: formatStatValue(stats?.redCards),
      icon: <DisciplineCardIcon color="red" className="h-3.5 w-2.5" />,
      valueColor: stats?.redCards > 0 ? 'text-red-300' : 'text-white/90',
    },
  ];

  const handlePointerMove = useCallback((event) => {
    if (event.pointerType !== 'mouse' || !tiltRef.current) return;
    const rect = tiltRef.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const px = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    const py = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height));
    const rx = (px - 0.5) * 14;
    const ry = (0.5 - py) * 12;
    tiltRef.current.style.setProperty('--fc-rx', `${rx.toFixed(2)}deg`);
    tiltRef.current.style.setProperty('--fc-ry', `${ry.toFixed(2)}deg`);
    tiltRef.current.style.setProperty('--fc-mx', `${(px * 100).toFixed(1)}%`);
    tiltRef.current.style.setProperty('--fc-my', `${(py * 100).toFixed(1)}%`);
    tiltRef.current.style.setProperty('--fc-holo-opacity', '0.72');
  }, []);

  const handlePointerEnter = useCallback((event) => {
    if (event.pointerType !== 'mouse') return;
    setIsHovering(true);
  }, []);

  const handlePointerLeave = useCallback(() => {
    setIsHovering(false);
    if (!tiltRef.current) return;
    tiltRef.current.style.setProperty('--fc-rx', '0deg');
    tiltRef.current.style.setProperty('--fc-ry', '0deg');
    tiltRef.current.style.setProperty('--fc-mx', '50%');
    tiltRef.current.style.setProperty('--fc-my', '35%');
    tiltRef.current.style.setProperty('--fc-holo-opacity', '0.28');
  }, []);

  // ==========================================================
  // COMPACT COLLECTIBLE CARD (Search, Invitations, Mini Squad)
  // ==========================================================
  if (variant === 'compact') {
    const surfaceClasses = selected
      ? `border-[#EAE0CF] bg-gradient-to-r ${themeConfig.compactBg} ring-2 ring-[#EAE0CF]/70 shadow-lg`
      : disabled
        ? `border-[#547792]/30 bg-gradient-to-r ${themeConfig.compactBg} opacity-60`
        : highlighted
          ? `border-[#EAE0CF]/80 bg-gradient-to-r ${themeConfig.compactBg} shadow-md`
          : `${themeConfig.compactBorder} bg-gradient-to-r ${themeConfig.compactBg} hover:shadow-lg hover:-translate-y-[1px]`;

    const compactStats = [
      { key: 'goals', code: 'GOL', val: formatStatValue(stats?.goals), icon: <GoalIcon className="h-3 w-3 text-[#EAE0CF]" /> },
      { key: 'assists', code: 'AST', val: formatStatValue(stats?.assists), icon: <AssistIcon className="h-3 w-3 text-[#94B4C1]" /> },
      { key: 'yellow', code: 'YEL', val: formatStatValue(stats?.yellowCards), icon: <DisciplineCardIcon color="yellow" className="h-3 w-2" /> },
      { key: 'red', code: 'RED', val: formatStatValue(stats?.redCards), icon: <DisciplineCardIcon color="red" className="h-3 w-2" /> },
    ];

    const body = (
      <div className="relative flex min-w-0 flex-1 items-center gap-3">
        <CompactShieldPortrait
          player={player}
          avatarSrc={avatarSrc}
          imgFailed={imgFailed}
          onImgError={handleImgError}
          themeConfig={themeConfig}
        />

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <p className="truncate text-sm font-black uppercase tracking-tight text-white">
              {fullName}
            </p>
            {isLegend && (
              <span
                data-testid="card-legend-goal-indicator"
                title="LEGEND — Tournament Top Scorer"
                className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#f6dfa8]/70 bg-gradient-to-r from-[#2c220e] to-[#443312] px-1.5 py-0.5 shadow-xs"
              >
                <LegendGoalBadgeIcon uid={`cm-${uid}`} className="h-3 w-3.5" />
                <span className="text-[8px] font-black uppercase tracking-wider text-[#f6dfa8]">
                  LEGEND
                </span>
              </span>
            )}
            {isSpecial && (
              <span
                data-testid="card-special-assist-indicator"
                title="SPECIAL — Tournament Top Assist Provider"
                aria-label="Top assist provider"
                className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#7dd3fc]/65 bg-[#0b2540]/85 px-1.5 py-0.5 text-[10px] leading-none shadow-xs"
              >
                <span aria-hidden="true">⚽️➡️</span>
                <span className="text-[8px] font-black uppercase tracking-wider text-[#bae6fd]">
                  SPECIAL
                </span>
              </span>
            )}
            {role && (
              <span
                className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-black uppercase tracking-wider ${
                  isCaptain
                    ? 'bg-gradient-to-r from-[#EAE0CF] to-[#d9c49e] text-[#213448]'
                    : 'border border-[#94B4C1]/40 bg-white/10 text-[#EAE0CF]'
                }`}
              >
                {isCaptain && <CaptainCrownIcon className="h-2.5 w-2.5" />}
                {role}
              </span>
            )}
            {isSelf && (
              <span className="shrink-0 rounded-full bg-[#94B4C1] px-1.5 py-0.5 text-[9px] font-black uppercase text-[#213448]">
                You
              </span>
            )}
          </div>

          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#94B4C1]">
            {player?.intraLogin && (
              <span className="truncate font-mono font-semibold text-[#EAE0CF]/90">
                @{player.intraLogin}
              </span>
            )}
            {resolvedTeamName && (
              <span className="inline-flex min-w-0 items-center gap-1 truncate">
                {player?.intraLogin && <span aria-hidden="true">&bull;</span>}
                <span className="truncate font-bold text-white/90">{resolvedTeamName}</span>
              </span>
            )}
            {!resolvedTeamName && subtitle && (
              <span className="truncate">
                {player?.intraLogin && <span aria-hidden="true">&bull; </span>}
                {subtitle}
              </span>
            )}
          </div>

          {hasAnyStats && (
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10px] font-extrabold tabular-nums">
              {compactStats.map((st) => (
                <span
                  key={st.key}
                  title={st.code}
                  className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-black/30 px-1.5 py-0.5 text-white"
                >
                  {st.icon}
                  <span>{st.val}</span>
                  <span className="hidden text-[8px] font-bold tracking-wider text-[#94B4C1] sm:inline">
                    {st.code}
                  </span>
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    );

    return (
      <div
        data-testid={testId}
        data-card-theme={themeConfig.id}
        className={`group/card relative flex min-w-0 items-center justify-between gap-2.5 overflow-hidden rounded-xl border px-3 py-2.5 transition-all duration-200 ${surfaceClasses} ${className}`}
      >
        {/* Subtle blurred avatar background behind compact player info */}
        {avatarSrc && !imgFailed && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
            <img
              src={avatarSrc}
              alt=""
              data-testid="player-info-blurred-bg"
              className="h-full w-full scale-125 object-cover object-center opacity-25 blur-sm"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#101c2a]/90 via-[#152436]/82 to-[#0e1a28]/90" />
          </div>
        )}

        {/* Left metallic accent ribbon */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-y-0 left-0 z-10 w-1 bg-gradient-to-b ${themeConfig.compactBar}`}
        />
        {/* Subtle holographic hover reflection */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 bg-gradient-to-r from-transparent via-[#EAE0CF]/10 to-transparent opacity-0 transition-opacity duration-300 group-hover/card:opacity-100"
        />

        {onClick ? (
          <button
            type="button"
            disabled={disabled}
            onClick={onClick}
            className="relative z-10 flex min-w-0 flex-1 items-center pl-1 text-left focus:outline-none disabled:cursor-not-allowed"
          >
            {body}
          </button>
        ) : (
          <div className="relative z-10 flex min-w-0 flex-1 items-center pl-1">{body}</div>
        )}

        {(badge || actions) && (
          <div className="relative z-10 flex shrink-0 items-center gap-1.5">
            {badge}
            {actions}
          </div>
        )}
      </div>
    );
  }

  // ==========================================================
  // GALLERY COMPACT COLLECTIBLE SHIELD CARD (Tournament Overview)
  // ==========================================================
  if (variant === 'gallery') {
    const galleryShield = (
      <div
        className="athleets-fc-shield relative flex w-full flex-col overflow-hidden text-white select-none"
        style={{ background: themeConfig.shellBg }}
      >
        {/* Layered Stadium Artwork */}
        <svg
          aria-hidden="true"
          viewBox="0 0 320 460"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full"
        >
          <defs>
            <radialGradient id={`gspot-${uid}`} cx="50%" cy="32%" r="55%">
              <stop offset="0%" stopColor={themeConfig.spotlightColor} stopOpacity="0.4" />
              <stop offset="100%" stopColor="#0b1522" stopOpacity="0" />
            </radialGradient>
            <linearGradient id={`gframe-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={themeConfig.frameStops[0]} />
              <stop offset="30%" stopColor={themeConfig.frameStops[1]} />
              <stop offset="60%" stopColor={themeConfig.frameStops[2]} />
              <stop offset="100%" stopColor={themeConfig.frameStops[4]} />
            </linearGradient>
          </defs>
          <rect width="320" height="460" fill={`url(#gspot-${uid})`} />
          <polygon
            points="160,2 268.8,13 308.8,33 318.5,53 318.5,363.4 292.8,395.6 160,458 27.2,395.6 1.5,363.4 1.5,53 11.2,33 51.2,13"
            fill="none"
            stroke={`url(#gframe-${uid})`}
            strokeWidth="7"
            strokeLinejoin="miter"
          />
          <polygon
            points="160,12 262,22 300,40 309,58 309,357 285,388 160,447 35,388 11,357 11,58 20,40 58,22"
            fill="none"
            stroke={themeConfig.innerStroke}
            strokeWidth="1.6"
          />
        </svg>

        {/* Subtle holographic hover reflection */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 z-10 ${themeConfig.holoClass}`}
        />

        {/* Compact Card Body */}
        <div className="relative z-10 flex flex-1 flex-col pt-3">
          {/* Top Classification Indicator Row */}
          <div className="flex min-h-[20px] items-center justify-center px-3">
            {isLegend ? (
              <span
                data-testid="card-legend-goal-indicator"
                title="LEGEND — Tournament Top Scorer"
                className="inline-flex items-center gap-1 rounded-full border border-[#f6dfa8]/75 bg-[#2a1f0b]/90 px-2 py-0.5 shadow-xs"
              >
                <LegendGoalBadgeIcon uid={`gal-${uid}`} className="h-3 w-3.5" />
                <span className="text-[7.5px] font-black uppercase tracking-[0.16em] text-[#f6dfa8]">
                  LEGEND
                </span>
              </span>
            ) : isSpecial ? (
              <span
                data-testid="card-special-assist-indicator"
                title="SPECIAL — Tournament Top Assists"
                aria-label="Top assist provider"
                className="inline-flex items-center gap-1 rounded-full border border-[#7dd3fc]/70 bg-[#0b2540]/90 px-2 py-0.5 text-[9px] leading-none shadow-xs"
              >
                <span aria-hidden="true">⚽️➡️</span>
                <span className="text-[7.5px] font-black uppercase tracking-[0.16em] text-[#bae6fd]">
                  SPECIAL
                </span>
              </span>
            ) : (
              <span
                className="inline-flex items-center gap-1 text-[7.5px] font-black uppercase tracking-[0.22em] opacity-85"
                style={{ color: themeConfig.accentColor }}
              >
                <AthleetsEmblemMark className="h-2.5 w-2.5" />
                ELITE
              </span>
            )}
          </div>

          {/* Circular Portrait Centerpiece + Subtle Role Tag */}
          <div className="relative mt-0.5 px-2">
            {role && (
              <span
                className={`absolute left-3 top-1 z-20 inline-flex items-center gap-0.5 rounded-md border px-1.5 py-0.5 text-[7.5px] font-black uppercase tracking-wider backdrop-blur-xs ${
                  isCaptain
                    ? 'border-[#EAE0CF]/80 bg-[#213448]/85 text-[#EAE0CF]'
                    : 'border-white/20 bg-[#0a1522]/75 text-white/90'
                }`}
              >
                {isCaptain && <CaptainCrownIcon className="h-2.5 w-2.5 text-[#EAE0CF]" />}
                {isCaptain ? 'CAP' : 'PLR'}
              </span>
            )}
            <HeroShieldPortrait
              player={player}
              avatarSrc={avatarSrc}
              imgFailed={imgFailed}
              onImgError={handleImgError}
              themeConfig={themeConfig}
              uid={`g-${uid}`}
              size="gallery"
            />
          </div>

          {/* Compact Nameplate & Key Stats with Blurred Avatar Background */}
          <div className="relative flex flex-1 flex-col overflow-hidden px-3 pb-4.5 pt-1.5 text-center">
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
              {avatarSrc && !imgFailed && (
                <img
                  src={avatarSrc}
                  alt=""
                  data-testid="player-info-blurred-bg"
                  className="h-full w-full scale-125 object-cover object-center opacity-35 blur-sm"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-b from-[#0b1522]/78 via-[#0d1929]/84 to-[#09121e]/95" />
            </div>

            <div className="relative z-10">
              <div className={`mx-auto mb-1.5 h-[1px] w-10/12 bg-gradient-to-r ${themeConfig.dividerGradient}`} />
              <h4
                title={fullName}
                className="truncate text-xs font-black uppercase leading-tight tracking-wide text-white"
              >
                {fullName}
              </h4>
              <p
                className="mt-0.5 truncate text-[9px] font-bold uppercase tracking-wider"
                style={{ color: themeConfig.accentColor }}
              >
                {resolvedTeamName || (player?.intraLogin ? `@${player.intraLogin}` : 'Athleets')}
              </p>

              {/* Compact Goals & Assists Summary */}
              <div className="mx-auto mt-2 grid w-5/6 grid-cols-2 divide-x divide-white/15 border-t border-white/10 pt-1.5">
                <div className="flex items-center justify-center gap-1">
                  <span className="text-xs font-black tabular-nums text-[#EAE0CF]">
                    {formatStatValue(stats?.goals)}
                  </span>
                  <span className="text-[8px] font-extrabold uppercase tracking-wider text-[#94B4C1]">
                    GOL
                  </span>
                </div>
                <div className="flex items-center justify-center gap-1">
                  <span className="text-xs font-black tabular-nums text-[#bae6fd]">
                    {formatStatValue(stats?.assists)}
                  </span>
                  <span className="text-[8px] font-extrabold uppercase tracking-wider text-[#94B4C1]">
                    AST
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );

    return (
      <article
        data-testid={testId}
        data-card-variant="gallery"
        data-card-theme={themeConfig.id}
        className={`athleets-fc-stage group/card mx-auto flex w-full max-w-[178px] flex-col items-center ${className}`}
      >
        <div
          ref={tiltRef}
          data-hovering={isHovering ? 'true' : 'false'}
          onPointerEnter={handlePointerEnter}
          onPointerMove={handlePointerMove}
          onPointerLeave={handlePointerLeave}
          style={{
            filter: isHovering ? themeConfig.hoverShadow : themeConfig.dropShadow,
          }}
          className="athleets-fc-tilt w-full"
        >
          {onClick ? (
            <button
              type="button"
              onClick={onClick}
              aria-label={`Inspect ${fullName} player card`}
              className="block w-full cursor-pointer text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#EAE0CF]"
            >
              {galleryShield}
            </button>
          ) : (
            galleryShield
          )}
        </div>
      </article>
    );
  }

  // ==========================================================
  // FULL ULTIMATE COLLECTIBLE SHIELD CARD (Profiles & Rosters)
  // ==========================================================
  const shieldContent = (
    <div
      className="athleets-fc-shield relative flex w-full flex-col overflow-hidden text-white select-none"
      style={{ background: themeConfig.shellBg }}
    >
      {/* 1. Layered Football Stadium Artwork & Geometric Pattern Background */}
      <svg
        aria-hidden="true"
        viewBox="0 0 320 460"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full"
      >
        <defs>
          <radialGradient id={`spot-${uid}`} cx="52%" cy="32%" r="55%">
            <stop offset="0%" stopColor={themeConfig.spotlightColor} stopOpacity="0.42" />
            <stop offset="55%" stopColor={themeConfig.spotlightColor} stopOpacity="0.1" />
            <stop offset="100%" stopColor="#0b1522" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`ray-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={themeConfig.rayColor} stopOpacity="0.22" />
            <stop offset="100%" stopColor={themeConfig.rayColor} stopOpacity="0" />
          </linearGradient>
        </defs>

        <rect width="320" height="460" fill={`url(#spot-${uid})`} />
        <polygon points="110,0 240,0 120,280 25,280" fill={`url(#ray-${uid})`} />
        <polygon points="215,0 320,0 255,260 175,260" fill={`url(#ray-${uid})`} opacity="0.65" />

        <circle cx="160" cy="145" r="106" fill="none" stroke={themeConfig.secondaryColor} strokeOpacity="0.16" strokeWidth="1.2" />
        <circle cx="160" cy="145" r="68" fill="none" stroke={themeConfig.accentColor} strokeOpacity="0.14" strokeWidth="1" strokeDasharray="4 6" />
      </svg>

      {/* 2. Pointer-Tracking Holographic Foil Sheen */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 z-20 ${themeConfig.holoClass}`}
      />

      {/* 3. Precision Double-Bevel Metallic Collectible Frame SVG */}
      <svg
        aria-hidden="true"
        viewBox="0 0 320 460"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 z-30 h-full w-full"
      >
        <defs>
          <linearGradient id={`frame-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={themeConfig.frameStops[0]} />
            <stop offset="25%" stopColor={themeConfig.frameStops[1]} />
            <stop offset="50%" stopColor={themeConfig.frameStops[2]} />
            <stop offset="75%" stopColor={themeConfig.frameStops[3]} />
            <stop offset="100%" stopColor={themeConfig.frameStops[4]} />
          </linearGradient>
        </defs>
        <polygon
          points="160,2 268.8,13 308.8,33 318.5,53 318.5,363.4 292.8,395.6 160,458 27.2,395.6 1.5,363.4 1.5,53 11.2,33 51.2,13"
          fill="none"
          stroke={`url(#frame-${uid})`}
          strokeWidth="5"
          strokeLinejoin="miter"
        />
        <polygon
          points="160,10 263,20.5 301,39 310.5,57 310.5,358.5 286,389 160,449 34,389 9.5,358.5 9.5,57 19,39 57,20.5"
          fill="none"
          stroke={themeConfig.innerStroke}
          strokeWidth="1.2"
        />
        <polygon points="160,7 167,14 160,21 153,14" fill={themeConfig.accentColor} fillOpacity="0.9" />
      </svg>

      {/* 4. CARD CONTENT LAYER */}
      <div className="relative z-10 flex flex-1 flex-col pt-5">
        {/* Top ATHLEETS Header + LEGEND / SPECIAL Classification Indicator */}
        <div className="relative z-20 flex flex-col items-center gap-1 px-5 pt-1">
          <div className="flex items-center justify-center gap-1.5">
            <span
              className="h-[1px] w-7"
              style={{ background: `linear-gradient(to right, transparent, ${themeConfig.accentColor})` }}
            />
            <span
              className="inline-flex items-center gap-1 text-[9px] font-black uppercase tracking-[0.26em]"
              style={{ color: themeConfig.accentColor }}
            >
              <AthleetsEmblemMark className="h-3 w-3" />
              ATHLEETS
            </span>
            <span
              className="h-[1px] w-7"
              style={{ background: `linear-gradient(to left, transparent, ${themeConfig.accentColor})` }}
            />
          </div>

          {/* LEGEND Top Indicator — Original Gold Football Goal SVG (NO Emoji) */}
          {isLegend && (
            <div
              data-testid="card-legend-goal-indicator"
              title="LEGEND — Tournament Top Goal Scorer"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#f6dfa8]/75 bg-gradient-to-r from-[#211808]/90 via-[#38290e]/90 to-[#211808]/90 px-2.5 py-0.5 shadow-[0_0_14px_rgba(246,223,168,0.3)] backdrop-blur-xs"
            >
              <LegendGoalBadgeIcon uid={`hd-${uid}`} className="h-3.5 w-4.5" />
              <span className="text-[9px] font-black uppercase tracking-[0.2em] text-[#f6dfa8]">
                LEGEND
              </span>
            </div>
          )}

          {/* SPECIAL Top Indicator — Football Assist Emoji ⚽️➡️ */}
          {isSpecial && (
            <div
              data-testid="card-special-assist-indicator"
              title="SPECIAL — Tournament Top Assist Provider"
              aria-label="Top assist provider"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#7dd3fc]/70 bg-gradient-to-r from-[#0a223b]/90 via-[#123659]/90 to-[#0a223b]/90 px-2.5 py-0.5 shadow-[0_0_14px_rgba(56,189,248,0.32)] backdrop-blur-xs"
            >
              <span className="text-xs leading-none" aria-hidden="true">
                ⚽️➡️
              </span>
              <span className="text-[9px] font-black uppercase tracking-[0.2em] text-[#bae6fd]">
                SPECIAL
              </span>
            </div>
          )}
        </div>

        {/* UPPER SECTION: Prominent Circular Portrait + Floating Left Identity Rail */}
        <div className="relative mt-1 w-full">
          {/* Circular portrait framed prominently in the upper shield canvas */}
          <div className="relative z-10 w-full px-3 pl-12">
            <HeroShieldPortrait
              player={player}
              avatarSrc={avatarSrc}
              imgFailed={imgFailed}
              onImgError={handleImgError}
              themeConfig={themeConfig}
              uid={uid}
              size="full"
            />
          </div>

          {/* Floating FC Vertical Identity Rail (Left Side) */}
          <div className="absolute left-3.5 top-2 z-20 flex w-[60px] flex-col items-center gap-1.5 rounded-xl border border-white/15 bg-[#0a1522]/70 px-1.5 py-2 text-center shadow-md backdrop-blur-xs">
            {jerseyNumber !== null && (
              <span
                className="text-xl font-black leading-none tracking-tight tabular-nums drop-shadow-sm"
                style={{ color: themeConfig.accentColor }}
              >
                {jerseyNumber}
              </span>
            )}

            {role && (
              <div
                className={`flex flex-col items-center justify-center rounded-lg border px-2 py-1 ${
                  isCaptain
                    ? 'border-[#EAE0CF]/80 bg-[#EAE0CF]/20 text-[#EAE0CF]'
                    : 'border-white/20 bg-white/10 text-white'
                }`}
              >
                {isCaptain && <CaptainCrownIcon className="mb-0.5 h-3 w-3 text-[#EAE0CF]" />}
                <span className="text-[9px] font-black uppercase leading-none tracking-widest">
                  {isCaptain ? 'CAP' : 'PLR'}
                </span>
              </div>
            )}

            <div
              className="h-[1px] w-7 opacity-55"
              style={{ backgroundColor: themeConfig.accentColor }}
            />

            {/* Integrated Club Crest */}
            {resolvedTeam ? (
              <div className="rounded-lg bg-[#0e1a28]/80 p-0.5 shadow-sm ring-1 ring-white/20">
                <TeamCrest team={resolvedTeam} size="sm" />
              </div>
            ) : (
              <div
                aria-hidden="true"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/25 bg-[#0e1a28]/80 text-[9px] font-black tracking-wider text-[#EAE0CF]"
              >
                1337
              </div>
            )}

            {player?.campus && (
              <span className="max-w-[54px] truncate text-[8px] font-extrabold uppercase tracking-wider text-[#94B4C1]">
                {player.campus}
              </span>
            )}

            {isSelf && (
              <span className="rounded-full bg-[#EAE0CF] px-1.5 py-0.5 text-[8px] font-black uppercase tracking-widest text-[#213448]">
                YOU
              </span>
            )}
          </div>
        </div>

        {/* LOWER PLAYER INFO + 5-ATTRIBUTE STATS SECTION WITH BLURRED AVATAR BACKGROUND */}
        <div className="relative z-20 mt-0.5 flex flex-1 flex-col overflow-hidden px-5 pb-7 pt-2.5">
          {/* Blurred Avatar Background behind player identity & stats (only when avatar loaded) */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
            {avatarSrc && !imgFailed && (
              <img
                src={avatarSrc}
                alt=""
                data-testid="player-info-blurred-bg"
                className="h-full w-full scale-125 object-cover object-center opacity-35 blur-md saturate-110"
              />
            )}
            {/* Smooth dark translucent overlay & top gradient transition for sharp legibility */}
            <div className="absolute inset-0 bg-gradient-to-b from-[#0b1522]/75 via-[#0d1929]/82 to-[#09121e]/94" />
          </div>

          {/* Sculpted Player Nameplate */}
          <div className="relative z-10 text-center">
            <div className="flex items-center justify-center gap-2">
              <span className={`h-[1px] flex-1 bg-gradient-to-r ${themeConfig.dividerGradient}`} />
              <span
                className="h-1.5 w-1.5 rotate-45"
                style={{ backgroundColor: themeConfig.accentColor }}
              />
              <span className={`h-[1px] flex-1 bg-gradient-to-r ${themeConfig.dividerGradient}`} />
            </div>

            <h4
              title={fullName}
              className="mt-2 truncate px-1 text-[19px] font-black uppercase leading-tight tracking-wide text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.55)]"
            >
              {fullName}
            </h4>

            <div className="mt-0.5 flex flex-wrap items-center justify-center gap-x-1.5 gap-y-0.5 text-[10px] font-bold tracking-wider">
              {resolvedTeamName && (
                <span className="max-w-[140px] truncate uppercase" style={{ color: themeConfig.accentColor }}>
                  {resolvedTeamName}
                </span>
              )}
              {resolvedTeamName && player?.intraLogin && (
                <span className="text-white/40" aria-hidden="true">&bull;</span>
              )}
              {player?.intraLogin && (
                <span className="max-w-[125px] truncate font-mono text-[#94B4C1]">
                  @{player.intraLogin}
                </span>
              )}
              {groupName && !resolvedTeamName && (
                <span className="truncate uppercase text-[#94B4C1]">{groupName}</span>
              )}
            </div>

            {subtitle && (
              <p className="mt-0.5 truncate text-[9px] font-semibold tracking-wide text-[#94B4C1]/85">
                {subtitle}
              </p>
            )}

            <div className={`mx-auto mt-2.5 h-[1px] w-11/12 bg-gradient-to-r ${themeConfig.dividerGradient}`} />
          </div>

          {/* 5 BALANCED ATHLEETS FOOTBALL ATTRIBUTES (MAT · GOL · AST / YEL · RED) */}
          <div
            aria-label="Player football statistics"
            className="relative z-10 mt-3 space-y-2.5 px-2"
          >
            {/* Row 1: Primary 3-column output strip (MAT | GOL | AST) */}
            <div className="grid grid-cols-3 divide-x divide-white/15">
              {primaryStats.map((attr) => (
                <div
                  key={attr.key}
                  title={attr.tooltip}
                  className="flex flex-col items-center justify-center px-1 text-center"
                >
                  <span
                    data-testid={`player-stat-${attr.key}`}
                    className={`text-[18px] font-black leading-none tabular-nums ${attr.valueColor}`}
                  >
                    {attr.value}
                  </span>
                  <span className="mt-1 flex items-center gap-1 text-[9px] font-extrabold uppercase tracking-wider text-[#94B4C1]">
                    <span style={{ color: themeConfig.accentColor }}>{attr.icon}</span>
                    <span>{attr.code}</span>
                  </span>
                </div>
              ))}
            </div>

            {/* Subtle horizontal rule */}
            <div className={`mx-auto h-[1px] w-3/4 bg-gradient-to-r ${themeConfig.dividerGradient} opacity-60`} />

            {/* Row 2: Discipline 2-column strip tucked cleanly inside the tapering shield (YEL | RED) */}
            <div className="mx-auto grid w-3/4 grid-cols-2 divide-x divide-white/15">
              {disciplineStats.map((attr) => (
                <div
                  key={attr.key}
                  title={attr.tooltip}
                  className="flex items-center justify-center gap-2 px-2"
                >
                  <span
                    data-testid={`player-stat-${attr.key}`}
                    className={`text-[16px] font-black leading-none tabular-nums ${attr.valueColor}`}
                  >
                    {attr.value}
                  </span>
                  <span className="flex items-center gap-1 text-[9px] font-extrabold uppercase tracking-wider text-[#94B4C1]">
                    {attr.icon}
                    <span>{attr.code}</span>
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Bottom Shield Apex Ornament */}
          <div className="relative z-10 mt-3 flex flex-col items-center gap-1 pb-1.5">
            <div className={`h-[1px] w-14 bg-gradient-to-r ${themeConfig.dividerGradient}`} />
            <span style={{ color: themeConfig.accentColor }} className="opacity-85">
              <AthleetsEmblemMark className="h-4 w-4" />
            </span>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <article
      data-testid={testId}
      data-card-theme={themeConfig.id}
      className={`athleets-fc-stage group/card mx-auto flex w-full max-w-[310px] flex-col items-center ${className}`}
    >
      <div
        ref={tiltRef}
        data-hovering={isHovering ? 'true' : 'false'}
        onPointerEnter={handlePointerEnter}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        style={{
          filter: isHovering ? themeConfig.hoverShadow : themeConfig.dropShadow,
        }}
        className={`athleets-fc-tilt w-full ${selected ? 'scale-[1.01]' : ''}`}
      >
        {onClick ? (
          <button
            type="button"
            onClick={onClick}
            className="block w-full text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#EAE0CF]"
          >
            {shieldContent}
          </button>
        ) : (
          shieldContent
        )}
      </div>

      {/* Contextual Action Bar cleanly below the shield silhouette */}
      {(actions || badge) && (
        <div className="mt-2.5 flex w-full max-w-[270px] flex-wrap items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white/95 px-3 py-2 shadow-xs">
          {badge}
          {actions}
        </div>
      )}
    </article>
  );
}
