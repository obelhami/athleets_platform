import { useMemo, useState } from 'react';
import {
  findTeamLogoMeta,
  TEAM_LOGO_CATEGORIES,
  TEAM_LOGO_LIBRARY,
} from '../../../utils/teamLogos';
import { TeamCrest } from '../TournamentVisuals';

/**
 * Interactive global-exclusivity club crest gallery.
 * - Already-reserved logos are visually disabled, unselectable, and labeled "Already Taken"
 *   with owner club context.
 * - When editing a team (`currentTeamId`), that team's own currently assigned logo remains active
 *   and selectable while other teams' logos stay locked.
 */
export function TeamLogoPicker({
  teamName = '',
  value = '',
  onChange,
  takenLogos = [],
  currentTeamId = null,
  disabled = false,
  idPrefix = 'team-logo',
}) {
  const [activeCategory, setActiveCategory] = useState('all');
  const [showCustomUrl, setShowCustomUrl] = useState(
    () => Boolean(value && !findTeamLogoMeta(value))
  );

  const takenByUrlMap = useMemo(() => {
    const map = new Map();
    for (const item of takenLogos || []) {
      if (!item?.logoUrl) continue;
      if (currentTeamId && item.teamId === currentTeamId) continue;
      map.set(item.logoUrl, item);
    }
    return map;
  }, [takenLogos, currentTeamId]);

  const selectedMeta = useMemo(() => findTeamLogoMeta(value), [value]);

  const customUrlOwner = useMemo(() => {
    const clean = (value || '').trim();
    if (!clean) return null;
    return takenByUrlMap.get(clean) || null;
  }, [value, takenByUrlMap]);

  const visibleLogos = useMemo(() => {
    if (activeCategory === 'all') return TEAM_LOGO_LIBRARY;
    return TEAM_LOGO_LIBRARY.filter((item) => item.category === activeCategory);
  }, [activeCategory]);

  const takenInVisibleCount = useMemo(
    () => visibleLogos.filter((logo) => takenByUrlMap.has(logo.url)).length,
    [visibleLogos, takenByUrlMap]
  );

  const previewTeam = useMemo(
    () => ({
      name: teamName.trim() || 'Club Preview',
      logoUrl: value.trim() || null,
    }),
    [teamName, value]
  );

  return (
    <div
      data-testid={`${idPrefix}-picker`}
      className="space-y-3.5 rounded-2xl border border-slate-200 bg-[#F7F9FB]/80 p-3.5 sm:p-4"
    >
      {/* Live Club Identity Preview + Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-white px-3.5 py-2.5">
        <div className="flex min-w-0 items-center gap-3">
          <TeamCrest team={previewTeam} size="md" />
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-[#213448]">
              {teamName.trim() || 'Club Name Preview'}
            </p>
            <p className="truncate text-xs text-[#547792]">
              {selectedMeta
                ? selectedMeta.name
                : value.trim()
                  ? 'Custom club crest URL'
                  : 'Default monogram fallback (no logo selected)'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-[#547792]">
            {visibleLogos.length - takenInVisibleCount} available
            {takenInVisibleCount > 0 ? ` · ${takenInVisibleCount} taken` : ''}
          </span>
          {value && (
            <button
              type="button"
              disabled={disabled}
              onClick={() => onChange('')}
              className="cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-[#547792] transition hover:border-slate-300 hover:text-[#213448] disabled:opacity-50"
            >
              Use Default
            </button>
          )}
          <button
            type="button"
            disabled={disabled}
            onClick={() => setShowCustomUrl((prev) => !prev)}
            className="cursor-pointer rounded-lg border border-[#94B4C1]/60 bg-[#EAE0CF]/40 px-2.5 py-1 text-xs font-semibold text-[#213448] transition hover:bg-[#EAE0CF] disabled:opacity-50"
          >
            {showCustomUrl ? 'Hide URL' : 'Custom URL'}
          </button>
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {TEAM_LOGO_CATEGORIES.map((cat) => {
          const isActive = activeCategory === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              disabled={disabled}
              onClick={() => setActiveCategory(cat.id)}
              className={`shrink-0 cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition ${
                isActive
                  ? 'bg-[#213448] text-white'
                  : 'border border-slate-200 bg-white text-[#547792] hover:border-[#94B4C1] hover:text-[#213448]'
              }`}
            >
              {cat.label}
            </button>
          );
        })}
      </div>

      {/* Responsive Visual Logo Grid */}
      <div className="grid max-h-64 grid-cols-2 gap-2 overflow-y-auto pr-1 min-[440px]:grid-cols-3 sm:grid-cols-4 md:grid-cols-5">
        {visibleLogos.map((logo) => {
          const takenOwner = takenByUrlMap.get(logo.url) || null;
          const isTaken = Boolean(takenOwner);
          const selected = value === logo.url && !isTaken;
          const buttonDisabled = disabled || isTaken;

          return (
            <button
              key={logo.id}
              type="button"
              disabled={buttonDisabled}
              aria-disabled={buttonDisabled}
              title={
                isTaken
                  ? `${logo.name} — Already Taken by ${takenOwner.teamName}${
                      takenOwner.tournamentName ? ` (${takenOwner.tournamentName})` : ''
                    }`
                  : logo.name
              }
              aria-label={
                isTaken
                  ? `${logo.name} (Already Taken by ${takenOwner.teamName})`
                  : `Select ${logo.name} logo`
              }
              aria-pressed={selected}
              data-testid={`logo-option-${logo.id}`}
              data-taken={isTaken ? 'true' : 'false'}
              onClick={() => {
                if (buttonDisabled) return;
                onChange(selected ? '' : logo.url);
              }}
              className={`group relative flex flex-col items-center justify-between gap-1.5 rounded-xl border p-2.5 text-center transition ${
                isTaken
                  ? 'cursor-not-allowed border-slate-200 bg-slate-100/90 opacity-60'
                  : selected
                    ? 'cursor-pointer border-[#213448] bg-[#EAE0CF]/45 ring-2 ring-[#213448]/35'
                    : 'cursor-pointer border-slate-200/80 bg-white hover:border-[#94B4C1] hover:bg-slate-50'
              }`}
            >
              <img
                src={logo.url}
                alt={logo.name}
                loading="lazy"
                className={`h-10 w-10 object-contain transition-transform duration-150 ${
                  isTaken ? 'grayscale' : 'group-hover:scale-105'
                }`}
              />

              <div className="w-full min-w-0">
                <p className="truncate text-[10px] font-semibold text-[#213448]">{logo.name}</p>
                {isTaken && (
                  <div className="mt-0.5 space-y-0.5">
                    <span
                      data-testid={`logo-taken-badge-${logo.id}`}
                      className="inline-block rounded-full border border-slate-300 bg-white px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-slate-600"
                    >
                      Already Taken
                    </span>
                    <p
                      title={takenOwner.teamName}
                      className="truncate text-[9px] font-medium text-slate-500"
                    >
                      {takenOwner.teamName}
                    </p>
                  </div>
                )}
              </div>

              {selected && (
                <span
                  aria-hidden="true"
                  className="absolute right-1.5 top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#213448] text-[9px] font-bold text-[#EAE0CF]"
                >
                  ✓
                </span>
              )}
            </button>
          );
        })}
      </div>

      {showCustomUrl && (
        <div className="space-y-1">
          <label
            htmlFor={`${idPrefix}-custom-url`}
            className="block text-xs font-semibold text-[#213448]"
          >
            Custom Crest URL (HTTPS optional)
          </label>
          <input
            id={`${idPrefix}-custom-url`}
            type="url"
            disabled={disabled}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="https://..."
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-[#213448] focus:border-[#213448] focus:outline-none focus:ring-2 focus:ring-[#94B4C1]/40"
          />
          {customUrlOwner && (
            <p role="alert" className="text-xs font-semibold text-red-700">
              Already Taken by {customUrlOwner.teamName}. Choose a different crest URL.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
