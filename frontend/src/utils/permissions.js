export const ROLES = {
  SUPER_USER: 'SUPER_USER',
  BDS: 'BDS',
  PLAYER: 'PLAYER',
};

export const ROLE_LABELS = {
  [ROLES.SUPER_USER]: 'Super User',
  [ROLES.BDS]: 'BDS Admin',
  [ROLES.PLAYER]: 'Player',
};

export function canAccessAdmin(role) {
  return role === ROLES.SUPER_USER;
}

export function canManageBDSRequests(role) {
  return role === ROLES.SUPER_USER;
}

export function isTournamentOrganizer(role) {
  return role === ROLES.SUPER_USER || role === ROLES.BDS;
}

export function canCreateTournaments(role) {
  return isTournamentOrganizer(role);
}

export function canCreateTeams(role) {
  return isTournamentOrganizer(role);
}

export function canCreateGroups(role) {
  return isTournamentOrganizer(role);
}

export function canAssignCaptain(role) {
  return isTournamentOrganizer(role);
}

export function canManageTournamentConfig(role) {
  return isTournamentOrganizer(role);
}

export function canManageMarket(role) {
  return role === ROLES.SUPER_USER || role === ROLES.BDS;
}

export function canViewPlayerInvites(role) {
  return role === ROLES.PLAYER;
}

export function isTeamCaptainForUser(team, user) {
  if (!team || !user || user.role !== ROLES.PLAYER) return false;
  return (team.members || []).some(
    (member) =>
      member.role === 'CAPTAIN' &&
      (member.user?.id === user.id || member.userId === user.id)
  );
}

export function isPlayerInTeam(team, user) {
  if (!team || !user || user.role !== ROLES.PLAYER) return false;
  return (team.members || []).some(
    (member) => member.user?.id === user.id || member.userId === user.id
  );
}

export function findPlayerTeamForUser(teams, user) {
  if (!Array.isArray(teams) || !user || user.role !== ROLES.PLAYER) return null;
  return teams.find((team) => isPlayerInTeam(team, user)) || null;
}

export function findCaptainTeamForUser(teams, user) {
  if (!Array.isArray(teams) || !user || user.role !== ROLES.PLAYER) return null;
  return teams.find((team) => isTeamCaptainForUser(team, user)) || null;
}

export function canCaptainManageTeamPlayers(user, team) {
  return isTeamCaptainForUser(team, user);
}

/**
 * Team roster additions/management are permitted for:
 * - SUPER_USER (all tournaments)
 * - BDS (tournaments they own or on their assigned campus)
 * - CAPTAIN (their own team only)
 */
export function canManageTournamentForUser(user, tournament = null) {
  if (!user || !tournament) return false;
  if (user.role === ROLES.SUPER_USER) return true;
  if (user.role === ROLES.BDS) {
    return Boolean(user.campus) && tournament.campus === user.campus;
  }
  return false;
}

export function canManageTeamRoster(user, team, tournament = null) {
  if (!user) return false;
  if (user.role === ROLES.SUPER_USER) return true;
  if (user.role === ROLES.BDS) {
    if (!user.campus) return false;
    if (!tournament) return true;
    return tournament.campus === user.campus;
  }
  if (user.role === ROLES.PLAYER) {
    return isTeamCaptainForUser(team, user);
  }
  return false;
}

export function getRoleLabel(role) {
  return ROLE_LABELS[role] || role || 'User';
}

export function getDashboardNavItems(role) {
  const items = [
    {
      id: 'overview',
      label: 'Overview',
      to: '/dashboard',
      end: true,
      roles: [ROLES.SUPER_USER, ROLES.BDS, ROLES.PLAYER],
    },
    {
      id: 'bds-requests',
      label: 'BDS Requests',
      to: '/dashboard/bds-requests',
      end: false,
      roles: [ROLES.SUPER_USER],
    },
    {
      id: 'bds-accounts',
      label: 'BDS Accounts',
      to: '/dashboard/bds-accounts',
      end: false,
      roles: [ROLES.SUPER_USER],
    },
    {
      id: 'tournaments',
      label: 'Tournaments',
      to: '/tournaments',
      end: false,
      roles: [ROLES.SUPER_USER, ROLES.BDS, ROLES.PLAYER],
    },
    {
      id: 'market',
      label: 'Market',
      to: '/dashboard/market',
      end: false,
      roles: [ROLES.SUPER_USER, ROLES.BDS],
    },
    {
      id: 'invites',
      label: 'Team Invites',
      to: '/dashboard/invites',
      end: false,
      roles: [ROLES.PLAYER],
    },
  ];

  return items.filter((item) => item.roles.includes(role));
}
