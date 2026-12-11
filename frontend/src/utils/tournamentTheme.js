/**
 * Deterministic competition visual identity derived strictly from actual tournament
 * API fields (format, bracketLegs, leagueLegs, groupCount, name).
 * Preserves the core Athleets brand palette (#213448, #547792, #94B4C1, #EAE0CF)
 * with refined football competition accents.
 */

const THEMES = {
  league: {
    id: 'league',
    competitionLabel: 'Premier League Format',
    subtitle: 'Round-Robin League Division',
    heroBg: 'bg-gradient-to-br from-[#213448] via-[#2b2246] to-[#213448]',
    heroAccentBar: 'from-[#94B4C1] via-[#c084fc] to-[#EAE0CF]',
    heroPatternOpacity: 'opacity-20',
    badgeClasses: 'border-[#94B4C1]/40 bg-[#3a2858]/80 text-[#EAE0CF]',
    accentPill: 'bg-[#EAE0CF] text-[#213448]',
    cardTopBar: 'from-[#213448] via-[#4a3269] to-[#547792]',
    cardBorderHover: 'hover:border-[#547792]',
    activeTabClasses: 'bg-[#213448] text-[#EAE0CF] shadow-sm ring-1 ring-[#94B4C1]/40',
    groupHeaderBg: 'bg-gradient-to-r from-[#213448] to-[#3a2858]',
    progressFill: 'bg-gradient-to-r from-[#547792] to-[#94B4C1]',
    accentText: 'text-[#547792]',
    accentDot: 'bg-[#94B4C1]',
  },
  champions: {
    id: 'champions',
    competitionLabel: 'Champions Cup Format',
    subtitle: 'Group Stage & Two-Leg Knockouts',
    heroBg: 'bg-gradient-to-br from-[#142038] via-[#213448] to-[#1a3352]',
    heroAccentBar: 'from-[#94B4C1] via-[#e2ecf5] to-[#547792]',
    heroPatternOpacity: 'opacity-25',
    badgeClasses: 'border-[#94B4C1]/50 bg-[#1a3352]/80 text-[#EAE0CF]',
    accentPill: 'bg-[#94B4C1]/25 text-[#EAE0CF] border border-[#94B4C1]/40',
    cardTopBar: 'from-[#142038] via-[#213448] to-[#94B4C1]',
    cardBorderHover: 'hover:border-[#547792]',
    activeTabClasses: 'bg-[#1a3352] text-white shadow-sm ring-1 ring-[#94B4C1]/50',
    groupHeaderBg: 'bg-gradient-to-r from-[#142038] via-[#213448] to-[#2e4b6b]',
    progressFill: 'bg-gradient-to-r from-[#213448] to-[#94B4C1]',
    accentText: 'text-[#547792]',
    accentDot: 'bg-[#94B4C1]',
  },
  worldcup: {
    id: 'worldcup',
    competitionLabel: 'Championship Cup Format',
    subtitle: 'Group Stage & Knockout Finals',
    heroBg: 'bg-gradient-to-br from-[#213448] via-[#4a1c2d] to-[#213448]',
    heroAccentBar: 'from-[#EAE0CF] via-[#d4af6a] to-[#94B4C1]',
    heroPatternOpacity: 'opacity-20',
    badgeClasses: 'border-[#EAE0CF]/40 bg-[#5c2036]/80 text-[#EAE0CF]',
    accentPill: 'bg-[#EAE0CF] text-[#213448]',
    cardTopBar: 'from-[#5c2036] via-[#213448] to-[#d4af6a]',
    cardBorderHover: 'hover:border-[#547792]',
    activeTabClasses: 'bg-[#213448] text-[#EAE0CF] shadow-sm ring-1 ring-[#EAE0CF]/40',
    groupHeaderBg: 'bg-gradient-to-r from-[#213448] via-[#4a1c2d] to-[#547792]',
    progressFill: 'bg-gradient-to-r from-[#547792] to-[#d4af6a]',
    accentText: 'text-[#547792]',
    accentDot: 'bg-[#d4af6a]',
  },
  default: {
    id: 'default',
    competitionLabel: 'Football Competition',
    subtitle: 'Official 1337 Campus Tournament',
    heroBg: 'bg-gradient-to-br from-[#213448] via-[#2c4761] to-[#213448]',
    heroAccentBar: 'from-[#94B4C1] via-[#EAE0CF] to-[#547792]',
    heroPatternOpacity: 'opacity-20',
    badgeClasses: 'border-[#94B4C1]/40 bg-[#547792]/40 text-[#EAE0CF]',
    accentPill: 'bg-[#EAE0CF] text-[#213448]',
    cardTopBar: 'from-[#213448] via-[#547792] to-[#94B4C1]',
    cardBorderHover: 'hover:border-[#547792]',
    activeTabClasses: 'bg-[#213448] text-white shadow-sm',
    groupHeaderBg: 'bg-gradient-to-r from-[#213448] to-[#547792]',
    progressFill: 'bg-gradient-to-r from-[#213448] to-[#547792]',
    accentText: 'text-[#547792]',
    accentDot: 'bg-[#94B4C1]',
  },
};

export function getTournamentTheme(tournament) {
  if (!tournament || !tournament.format) {
    return THEMES.default;
  }

  const format = String(tournament.format).toUpperCase();
  const name = String(tournament.name || '');

  if (format === 'LIGA') {
    return {
      ...THEMES.league,
      subtitle:
        tournament.leagueLegs === 2
          ? 'Double Round-Robin League (Home & Away)'
          : 'Single Round-Robin League Division',
    };
  }

  if (format === 'GROUPS') {
    const isTwoLegClubCup =
      tournament.bracketLegs === 2 ||
      tournament.leagueLegs === 2 ||
      /champions|ucl|club|star|europe/i.test(name);

    if (isTwoLegClubCup) {
      return {
        ...THEMES.champions,
        subtitle: tournament.groupCount
          ? `${tournament.groupCount} Groups · Top ${tournament.qualifiersCount || 0} to Knockouts`
          : 'Group Stage & Two-Leg Knockout Cup',
      };
    }

    return {
      ...THEMES.worldcup,
      subtitle: tournament.groupCount
        ? `${tournament.groupCount} Groups · Top ${tournament.qualifiersCount || 0} Qualify for Finals`
        : 'Group Stage & Knockout Finals',
    };
  }

  return THEMES.default;
}

export function getStatusBadgeStyle(status) {
  switch (status) {
    case 'ONGOING':
      return {
        label: 'In Progress',
        classes: 'border-emerald-300/60 bg-emerald-500/20 text-emerald-100',
        lightClasses: 'border-emerald-200 bg-emerald-50 text-emerald-800',
        dot: 'bg-emerald-400',
      };
    case 'READY_TO_START':
      return {
        label: 'Ready to Start',
        classes: 'border-amber-300/60 bg-amber-500/20 text-amber-100',
        lightClasses: 'border-amber-300 bg-amber-50 text-amber-900',
        dot: 'bg-amber-400',
      };
    case 'REGISTRATION':
      return {
        label: 'Registration Open',
        classes: 'border-[#EAE0CF]/50 bg-[#EAE0CF]/20 text-[#EAE0CF]',
        lightClasses: 'border-[#94B4C1]/60 bg-[#EAE0CF]/60 text-[#213448]',
        dot: 'bg-[#EAE0CF]',
      };
    case 'COMPLETED':
      return {
        label: 'Completed',
        classes: 'border-[#94B4C1]/50 bg-[#94B4C1]/20 text-white',
        lightClasses: 'border-slate-200 bg-slate-100 text-[#213448]',
        dot: 'bg-[#94B4C1]',
      };
    case 'CANCELLED':
      return {
        label: 'Cancelled',
        classes: 'border-red-300/50 bg-red-500/20 text-red-100',
        lightClasses: 'border-red-200 bg-red-50 text-red-700',
        dot: 'bg-red-400',
      };
    default:
      return {
        label: status || 'Scheduled',
        classes: 'border-white/25 bg-white/10 text-white',
        lightClasses: 'border-slate-200 bg-slate-100 text-[#213448]',
        dot: 'bg-white',
      };
  }
}

export function formatCompetitionDate(dateValue) {
  if (!dateValue) return 'TBD';
  const parsed = new Date(dateValue);
  if (Number.isNaN(parsed.getTime())) return 'TBD';
  return parsed.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function deriveSeasonLabel(dateValue) {
  if (!dateValue) return null;
  const parsed = new Date(dateValue);
  if (Number.isNaN(parsed.getTime())) return null;
  const year = parsed.getFullYear();
  const month = parsed.getMonth();
  return month >= 7 ? `${year}/${String(year + 1).slice(-2)} Season` : `${year} Edition`;
}
