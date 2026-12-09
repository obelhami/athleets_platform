import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  addTeamMember,
  getMyInvites,
  getTeamRoster,
  getTournamentGroups,
  getTournamentMatches,
  getTournamentPlayers,
  getTournamentTeams,
  getTournaments,
  removeTeamMember,
  respondToInvite,
} from '../../../services/auth';
import {
  findPlayerTeamForUser,
  isTeamCaptainForUser,
} from '../../../utils/permissions';
import {
  deriveSeasonLabel,
  formatCompetitionDate,
  getStatusBadgeStyle,
  getTournamentTheme,
} from '../../../utils/tournamentTheme';
import { CompetitionCrest, PlayerProfileModal } from '../TournamentVisuals';
import { TournamentSelect } from '../selectors/TournamentSelect';
import { PlayerOverviewSection } from './PlayerOverviewSection';
import { PlayerGroupsSection } from './PlayerGroupsSection';
import { PlayerTeamsSection } from './PlayerTeamsSection';
import { PlayerMatchesSection } from './PlayerMatchesSection';
import { PlayerMyTeamSection } from './PlayerMyTeamSection';
import { PlayerStatsSection } from './PlayerStatsSection';

const KNOWN_TEAMS_STORAGE_PREFIX = 'athleets_known_teams:';
const KNOWN_GROUPS_STORAGE_PREFIX = 'athleets_known_groups:';
const KNOWN_MATCHES_STORAGE_PREFIX = 'athleets_known_matches:';

function readStoredTeamIds(tournamentId) {
  try {
    const raw = localStorage.getItem(`${KNOWN_TEAMS_STORAGE_PREFIX}${tournamentId}`);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'string' && id) : [];
  } catch {
    return [];
  }
}

function writeStoredTeamIds(tournamentId, ids) {
  try {
    const unique = Array.from(new Set(ids.filter((id) => typeof id === 'string' && id)));
    localStorage.setItem(`${KNOWN_TEAMS_STORAGE_PREFIX}${tournamentId}`, JSON.stringify(unique));
  } catch {
    // Ignore storage errors
  }
}

function readStoredGroups(tournamentId) {
  try {
    const raw = localStorage.getItem(`${KNOWN_GROUPS_STORAGE_PREFIX}${tournamentId}`);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed.filter((g) => g && typeof g.id === 'string' && g.tournamentId === tournamentId)
      : [];
  } catch {
    return [];
  }
}

function readStoredMatches(tournamentId) {
  try {
    const raw = localStorage.getItem(`${KNOWN_MATCHES_STORAGE_PREFIX}${tournamentId}`);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed.filter((m) => m && typeof m.id === 'string' && m.tournamentId === tournamentId)
      : [];
  } catch {
    return [];
  }
}

export function PlayerTournamentView({ tournamentId, user }) {
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState('overview');
  const [allTournaments, setAllTournaments] = useState([]);
  const [tournament, setTournament] = useState(null);
  const [loadingTournament, setLoadingTournament] = useState(true);
  const [tournamentError, setTournamentError] = useState('');

  const [teams, setTeams] = useState([]);
  const [loadingTeams, setLoadingTeams] = useState(false);
  const [teamsError, setTeamsError] = useState('');
  const [groups, setGroups] = useState([]);
  const [loadingGroups, setLoadingGroups] = useState(false);
  const [groupsError, setGroupsError] = useState('');
  const [players, setPlayers] = useState([]);
  const [loadingPlayers, setLoadingPlayers] = useState(false);
  const [playersError, setPlayersError] = useState('');
  const [matches, setMatches] = useState([]);
  const [loadingMatches, setLoadingMatches] = useState(false);
  const [matchesError, setMatchesError] = useState('');

  // Pending invites for this tournament (from GET /api/tournaments/invites/me — NEVER treated as confirmed membership)
  const [pendingInvites, setPendingInvites] = useState([]);
  const [respondingInviteId, setRespondingInviteId] = useState(null);
  const [inviteResponseError, setInviteResponseError] = useState('');
  const [inviteResponseSuccess, setInviteResponseSuccess] = useState('');

  // Captain-only own-team actions inside My Team
  const [refreshingRoster, setRefreshingRoster] = useState(false);
  const [inviteIntraLogin, setInviteIntraLogin] = useState('');
  const [sendingInvite, setSendingInvite] = useState(false);
  const [inviteError, setInviteError] = useState('');
  const [inviteSuccess, setInviteSuccess] = useState('');
  const [removingUserId, setRemovingUserId] = useState(null);
  const [rosterActionError, setRosterActionError] = useState('');
  const [rosterActionSuccess, setRosterActionSuccess] = useState('');

  // Interactive modals / focus
  const [focusedTeamId, setFocusedTeamId] = useState('');
  const [activePlayerEntry, setActivePlayerEntry] = useState(null);

  const loadCompetitionData = useCallback(async () => {
    setTournamentError('');
    setLoadingTournament(true);

    try {
      const [tournamentsData, invitesData] = await Promise.all([
        getTournaments(),
        getMyInvites().catch(() => ({ invites: [] })),
      ]);

      const list = tournamentsData?.tournaments || [];
      setAllTournaments(list);
      const found = list.find((item) => item.id === tournamentId) || null;
      setTournament(found);

      if (!found) {
        setTeams([]);
        setGroups([]);
        setPlayers([]);
        setMatches([]);
        setPendingInvites([]);
        return;
      }

      const tournamentInvites = (invitesData?.invites || []).filter(
        (inv) => inv.tournamentId === tournamentId && inv.status === 'PENDING'
      );
      setPendingInvites(tournamentInvites);

      const isLeagueFormat = found.format === 'LIGA';

      setLoadingTeams(true);
      setTeamsError('');
      setLoadingPlayers(true);
      setPlayersError('');
      setLoadingMatches(true);
      setMatchesError('');
      if (!isLeagueFormat) {
        setLoadingGroups(true);
        setGroupsError('');
      } else {
        setGroups([]);
        setGroupsError('');
      }

      try {
        const [teamsResult, groupsResult, playersResult, matchesResult] = await Promise.allSettled([
          getTournamentTeams(tournamentId),
          isLeagueFormat ? Promise.resolve({ groups: [] }) : getTournamentGroups(tournamentId),
          getTournamentPlayers(tournamentId),
          getTournamentMatches(tournamentId),
        ]);

        if (teamsResult.status === 'fulfilled') {
          const validTeams = teamsResult.value?.teams || [];
          setTeams(validTeams);
          writeStoredTeamIds(
            tournamentId,
            validTeams.map((t) => t.id)
          );
        } else {
          setTeams([]);
          setTeamsError(teamsResult.reason?.message || 'Unable to load tournament teams.');
        }

        if (!isLeagueFormat) {
          if (groupsResult.status === 'fulfilled') {
            setGroups(groupsResult.value?.groups || []);
          } else {
            setGroups([]);
            setGroupsError(groupsResult.reason?.message || 'Unable to load tournament groups.');
          }
        }

        if (playersResult.status === 'fulfilled') {
          setPlayers(playersResult.value?.players || []);
        } else {
          setPlayers([]);
          setPlayersError(playersResult.reason?.message || 'Unable to load tournament players.');
        }

        if (matchesResult.status === 'fulfilled') {
          setMatches(matchesResult.value?.matches || []);
        } else {
          setMatches([]);
          setMatchesError(matchesResult.reason?.message || 'Unable to load tournament matches.');
        }
      } finally {
        setLoadingTeams(false);
        setLoadingGroups(false);
        setLoadingPlayers(false);
        setLoadingMatches(false);
      }
    } catch (err) {
      setTournamentError(err.message || 'Unable to load tournament.');
    } finally {
      setLoadingTournament(false);
    }
  }, [tournamentId]);

  useEffect(() => {
    setActiveTab('overview');
    setTeams([]);
    setTeamsError('');
    setGroups([]);
    setGroupsError('');
    setPlayers([]);
    setPlayersError('');
    setMatches([]);
    setMatchesError('');
    setPendingInvites([]);
    setFocusedTeamId('');
    setActivePlayerEntry(null);
    setInviteResponseError('');
    setInviteResponseSuccess('');
    setInviteError('');
    setInviteSuccess('');
    setRosterActionError('');
    setRosterActionSuccess('');
    loadCompetitionData();
  }, [loadCompetitionData]);

  function upsertTeam(teamObj) {
    if (!teamObj?.id) return;
    setTeams((prev) => {
      const existing = prev.find((t) => t.id === teamObj.id);
      const merged = {
        ...(existing || {}),
        ...teamObj,
        groupId: teamObj.groupId !== undefined ? teamObj.groupId : existing?.groupId ?? null,
        rosterCount: teamObj.rosterCount ?? teamObj.members?.length ?? existing?.rosterCount ?? 0,
      };
      const next = existing
        ? prev.map((t) => (t.id === teamObj.id ? merged : t))
        : [...prev, merged];
      writeStoredTeamIds(
        tournamentId,
        next.map((t) => t.id)
      );
      return next;
    });
  }

  async function handleRefreshSingleTeam(teamId) {
    if (!teamId) return;
    setRefreshingRoster(true);
    setRosterActionError('');
    try {
      const data = await getTeamRoster(tournamentId, teamId);
      if (data?.team) {
        upsertTeam(data.team);
      }
    } catch (err) {
      setRosterActionError(err.message);
    } finally {
      setRefreshingRoster(false);
    }
  }

  async function handleRespondInvite(invite, action) {
    if (!invite?.id || respondingInviteId) return;
    setInviteResponseError('');
    setInviteResponseSuccess('');
    setRespondingInviteId(invite.id);

    try {
      const data = await respondToInvite(invite.id, action);
      setInviteResponseSuccess(
        data?.message || (action === 'ACCEPT' ? 'You joined the club!' : 'Invitation declined.')
      );

      if (action === 'ACCEPT') {
        const joinedTeamId = invite.team?.id || invite.teamId;
        if (joinedTeamId) {
          writeStoredTeamIds(tournamentId, [...readStoredTeamIds(tournamentId), joinedTeamId]);
        }
      }

      await loadCompetitionData();

      if (action === 'ACCEPT') {
        setActiveTab('my-team');
      }
    } catch (err) {
      setInviteResponseError(err.message || 'Unable to respond to invitation.');
    } finally {
      setRespondingInviteId(null);
    }
  }

  async function handleSendInvite(event, captainTeamId) {
    event.preventDefault();
    if (sendingInvite || !captainTeamId) return;

    setInviteError('');
    setInviteSuccess('');

    const normalizedLogin = inviteIntraLogin.trim().replace(/^@+/, '').toLowerCase();
    if (!normalizedLogin) {
      setInviteError('Enter the student 42 Intra login.');
      return;
    }

    setSendingInvite(true);
    try {
      if (!window.confirm(`Add @${normalizedLogin} to your team roster?`)) {
        setSendingInvite(false);
        return;
      }
      const data = await addTeamMember(tournamentId, captainTeamId, {
        intraLogin: normalizedLogin,
      });
      setInviteIntraLogin('');
      setInviteSuccess(data?.message || 'Player added to team roster.');
      await handleRefreshSingleTeam(captainTeamId);
    } catch (err) {
      setInviteError(err.message);
    } finally {
      setSendingInvite(false);
    }
  }

  async function handleRemoveMember(teamId, memberUserId) {
    if (!teamId || !memberUserId || removingUserId) return;
    setRosterActionError('');
    setRosterActionSuccess('');
    setRemovingUserId(memberUserId);

    try {
      const data = await removeTeamMember(tournamentId, teamId, memberUserId);
      if (data?.team) {
        upsertTeam({
          ...data.team,
          rosterCount: data.rosterCount ?? data.team.members?.length ?? 0,
        });
      } else {
        await handleRefreshSingleTeam(teamId);
      }
      setRosterActionSuccess(data?.message || 'Player removed from team roster.');
    } catch (err) {
      setRosterActionError(err.message);
    } finally {
      setRemovingUserId(null);
    }
  }

  const resolveGroupName = useCallback(
    (groupId) => {
      if (!groupId) return null;
      return groups.find((g) => g.id === groupId)?.name || null;
    },
    [groups]
  );

  // Confirmed team membership ONLY (strictly verified against live team roster members!)
  const myTeam = useMemo(() => findPlayerTeamForUser(teams, user), [teams, user]);
  const isCaptainOfMyTeam = useMemo(() => isTeamCaptainForUser(myTeam, user), [myTeam, user]);

  const theme = useMemo(() => getTournamentTheme(tournament), [tournament]);

  // PLAYER sections: Single League shows "League" tab (single league + leaderboard); Group-based shows "Groups"
  const tabs = useMemo(() => {
    if (!tournament) return [];
    const list = [
      { id: 'overview', label: 'Overview' },
      {
        id: 'groups',
        label: tournament.format === 'LIGA' ? 'League' : 'Groups',
        badge: tournament.format === 'GROUPS' && groups.length > 0 ? groups.length : null,
      },
      {
        id: 'teams',
        label: 'Teams',
        badge: tournament._count?.teams ?? teams.length,
      },
      {
        id: 'matches',
        label: 'Matches',
        badge: tournament._count?.matches ?? matches.length,
      },
    ];

    if (myTeam) {
      list.push({
        id: 'my-team',
        label: 'My Team',
        highlight: true,
      });
    }

    list.push({ id: 'statistics', label: 'Statistics' });
    return list;
  }, [tournament, myTeam, groups.length, teams.length, matches.length]);

  useEffect(() => {
    if (tabs.length > 0 && !tabs.some((tab) => tab.id === activeTab)) {
      setActiveTab('overview');
    }
  }, [tabs, activeTab]);

  if (loadingTournament) {
    return (
      <div className="flex min-h-[260px] items-center justify-center rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
        <div className="flex items-center gap-3 text-sm font-semibold text-[#213448]">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#94B4C1] border-t-[#213448]" />
          Loading competition hub...
        </div>
      </div>
    );
  }

  if (tournamentError || !tournament) {
    return (
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {tournamentError || 'Tournament not found or not available for your campus.'}
        </div>
        <Link
          to="/dashboard/tournaments"
          className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#213448] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#547792]"
        >
          &larr; Back to Tournaments
        </Link>
      </div>
    );
  }

  const statusInfo = getStatusBadgeStyle(tournament.status);
  const seasonLabel = deriveSeasonLabel(tournament.startDate);
  const dbTeamCount = tournament._count?.teams ?? 0;
  const dbMatchCount = tournament._count?.matches ?? 0;
  const fillPct = tournament.teamCount
    ? Math.min(100, Math.round((dbTeamCount / tournament.teamCount) * 100))
    : 0;

  return (
    <div className="space-y-6">
      {/* Broadcast Competition Header (FIFA World Cup / UEFA Champions League Inspired) */}
      <section className="overflow-hidden rounded-2xl border border-[#213448]/15 bg-[#152436] shadow-md">
        <div className={`relative overflow-hidden ${theme.heroBg} px-4 pb-6 pt-5 text-white sm:px-7 sm:pb-7 sm:pt-6`}>
          {/* Original decorative pitch & floodlight geometry */}
          <svg
            aria-hidden="true"
            viewBox="0 0 900 320"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 h-full w-full opacity-25"
          >
            <defs>
              <linearGradient id="player-stadium-light" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#EAE0CF" stopOpacity="0.32" />
                <stop offset="100%" stopColor="#94B4C1" stopOpacity="0" />
              </linearGradient>
            </defs>
            <polygon points="540,0 900,0 900,320 400,320" fill="url(#player-stadium-light)" />
            <circle cx="755" cy="160" r="120" fill="none" stroke="#94B4C1" strokeWidth="1.2" strokeOpacity="0.4" />
            <circle cx="755" cy="160" r="54" fill="none" stroke="#EAE0CF" strokeWidth="1" strokeOpacity="0.3" />
            <line x1="0" y1="278" x2="900" y2="278" stroke="#94B4C1" strokeWidth="1" strokeOpacity="0.28" />
          </svg>

          {/* Championship Top Ribbon */}
          <div className={`absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r ${theme.heroAccentBar}`} />

          <div className="relative space-y-5">
            {/* Top Utility Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Link
                to="/dashboard/tournaments"
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-[#EAE0CF] transition hover:bg-white/15"
              >
                <span aria-hidden="true">&larr;</span>
                <span>All Competitions</span>
              </Link>

              <div className="flex flex-wrap items-center gap-2">
                {myTeam && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('my-team')}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full bg-[#EAE0CF] px-3 py-1 text-[11px] font-extrabold text-[#213448] transition hover:bg-white"
                  >
                    {isCaptainOfMyTeam ? 'Captain' : 'My Club'} · {myTeam.name}
                  </button>
                )}

                {allTournaments.length > 1 && (
                  <TournamentSelect
                    compact
                    tournaments={allTournaments}
                    value={tournament.id}
                    onChange={(nextId) => {
                      if (nextId && nextId !== tournament.id) {
                        navigate(`/dashboard/tournaments/${nextId}`);
                      }
                    }}
                  />
                )}

                <button
                  type="button"
                  onClick={loadCompetitionData}
                  disabled={loadingTeams}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/20 disabled:opacity-60"
                >
                  <svg
                    className={`h-3.5 w-3.5 ${loadingTeams ? 'animate-spin' : ''}`}
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                    />
                  </svg>
                  <span>{loadingTeams ? 'Syncing...' : 'Refresh'}</span>
                </button>
              </div>
            </div>

            {/* Hero Competition Identity */}
            <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex min-w-0 items-start gap-4 sm:items-center">
                <div className="shrink-0 rounded-2xl border border-white/20 bg-[#213448]/70 p-2 shadow-xl">
                  <CompetitionCrest themeId={theme.id} className="h-14 w-14 sm:h-20 sm:w-20" />
                </div>

                <div className="min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider ${theme.badgeClasses}`}
                    >
                      {theme.competitionLabel}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${statusInfo.classes}`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${statusInfo.dot}`} />
                      {statusInfo.label}
                    </span>
                    {seasonLabel && (
                      <span className="inline-flex items-center rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#EAE0CF]">
                        {seasonLabel}
                      </span>
                    )}
                  </div>

                  <h2 className="break-words text-2xl font-extrabold tracking-tight text-white sm:text-4xl">
                    {tournament.name}
                  </h2>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#94B4C1] sm:text-sm">
                    <span className="font-bold text-[#EAE0CF]">{tournament.campus} Campus</span>
                    <span aria-hidden="true">&bull;</span>
                    <span>{theme.subtitle}</span>
                    <span aria-hidden="true">&bull;</span>
                    <span>Kickoff {formatCompetitionDate(tournament.startDate)}</span>
                  </div>
                </div>
              </div>

              {/* Broadcast KPI Strip (Real API Counts Only) */}
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4 lg:shrink-0">
                <div className="rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 backdrop-blur-xs">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#94B4C1]">
                    Clubs
                  </p>
                  <p className="mt-0.5 text-lg font-extrabold text-white">
                    {dbTeamCount}
                    <span className="text-xs font-medium text-[#94B4C1]">
                      {' '}
                      / {tournament.teamCount}
                    </span>
                  </p>
                  <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-white/15">
                    <div
                      className={`h-full rounded-full ${theme.progressFill}`}
                      style={{ width: `${fillPct}%` }}
                    />
                  </div>
                </div>

                <div className="rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 backdrop-blur-xs">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#94B4C1]">
                    Matches
                  </p>
                  <p className="mt-0.5 text-lg font-extrabold text-white">{dbMatchCount}</p>
                  <p className="mt-0.5 text-[10px] text-[#94B4C1]">Scheduled</p>
                </div>

                <div className="rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 backdrop-blur-xs">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#94B4C1]">
                    Squad Size
                  </p>
                  <p className="mt-0.5 text-lg font-extrabold text-white">
                    {tournament.minPlayersPerTeam}–{tournament.maxPlayersPerTeam}
                  </p>
                  <p className="mt-0.5 text-[10px] text-[#94B4C1]">Players / club</p>
                </div>

                <div className="rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 backdrop-blur-xs">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#94B4C1]">
                    Format
                  </p>
                  <p className="mt-0.5 text-lg font-extrabold text-[#EAE0CF]">
                    {tournament.format === 'LIGA' ? 'LEAGUE' : tournament.format}
                  </p>
                  <p className="mt-0.5 text-[10px] text-[#94B4C1]">
                    {tournament.format === 'GROUPS'
                      ? `${tournament.groupCount || '—'} Groups`
                      : `Single League · ${tournament.leagueLegs} Leg${tournament.leagueLegs > 1 ? 's' : ''}`}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Dark Navy Broadcast Navigation Bar (Strictly the 6 PLAYER Tabs) */}
        <nav
          aria-label="Player tournament sections"
          className="border-t border-white/10 bg-[#1a2c40] px-3 py-2.5 sm:px-6"
        >
          <div
            role="tablist"
            className="flex items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex min-h-[40px] shrink-0 items-center gap-2 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-bold tracking-tight transition sm:px-4 sm:text-sm ${
                    active
                      ? 'bg-[#EAE0CF] text-[#213448] shadow-sm'
                      : tab.highlight
                        ? 'border border-[#EAE0CF]/40 bg-white/5 text-[#EAE0CF] hover:bg-white/15'
                        : 'text-[#94B4C1] hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <span>{tab.label}</span>
                  {tab.badge !== undefined && tab.badge !== null && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${
                        active
                          ? 'bg-[#213448] text-[#EAE0CF]'
                          : 'bg-white/10 text-[#EAE0CF]'
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </nav>
      </section>

      {/* Active Section Content */}
      {activeTab === 'overview' && (
        <PlayerOverviewSection
          tournament={tournament}
          theme={theme}
          myTeam={myTeam}
          isCaptainOfMyTeam={isCaptainOfMyTeam}
          teams={teams}
          groups={groups}
          matches={matches}
          loadingTeams={loadingTeams}
          teamsError={teamsError}
          loadingGroups={loadingGroups}
          groupsError={groupsError}
          loadingMatches={loadingMatches}
          matchesError={matchesError}
          onRetry={loadCompetitionData}
          pendingInvites={pendingInvites}
          respondingInviteId={respondingInviteId}
          inviteResponseError={inviteResponseError}
          inviteResponseSuccess={inviteResponseSuccess}
          onRespondInvite={handleRespondInvite}
          onSelectTab={setActiveTab}
          onInspectTeam={(teamId) => {
            setFocusedTeamId(teamId);
            setActiveTab('teams');
          }}
          onOpenPlayer={setActivePlayerEntry}
        />
      )}

      {activeTab === 'groups' && (
        <PlayerGroupsSection
          tournament={tournament}
          theme={theme}
          teams={teams}
          groups={groups}
          matches={matches}
          loading={tournament.format === 'LIGA' ? loadingTeams : loadingGroups}
          error={tournament.format === 'LIGA' ? teamsError : groupsError}
          onRetry={loadCompetitionData}
          myTeamId={myTeam?.id || ''}
          onInspectTeam={(teamId) => {
            setFocusedTeamId(teamId);
            setActiveTab('teams');
          }}
          onOpenPlayer={setActivePlayerEntry}
        />
      )}

      {activeTab === 'teams' && (
        <PlayerTeamsSection
          tournament={tournament}
          theme={theme}
          teams={teams}
          loading={loadingTeams}
          error={teamsError}
          onRetry={loadCompetitionData}
          myTeamId={myTeam?.id || ''}
          resolveGroupName={resolveGroupName}
          initialExpandedTeamId={focusedTeamId}
          onOpenMyTeam={() => setActiveTab('my-team')}
          onOpenPlayer={setActivePlayerEntry}
        />
      )}

      {activeTab === 'matches' && (
        <PlayerMatchesSection
          tournament={tournament}
          theme={theme}
          groups={groups}
          matches={matches}
          loading={loadingMatches}
          error={matchesError}
          onRetry={loadCompetitionData}
          myTeamId={myTeam?.id || ''}
        />
      )}

      {activeTab === 'my-team' && myTeam && (
        <PlayerMyTeamSection
          tournament={tournament}
          theme={theme}
          user={user}
          myTeam={myTeam}
          isCaptain={isCaptainOfMyTeam}
          groupName={tournament.format === 'LIGA' ? null : resolveGroupName(myTeam.groupId)}
          refreshingRoster={refreshingRoster}
          onRefreshRoster={handleRefreshSingleTeam}
          inviteIntraLogin={inviteIntraLogin}
          setInviteIntraLogin={setInviteIntraLogin}
          sendingInvite={sendingInvite}
          inviteError={inviteError}
          inviteSuccess={inviteSuccess}
          onSendInvite={handleSendInvite}
          removingUserId={removingUserId}
          rosterActionError={rosterActionError}
          rosterActionSuccess={rosterActionSuccess}
          onRemoveMember={handleRemoveMember}
          onOpenPlayer={setActivePlayerEntry}
        />
      )}

      {activeTab === 'statistics' && (
        <PlayerStatsSection
          tournament={tournament}
          theme={theme}
          teams={teams}
          players={players}
          loadingPlayers={loadingPlayers}
          playersError={playersError}
          onRetryPlayers={loadCompetitionData}
        />
      )}

      <PlayerProfileModal
        entry={activePlayerEntry}
        onClose={() => setActivePlayerEntry(null)}
      />
    </div>
  );
}
