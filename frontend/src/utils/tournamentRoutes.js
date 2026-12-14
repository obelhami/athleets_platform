/**
 * Clean, deterministic tournament slug generation and URL routing helpers.
 * Database UUIDs are still used internally for all backend API calls.
 */

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const SECTION_TO_TAB = {
  '': 'overview',
  overview: 'overview',
  groups: 'groups',
  standings: 'standings',
  matches: 'matches',
  statistics: 'statistics',
  knockouts: 'knockout',
  knockout: 'knockout',
  players: 'players',
  teams: 'teams',
  management: 'management',
  'my-team': 'my-team',
};

export const TAB_TO_SECTION = {
  overview: '',
  groups: 'groups',
  standings: 'standings',
  matches: 'matches',
  statistics: 'statistics',
  knockout: 'knockouts',
  players: 'players',
  teams: 'teams',
  management: 'management',
  'my-team': 'my-team',
};

export function isUuid(value) {
  return UUID_REGEX.test(String(value || '').trim());
}

export function slugifyTournamentName(name) {
  const normalized = String(name || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return normalized || 'tournament';
}

/**
 * Assign deterministic, collision-free slugs for all visible tournaments.
 * Sorted by creation timestamp then ID so slugs remain stable across refreshes.
 */
export function buildTournamentSlugMap(tournaments = []) {
  const idToSlug = new Map();
  const slugToTournament = new Map();

  const sorted = [...(Array.isArray(tournaments) ? tournaments : [])]
    .filter((item) => item && item.id)
    .sort((a, b) => {
      const timeA = a.createdAt ? Date.parse(a.createdAt) : 0;
      const timeB = b.createdAt ? Date.parse(b.createdAt) : 0;
      if (!Number.isNaN(timeA) && !Number.isNaN(timeB) && timeA !== timeB) {
        return timeA - timeB;
      }
      return String(a.id).localeCompare(String(b.id));
    });

  for (const tournament of sorted) {
    const base = slugifyTournamentName(tournament.name);
    let candidate = base;

    if (slugToTournament.has(candidate) && tournament.campus) {
      const campusPart = slugifyTournamentName(tournament.campus);
      if (campusPart) {
        candidate = `${base}-${campusPart}`;
      }
    }

    if (slugToTournament.has(candidate)) {
      const seed = candidate;
      let counter = 2;
      while (slugToTournament.has(`${seed}-${counter}`)) {
        counter += 1;
      }
      candidate = `${seed}-${counter}`;
    }

    idToSlug.set(tournament.id, candidate);
    slugToTournament.set(candidate, tournament);
  }

  return { idToSlug, slugToTournament };
}

export function getTournamentSlug(tournamentOrId, allTournaments = []) {
  if (!tournamentOrId) return '';

  if (typeof tournamentOrId === 'string') {
    if (allTournaments.length > 0) {
      const { idToSlug } = buildTournamentSlugMap(allTournaments);
      const fromId = idToSlug.get(tournamentOrId);
      if (fromId) return fromId;
      const foundByName = allTournaments.find(
        (t) => slugifyTournamentName(t.name) === slugifyTournamentName(tournamentOrId)
      );
      if (foundByName) return idToSlug.get(foundByName.id) || '';
    }
    return isUuid(tournamentOrId) ? tournamentOrId : slugifyTournamentName(tournamentOrId);
  }

  if (tournamentOrId.id && allTournaments.length > 0) {
    const { idToSlug } = buildTournamentSlugMap(allTournaments);
    const mapped = idToSlug.get(tournamentOrId.id);
    if (mapped) return mapped;
  }

  if (tournamentOrId.name) {
    return slugifyTournamentName(tournamentOrId.name);
  }

  return tournamentOrId.id || '';
}

export function resolveTournamentFromParam(slugOrId, allTournaments = []) {
  const raw = String(slugOrId || '').trim();
  if (!raw || !Array.isArray(allTournaments) || allTournaments.length === 0) {
    return null;
  }

  const byId = allTournaments.find((item) => item.id === raw);
  if (byId) return byId;

  const { slugToTournament } = buildTournamentSlugMap(allTournaments);
  return slugToTournament.get(raw.toLowerCase()) || null;
}

export function buildTournamentUrl(tournamentOrSlug, tabOrSection = '', allTournaments = []) {
  const slug =
    typeof tournamentOrSlug === 'string' && !isUuid(tournamentOrSlug)
      ? tournamentOrSlug
      : getTournamentSlug(tournamentOrSlug, allTournaments);

  if (!slug) return '/tournaments';

  const normalizedSection = TAB_TO_SECTION[tabOrSection] ?? String(tabOrSection || '').replace(/^\/+|\/+$/g, '');
  if (!normalizedSection) {
    return `/tournaments/${encodeURIComponent(slug)}`;
  }

  return `/tournaments/${encodeURIComponent(slug)}/${encodeURIComponent(normalizedSection)}`;
}

export function resolveTabFromUrlSection(sectionParam) {
  if (!sectionParam) {
    return { tabId: 'overview', isValidSyntax: true };
  }
  const key = String(sectionParam).trim().toLowerCase();
  const mapped = SECTION_TO_TAB[key];
  if (!mapped) {
    return { tabId: null, isValidSyntax: false };
  }
  return { tabId: mapped, isValidSyntax: true };
}
