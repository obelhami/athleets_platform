/**
 * UUID-based tournament URL and section routing helpers.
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

export function buildTournamentUrl(tournamentOrId, tabOrSection = '') {
  const rawId =
    typeof tournamentOrId === 'string'
      ? tournamentOrId.trim()
      : String(tournamentOrId?.id || '').trim();

  if (!isUuid(rawId)) {
    return '/tournaments';
  }

  const normalizedSection =
    TAB_TO_SECTION[tabOrSection] ??
    String(tabOrSection || '').replace(/^\/+|\/+$/g, '');

  if (!normalizedSection) {
    return `/tournaments/${encodeURIComponent(rawId)}`;
  }

  return `/tournaments/${encodeURIComponent(rawId)}/${encodeURIComponent(normalizedSection)}`;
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
