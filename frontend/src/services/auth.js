// In production Docker builds (VITE_API_URL=""), relative /api/* paths proxy via Nginx to backend:5001.
// In local Vite dev, fallback to http://localhost:5001 unless VITE_API_URL is set.
const rawApiUrl = import.meta.env.VITE_API_URL;
const API_URL = (
  rawApiUrl !== undefined
    ? rawApiUrl
    : import.meta.env.DEV
      ? 'http://localhost:5001'
      : ''
).replace(/\/+$/, '');

const NO_REFRESH_PATHS = new Set([
  '/api/auth/login',
  '/api/auth/signup',
  '/api/auth/refresh',
  '/api/auth/logout',
  '/api/auth/set-password',
  '/api/auth/validate-invitation',
  '/api/auth/forgot-password',
  '/api/auth/reset-password',
]);

let activeRefreshPromise = null;
let lastRefreshSucceededAt = 0;

async function refreshSessionOnce() {
  if (!activeRefreshPromise) {
    activeRefreshPromise = (async () => {
      const response = await fetch(`${API_URL}/api/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
        body: '{}',
      });

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        const error = new Error(data?.message || `Session expired (${response.status})`);
        error.status = response.status;
        throw error;
      }

      lastRefreshSucceededAt = Date.now();

      if (typeof window !== 'undefined' && data?.user) {
        window.dispatchEvent(
          new CustomEvent('athleets:session-refreshed', { detail: { user: data.user } })
        );
      }

      return data;
    })().finally(() => {
      activeRefreshPromise = null;
    });
  }

  return activeRefreshPromise;
}

async function request(path, options = {}, hasRetried = false) {
  const { headers: customHeaders = {}, silentUnauthorized = false, ...restOptions } = options;
  const isFormData = restOptions.body instanceof FormData;
  const pathname = path.split('?')[0];
  const requestStartedAt = Date.now();

  const response = await fetch(`${API_URL}${path}`, {
    credentials: 'include',
    ...restOptions,
    headers: {
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      ...customHeaders,
    },
  });

  if (response.status === 401 && !NO_REFRESH_PATHS.has(pathname)) {
    if (!hasRetried) {
      try {
        if (lastRefreshSucceededAt <= requestStartedAt) {
          await refreshSessionOnce();
        }
        return request(path, options, true);
      } catch (refreshError) {
        if (typeof window !== 'undefined' && !silentUnauthorized) {
          window.dispatchEvent(new CustomEvent('athleets:unauthorized'));
        }
        throw refreshError;
      }
    }

    if (typeof window !== 'undefined' && !silentUnauthorized) {
      window.dispatchEvent(new CustomEvent('athleets:unauthorized'));
    }
  }

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const error = new Error(data?.message || `Request failed (${response.status})`);
    error.status = response.status;
    console.log("Request failed here !!! :", error);
    if (data?.code) error.code = data.code;
    if (data?.details !== undefined) error.details = data.details;
    error.data = data;
    throw error;
  }

  return data;
}

export async function login({ email, password }) {
  return request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export async function signup({ firstName, lastName, campus, email, phoneNumber }) {
  return request('/api/auth/signup', {
    method: 'POST',
    body: JSON.stringify({
      firstName,
      lastName,
      campus,
      email,
      phoneNumber,
    }),
  });
}

export function loginWith42() {
  window.location.href = `${API_URL}/api/auth/42`;
}

export async function forgotPassword(email) {
  return request('/api/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

export async function validateBDSInvitation(token) {
  return request(`/api/auth/validate-invitation?token=${encodeURIComponent(token)}`, {
    method: 'GET',
  });
}

export async function setBDSPassword({ token, password, confirmPassword }) {
  return request('/api/auth/set-password', {
    method: 'POST',
    body: JSON.stringify({ token, password, confirmPassword }),
  });
}

export async function getCurrentUser(options = {}) {
  return request('/api/auth/me', {
    method: 'GET',
    ...options,
  });
}

export async function refreshSession() {
  return refreshSessionOnce();
}

export async function logout() {
  lastRefreshSucceededAt = 0;
  return request('/api/auth/logout', {
    method: 'POST',
    body: '{}',
  });
}

export async function createTournament(payload) {
  return request('/api/tournaments', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function getMyInvites() {
  return request('/api/tournaments/invites/me', {
    method: 'GET',
  });
}

export async function respondToInvite(inviteId, action) {
  return request(`/api/tournaments/invites/${inviteId}/respond`, {
    method: 'POST',
    body: JSON.stringify({ action }),
  });
}

export async function getTeamInvites(tournamentId, teamId) {
  return request(
    `/api/tournaments/${encodeURIComponent(tournamentId)}/teams/${encodeURIComponent(teamId)}/invites`,
    { method: 'GET' }
  );
}

export async function cancelTeamInvite(inviteId) {
  return request(`/api/tournaments/invites/${encodeURIComponent(inviteId)}/cancel`, {
    method: 'PATCH',
  });
}

export async function getTournaments() {
  return request('/api/tournaments', {
    method: 'GET',
  });
}

export async function getTournamentEligiblePlayers(tournamentId) {
  return request(`/api/tournaments/${encodeURIComponent(tournamentId)}/eligible-players`, {
    method: 'GET',
  });
}

export async function getTeamLogoAvailability(tournamentId = null) {
  const query = tournamentId
    ? `?tournamentId=${encodeURIComponent(tournamentId)}`
    : '';
  return request(`/api/tournaments/logos/availability${query}`, {
    method: 'GET',
  });
}

export async function updateTournament(tournamentId, payload) {
  return request(`/api/tournaments/${encodeURIComponent(tournamentId)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function deleteTournament(
  tournamentId,
  { confirmCascade = false } = {}
) {
  const query = confirmCascade ? '?confirmCascade=true' : '';
  return request(
    `/api/tournaments/${encodeURIComponent(tournamentId)}${query}`,
    {
      method: 'DELETE',
    }
  );
}

export async function createTournamentTeam(tournamentId, payload) {
  return request(`/api/tournaments/${encodeURIComponent(tournamentId)}/teams`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateTournamentTeam(tournamentId, teamId, payload) {
  return request(
    `/api/tournaments/${encodeURIComponent(tournamentId)}/teams/${encodeURIComponent(teamId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }
  );
}

export async function getTeamDeletePreview(tournamentId, teamId) {
  return request(
    `/api/tournaments/${encodeURIComponent(tournamentId)}/teams/${encodeURIComponent(teamId)}/delete-preview`,
    {
      method: 'GET',
    }
  );
}

export async function deleteTournamentTeam(
  tournamentId,
  teamId,
  { confirmCascade = false } = {}
) {
  const query = confirmCascade ? '?confirmCascade=true' : '';
  return request(
    `/api/tournaments/${encodeURIComponent(tournamentId)}/teams/${encodeURIComponent(teamId)}${query}`,
    {
      method: 'DELETE',
    }
  );
}

export async function assignTeamCaptain(tournamentId, teamId, userId) {
  return request(
    `/api/tournaments/${encodeURIComponent(tournamentId)}/teams/${encodeURIComponent(teamId)}/captain`,
    {
      method: 'PUT',
      body: JSON.stringify({ userId }),
    }
  );
}

export async function getTournamentGroups(tournamentId) {
  return request(`/api/tournaments/${encodeURIComponent(tournamentId)}/groups`, {
    method: 'GET',
  });
}

export async function getTournamentTeams(tournamentId) {
  return request(`/api/tournaments/${encodeURIComponent(tournamentId)}/teams`, {
    method: 'GET',
  });
}

export async function getTournamentPlayers(tournamentId) {
  return request(`/api/tournaments/${encodeURIComponent(tournamentId)}/players`, {
    method: 'GET',
  });
}

export async function getTournamentMatches(tournamentId) {
  return request(`/api/tournaments/${encodeURIComponent(tournamentId)}/matches`, {
    method: 'GET',
  });
}

export async function getTeamRoster(tournamentId, teamId) {
  return request(
    `/api/tournaments/${encodeURIComponent(tournamentId)}/teams/${encodeURIComponent(teamId)}/members`,
    {
      method: 'GET',
    }
  );
}

export async function getTeamEligiblePlayers(tournamentId, teamId) {
  return request(
    `/api/tournaments/${encodeURIComponent(tournamentId)}/teams/${encodeURIComponent(teamId)}/eligible-players`,
    { method: 'GET' }
  );
}

export async function addTeamMember(tournamentId, teamId, payload) {
  return request(
    `/api/tournaments/${encodeURIComponent(tournamentId)}/teams/${encodeURIComponent(teamId)}/members`,
    {
      method: 'POST',
      body: JSON.stringify(typeof payload === 'string' ? { userId: payload } : payload),
    }
  );
}

export async function sendTeamInvite(tournamentId, teamId, payload) {
  return request(
    `/api/tournaments/${encodeURIComponent(tournamentId)}/teams/${encodeURIComponent(teamId)}/invites`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    }
  );
}

export async function removeTeamMember(tournamentId, teamId, memberUserId) {
  return request(
    `/api/tournaments/${encodeURIComponent(tournamentId)}/teams/${encodeURIComponent(teamId)}/members/${encodeURIComponent(memberUserId)}`,
    {
      method: 'DELETE',
    }
  );
}

export async function updateTournamentMarket(tournamentId, payload) {
  return request(`/api/tournaments/${encodeURIComponent(tournamentId)}/market`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function updateTournamentStatus(tournamentId, status) {
  return request(`/api/tournaments/${encodeURIComponent(tournamentId)}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export async function createGroup({ name, tournamentId }) {
  return request('/api/groups', {
    method: 'POST',
    body: JSON.stringify({ name, tournamentId }),
  });
}

export async function addTeamToGroup(groupId, teamId) {
  return request(`/api/groups/${encodeURIComponent(groupId)}/teams`, {
    method: 'POST',
    body: JSON.stringify({ teamId }),
  });
}

export async function removeTeamFromGroup(groupId, teamId) {
  return request(
    `/api/groups/${encodeURIComponent(groupId)}/teams/${encodeURIComponent(teamId)}`,
    {
      method: 'DELETE',
    }
  );
}

export async function createMatch(payload) {
  return request('/api/matches', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function getMatches(params = {}) {
  const search = new URLSearchParams();
  if (params.tournamentId) search.set('tournamentId', params.tournamentId);
  if (params.status) search.set('status', params.status);
  const query = search.toString();
  return request(`/api/matches${query ? `?${query}` : ''}`, {
    method: 'GET',
  });
}

export async function getMatchById(matchId) {
  return request(`/api/matches/${encodeURIComponent(matchId)}`, {
    method: 'GET',
  });
}

export async function startMatch(matchId) {
  return request(`/api/matches/${encodeURIComponent(matchId)}/start`, {
    method: 'PATCH',
  });
}

export async function addMatchEvent(matchId, payload) {
  return request(`/api/matches/${encodeURIComponent(matchId)}/events`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateMatchEvent(matchId, eventId, payload) {
  return request(
    `/api/matches/${encodeURIComponent(matchId)}/events/${encodeURIComponent(eventId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }
  );
}

export async function deleteMatchEvent(matchId, eventId) {
  return request(
    `/api/matches/${encodeURIComponent(matchId)}/events/${encodeURIComponent(eventId)}`,
    {
      method: 'DELETE',
    }
  );
}

export async function finishMatch(matchId) {
  return request(`/api/matches/${encodeURIComponent(matchId)}/finish`, {
    method: 'PATCH',
  });
}

export async function updateFinishedMatchResult(matchId, payload) {
  return request(`/api/matches/${encodeURIComponent(matchId)}/result`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function getTournamentStatistics(tournamentId) {
  return request(`/api/tournaments/${encodeURIComponent(tournamentId)}/statistics`, {
    method: 'GET',
  });
}

export async function generateTournamentFixtures(tournamentId, payload = {}) {
  return request(`/api/tournaments/${encodeURIComponent(tournamentId)}/matches/generate`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function scheduleMatch(matchId, scheduledAt) {
  return request(`/api/matches/${encodeURIComponent(matchId)}/schedule`, {
    method: 'PATCH',
    body: JSON.stringify({ scheduledAt }),
  });
}

export async function getMatchDeletePreview(matchId) {
  return request(`/api/matches/${encodeURIComponent(matchId)}/delete-preview`, {
    method: 'GET',
  });
}

export async function deleteMatch(matchId, { confirmCascade = false } = {}) {
  const query = confirmCascade ? '?confirmCascade=true' : '';
  return request(`/api/matches/${encodeURIComponent(matchId)}${query}`, {
    method: 'DELETE',
  });
}

export async function getMarketStatus(tournamentId) {
  const query = tournamentId ? `?tournamentId=${encodeURIComponent(tournamentId)}` : '';
  return request(`/api/market${query}`, {
    method: 'GET',
  });
}

export async function activateMarket(payload) {
  return request('/api/market/activate', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function getMyNotifications() {
  return request('/api/notifications', {
    method: 'GET',
  });
}

export async function markNotificationRead(notificationId) {
  return request(`/api/notifications/${encodeURIComponent(notificationId)}/read`, {
    method: 'PATCH',
    body: '{}',
  });
}

export async function markAllNotificationsRead() {
  return request('/api/notifications/read-all', {
    method: 'PATCH',
    body: '{}',
  });
}

export function getUserAvatarUrl(userId) {
  if (!userId) return '';
  return `${API_URL}/api/users/${encodeURIComponent(userId)}/avatar`;
}

export async function getAdminOverview() {
  return request('/api/admin/overview', {
    method: 'GET',
  });
}

export async function getBDSRequests() {
  return request('/api/admin/bds/requests', {
    method: 'GET',
  });
}

export async function getBDSAccounts() {
  return request('/api/admin/bds/accounts', {
    method: 'GET',
  });
}

export async function acceptBDSRequest(id) {
  return request(`/api/admin/bds/${id}/accept`, {
    method: 'POST',
  });
}

export async function deleteBDSRequest(id) {
  return request(`/api/admin/bds/${id}`, {
    method: 'DELETE',
  });
}
