import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  cancelTeamInvite,
  getMarketStatus,
  getMyInvites,
  getTeamInvites,
  getTeamRoster,
  getTournamentGroups,
  getTournamentMatches,
  getTournamentPlayers,
  getTournamentStatistics,
  getTournamentTeams,
  getTournaments,
  removeTeamMember,
  respondToInvite,
  sendTeamInvite,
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
import { buildTournamentPlayerCardMeta } from '../../../utils/playerCardClassification';
import { TournamentSelect } from '../selectors/TournamentSelect';
import { PlayerOverviewSection } from './PlayerOverviewSection';
import { PlayerGroupsSection } from './PlayerGroupsSection';
import { PlayerTeamsSection } from './PlayerTeamsSection';
import { PlayerMatchesSection } from './PlayerMatchesSection';
import { PlayerMyTeamSection } from './PlayerMyTeamSection';
import { PlayerStatsSection } from './PlayerStatsSection';
import { KnockoutBracketTab } from '../KnockoutBracketTab';
import { resolveTournamentKnockoutState } from '../../../utils/knockoutBracket';
import {
  MATCH_UPDATED_EVENT,
  MATCH_UPDATED_STORAGE_KEY,
} from '../../../pages/dashboard/MatchCenter';
import { useToast } from '../../../context/ToastContext';
import {
  dispatchInvitesUpdated,
  INVITES_UPDATED_EVENT,
} from '../../NotificationBell';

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
  const { toast } = useToast();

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
  const [playerStatsById, setPlayerStatsById] = useState({});
  const [playerCardThemesById, setPlayerCardThemesById] = useState({});

  // Pending invites for this tournament (from GET /api/tournaments/invites/me — NEVER treated as confirmed membership)
  const [pendingInvites, setPendingInvites] = useState([]);
  const [respondingInviteId, setRespondingInviteId] = useState(null);
  const [inviteResponseError, setInviteResponseError] = useState('');
  const [inviteResponseSuccess, setInviteResponseSuccess] = useState('');

  // Captain-only own-team actions inside My Team
  const [refreshingRoster, setRefreshingRoster] = useState(false);
  const [sendingInvite, setSendingInvite] = useState(false);
  const [inviteError, setInviteError] = useState('');
  const [inviteSuccess, setInviteSuccess] = useState('');
  const [teamInvites, setTeamInvites] = useState([]);
  const [loadingTeamInvites, setLoadingTeamInvites] = useState(false);
  const [teamInvitesError, setTeamInvitesError] = useState('');
  const [cancellingInviteId, setCancellingInviteId] = useState(null);
  const [removingUserId, setRemovingUserId] = useState(null);
  const [rosterActionError, setRosterActionError] = useState('');
  const [rosterActionSuccess, setRosterActionSuccess] = useState('');

  // Interactive modals / focus
  const [focusedTeamId, setFocusedTeamId] = useState('');
  const [activePlayerEntry, setActivePlayerEntry] = useState(null);

  // Authoritative tournament-specific MarketSession state (GET /api/market?tournamentId=...)
  const [marketSession, setMarketSession] = useState(null);
  const [loadingMarketStatus, setLoadingMarketStatus] = useState(false);
  const [marketServerOffsetMs, setMarketServerOffsetMs] = useState(0);
  const [marketNowTick, setMarketNowTick] = useState(() => Date.now());
  const marketExpiredSyncRef = useRef(false);

  const loadCompetitionData = useCallback(async ({ silent = false } = {}) => {
    setTournamentError('');
    if (!silent) {
      setLoadingTournament(true);
    }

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

      if (!silent) {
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
      }

      try {
        const [teamsResult, groupsResult, playersResult, matchesResult, statsResult] =
          await Promise.allSettled([
            getTournamentTeams(tournamentId),
            isLeagueFormat ? Promise.resolve({ groups: [] }) : getTournamentGroups(tournamentId),
            getTournamentPlayers(tournamentId),
            getTournamentMatches(tournamentId),
            getTournamentStatistics(tournamentId),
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

        if (statsResult.status === 'fulfilled' && Array.isArray(statsResult.value?.playerStats)) {
          const { statsById, themesById } = buildTournamentPlayerCardMeta(
            statsResult.value.playerStats
          );
          setPlayerStatsById(statsById);
          setPlayerCardThemesById(themesById);
        } else {
          setPlayerStatsById({});
          setPlayerCardThemesById({});
        }
      } finally {
        if (!silent) {
          setLoadingTeams(false);
          setLoadingGroups(false);
          setLoadingPlayers(false);
          setLoadingMatches(false);
        }
      }
    } catch (err) {
      if (!silent) {
        setTournamentError(err.message || 'Unable to load tournament.');
      }
    } finally {
      if (!silent) {
        setLoadingTournament(false);
      }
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
    setPlayerStatsById({});
    setPlayerCardThemesById({});
    setPendingInvites([]);
    setFocusedTeamId('');
    setActivePlayerEntry(null);
    setInviteResponseError('');
    setInviteResponseSuccess('');
    setInviteError('');
    setInviteSuccess('');
    setTeamInvites([]);
    setTeamInvitesError('');
    setRosterActionError('');
    setRosterActionSuccess('');
    setMarketSession(null);
    setLoadingMarketStatus(false);
    setMarketServerOffsetMs(0);
    setMarketNowTick(Date.now());
    marketExpiredSyncRef.current = false;
    loadCompetitionData();
  }, [loadCompetitionData]);

  useEffect(() => {
    const handleSync = () => loadCompetitionData({ silent: true });
    const handleMatchUpdatedEvent = (event) => {
      if (event?.detail?.tournamentId && event.detail.tournamentId !== tournamentId) return;
      loadCompetitionData({ silent: true });
    };
    const handleStorageSync = (event) => {
      if (event.key !== MATCH_UPDATED_STORAGE_KEY || !event.newValue) return;
      try {
        const parsed = JSON.parse(event.newValue);
        if (parsed?.tournamentId && parsed.tournamentId !== tournamentId) return;
      } catch {
        // Fallback to sync
      }
      loadCompetitionData({ silent: true });
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        loadCompetitionData({ silent: true });
      }
    };

    window.addEventListener(INVITES_UPDATED_EVENT, handleSync);
    window.addEventListener(MATCH_UPDATED_EVENT, handleMatchUpdatedEvent);
    window.addEventListener('storage', handleStorageSync);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.removeEventListener(INVITES_UPDATED_EVENT, handleSync);
      window.removeEventListener(MATCH_UPDATED_EVENT, handleMatchUpdatedEvent);
      window.removeEventListener('storage', handleStorageSync);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [tournamentId, loadCompetitionData]);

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
      const msg =
        data?.message || (action === 'ACCEPT' ? 'You joined the club!' : 'Invitation declined.');
      setInviteResponseSuccess(msg);
      toast.success(msg);
      dispatchInvitesUpdated({ inviteId: invite.id, tournamentId, action });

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
      const errMsg = err.message || 'Unable to respond to invitation.';
      setInviteResponseError(errMsg);
      toast.error(errMsg);
    } finally {
      setRespondingInviteId(null);
    }
  }

  const loadCaptainTeamInvites = useCallback(
    async (teamId) => {
      if (!tournamentId || !teamId) return;
      setLoadingTeamInvites(true);
      setTeamInvitesError('');
      try {
        const data = await getTeamInvites(tournamentId, teamId);
        setTeamInvites(Array.isArray(data?.invites) ? data.invites : []);
      } catch (err) {
        setTeamInvitesError(err.message || 'Unable to load team invitations.');
      } finally {
        setLoadingTeamInvites(false);
      }
    },
    [tournamentId]
  );

  async function handleSendInvite(selectedPlayer, captainTeamId) {
    if (sendingInvite || !captainTeamId || !selectedPlayer?.id) return false;

    setInviteError('');
    setInviteSuccess('');
    setSendingInvite(true);

    try {
      const data = await sendTeamInvite(tournamentId, captainTeamId, {
        userId: selectedPlayer.id,
      });

      const invitedUser = data?.invite?.user || selectedPlayer;
      const fullName =
        `${invitedUser?.firstName || ''} ${invitedUser?.lastName || ''}`.trim() ||
        invitedUser?.intraLogin ||
        'Player';
      const loginTag = invitedUser?.intraLogin ? ` (@${invitedUser.intraLogin})` : '';

      const sentMsg = `Invitation sent to ${fullName}${loginTag}. They will join the roster once they accept.`;
      setInviteSuccess(sentMsg);
      toast.success(sentMsg);
      await loadCaptainTeamInvites(captainTeamId);
      return true;
    } catch (err) {
      const errMsg = err.message || 'Unable to send invitation.';
      setInviteError(errMsg);
      toast.error(errMsg);
      loadTournamentMarketStatus({ silent: true });
      return false;
    } finally {
      setSendingInvite(false);
    }
  }

  async function handleCancelTeamInvite(inviteId, captainTeamId) {
    if (!inviteId || !captainTeamId || cancellingInviteId) return;
    setInviteError('');
    setInviteSuccess('');
    setCancellingInviteId(inviteId);
    try {
      const data = await cancelTeamInvite(inviteId);
      const cancelMsg = data?.message || 'Pending invitation cancelled.';
      setInviteSuccess(cancelMsg);
      toast.info(cancelMsg);
      await loadCaptainTeamInvites(captainTeamId);
    } catch (err) {
      const errMsg = err.message || 'Unable to cancel invitation.';
      setInviteError(errMsg);
      toast.error(errMsg);
    } finally {
      setCancellingInviteId(null);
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
      const removedMsg = data?.message || 'Player removed from team roster.';
      setRosterActionSuccess(removedMsg);
      toast.success(removedMsg);
    } catch (err) {
      setRosterActionError(err.message);
      toast.error(err.message || 'Failed to remove player.');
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

  const loadTournamentMarketStatus = useCallback(
    async ({ silent = false } = {}) => {
      if (!tournamentId || !myTeam) {
        setMarketSession(null);
        setLoadingMarketStatus(false);
        return;
      }
      if (!silent) setLoadingMarketStatus(true);
      try {
        const data = await getMarketStatus(tournamentId);
        const serverMs = data?.serverNow ? Date.parse(data.serverNow) : Date.now();
        const localMs = Date.now();
        if (!Number.isNaN(serverMs)) {
          setMarketServerOffsetMs(serverMs - localMs);
        }
        setMarketNowTick(localMs);
        setMarketSession(data?.status === 'OPEN' && data?.market ? data.market : null);
        marketExpiredSyncRef.current = false;
      } catch {
        setMarketSession(null);
      } finally {
        if (!silent) setLoadingMarketStatus(false);
      }
    },
    [tournamentId, myTeam]
  );

  // Load market status for the active tournament whenever participant team membership or tab changes
  useEffect(() => {
    if (tournamentId && myTeam) {
      loadTournamentMarketStatus();
    } else {
      setMarketSession(null);
      setLoadingMarketStatus(false);
    }
  }, [tournamentId, myTeam, loadTournamentMarketStatus]);

  useEffect(() => {
    if (activeTab === 'my-team' && tournamentId && myTeam) {
      loadTournamentMarketStatus({ silent: true });
    }
  }, [activeTab, tournamentId, myTeam, loadTournamentMarketStatus]);

  // Refresh market status on window focus / visibility change so captain controls stay synced
  useEffect(() => {
    if (!tournamentId || !myTeam) return undefined;
    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        loadTournamentMarketStatus({ silent: true });
      }
    };
    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    return () => {
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [tournamentId, myTeam, loadTournamentMarketStatus]);

  // Tick every second while a market closing timestamp is active so expiration locks UI automatically
  useEffect(() => {
    const activeClosesAt = marketSession?.closesAt || tournament?.marketClosesAt;
    if (!activeClosesAt) return undefined;
    const id = window.setInterval(() => setMarketNowTick(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [marketSession?.closesAt, tournament?.marketClosesAt]);

  const isTerminalStatus =
    tournament?.status === 'COMPLETED' || tournament?.status === 'CANCELLED';

  const marketRemainingMs = useMemo(() => {
    if (!marketSession?.closesAt) return 0;
    const closesMs = Date.parse(marketSession.closesAt);
    if (Number.isNaN(closesMs)) return 0;
    return Math.max(0, closesMs - (marketNowTick + marketServerOffsetMs));
  }, [marketSession?.closesAt, marketNowTick, marketServerOffsetMs]);

  const hasOpenMarketSession = Boolean(
    marketSession && marketSession.status === 'OPEN' && marketRemainingMs > 0
  );

  const hasLegacyOngoingMarket = Boolean(
    tournament?.status === 'ONGOING' &&
    tournament?.activeMarketType &&
    (!tournament?.marketClosesAt ||
      Date.parse(tournament.marketClosesAt) > marketNowTick + marketServerOffsetMs)
  );

  const isMarketOpen = !isTerminalStatus && (hasOpenMarketSession || hasLegacyOngoingMarket);

  // Immediately clear expired session and re-sync with backend when server-adjusted countdown reaches 0
  useEffect(() => {
    if (
      marketSession &&
      marketSession.status === 'OPEN' &&
      marketRemainingMs === 0 &&
      !marketExpiredSyncRef.current
    ) {
      marketExpiredSyncRef.current = true;
      setMarketSession(null);
      loadTournamentMarketStatus({ silent: true });
    }
  }, [marketSession, marketRemainingMs, loadTournamentMarketStatus]);

  // Fetch sent/pending team invitations ONLY when verified captain of own team
  useEffect(() => {
    if (isCaptainOfMyTeam && myTeam?.id) {
      loadCaptainTeamInvites(myTeam.id);
    } else {
      setTeamInvites([]);
      setTeamInvitesError('');
    }
  }, [isCaptainOfMyTeam, myTeam?.id, loadCaptainTeamInvites]);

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
      ...(tournament.format === 'GROUPS'
        ? [
            {
              id: 'knockout',
              label: 'Knockout',
              badge: resolveTournamentKnockoutState(tournament, groups, teams, matches).tabBadge,
            },
          ]
        : []),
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
  }, [tournament, myTeam, groups, teams, matches]);

  useEffect(() => {
    if (tabs.length > 0 && !tabs.some((tab) => tab.id === activeTab)) {
      setActiveTab('overview');
    }
  }, [tabs, activeTab]);

  if (loadingTournament) {
    return (
      <div className="flex min-h-[320px] w-full flex-1 items-center justify-center p-4 sm:p-6 lg:p-10">
        <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-6 py-5 text-sm font-semibold text-[#213448] shadow-2xs">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#94B4C1] border-t-[#213448]" />
          Loading competition hub...
        </div>
      </div>
    );
  }

  if (tournamentError || !tournament) {
    return (
      <div className="w-full p-4 sm:p-6 lg:p-10">
        <div className="mx-auto max-w-2xl space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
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
            &larr; Back to Dashboard
          </Link>
        </div>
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
    <div className="flex w-full min-w-0 flex-1 flex-col">
      {/* Full-Width Broadcast Competition Header */}
      <section className="w-full bg-[#152436]">
        <div className={`relative w-full ${theme.heroBg} px-4 pb-6 pt-5 text-white sm:px-6 sm:pb-7 sm:pt-6 lg:px-10 xl:px-12`}>
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
            <svg
              viewBox="0 0 900 320"
              preserveAspectRatio="none"
              className="h-full w-full opacity-25"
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
            <div className={`absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r ${theme.heroAccentBar}`} />
          </div>

          <div className="relative space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-[#EAE0CF]/85">
                <span className="h-1.5 w-1.5 rounded-full bg-[#EAE0CF]" />
                {tournament.campus} · Competition Hub
              </span>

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
            <div className="flex flex-col gap-5 xl:flex-row xl:items-center xl:justify-between">
              <div className="flex min-w-0 items-start gap-3 sm:items-center sm:gap-4">
                <div className="shrink-0 rounded-2xl border border-white/20 bg-[#213448]/70 p-1.5 shadow-xl sm:p-2">
                  <CompetitionCrest themeId={theme.id} className="h-12 w-12 sm:h-20 sm:w-20" />
                </div>

                <div className="min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider sm:text-[11px] ${theme.badgeClasses}`}
                    >
                      {theme.competitionLabel}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-bold sm:text-[11px] ${statusInfo.classes}`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${statusInfo.dot}`} />
                      {statusInfo.label}
                    </span>
                    {seasonLabel && (
                      <span className="inline-flex items-center rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-[10px] font-semibold text-[#EAE0CF] sm:text-[11px]">
                        {seasonLabel}
                      </span>
                    )}
                  </div>

                  <h2 className="break-words text-xl font-extrabold tracking-tight text-white sm:text-3xl lg:text-4xl">
                    {tournament.name}
                  </h2>

                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#94B4C1] sm:gap-x-3 sm:text-sm">
                    <span className="font-bold text-[#EAE0CF]">{tournament.campus} Campus</span>
                    <span aria-hidden="true">&bull;</span>
                    <span>{theme.subtitle}</span>
                    <span aria-hidden="true">&bull;</span>
                    <span>Kickoff {formatCompetitionDate(tournament.startDate)}</span>
                  </div>
                </div>
              </div>

              {/* Broadcast KPI Strip (Real API Counts Only) */}
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-2.5 xl:shrink-0 xl:grid-cols-2 2xl:grid-cols-4">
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
      </section>

      {/* Sticky Full-Width Dark Navy Broadcast Navigation Bar */}
      <nav
        aria-label="Player tournament sections"
        className="sticky top-14 z-20 w-full border-b border-white/10 bg-[#1a2c40]/95 px-3.5 py-2.5 shadow-sm backdrop-blur-md sm:px-6 lg:px-10 xl:px-12"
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
                  className={`inline-flex min-h-[40px] shrink-0 items-center gap-2 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-bold tracking-tight transition sm:px-4 sm:text-sm ${active
                    ? 'bg-[#EAE0CF] text-[#213448] shadow-sm'
                    : tab.highlight
                      ? 'border border-[#EAE0CF]/40 bg-white/5 text-[#EAE0CF] hover:bg-white/15'
                      : 'text-[#94B4C1] hover:bg-white/10 hover:text-white'
                    }`}
                >
                  <span>{tab.label}</span>
                  {tab.badge !== undefined && tab.badge !== null && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${active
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

      {/* Active Section Content (Full-Width Arena Canvas) */}
      <div
        data-testid="tournament-content-area"
        className="w-full min-w-0 flex-1 space-y-6 px-4 py-5 sm:px-6 sm:py-6 lg:px-10 xl:px-12"
      >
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
          playerStatsById={playerStatsById}
          playerCardThemesById={playerCardThemesById}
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
          playerStatsById={playerStatsById}
          playerCardThemesById={playerCardThemesById}
        />
      )}

      {activeTab === 'knockout' && tournament.format === 'GROUPS' && (
        <KnockoutBracketTab
          tournament={tournament}
          groups={groups}
          teams={teams}
          matches={matches}
          loadingMatches={loadingMatches}
          matchesError={matchesError}
          onRetryMatches={loadCompetitionData}
          loadingGroups={loadingGroups}
          myTeamId={myTeam?.id || ''}
          isOrganizer={false}
          onGoToGroups={() => setActiveTab('groups')}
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
          playerStatsById={playerStatsById}
          playerCardThemesById={playerCardThemesById}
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
          sendingInvite={sendingInvite}
          inviteError={inviteError}
          inviteSuccess={inviteSuccess}
          onClearInviteFeedback={() => {
            setInviteError('');
            setInviteSuccess('');
          }}
          onSendInvite={handleSendInvite}
          teamInvites={teamInvites}
          loadingTeamInvites={loadingTeamInvites}
          teamInvitesError={teamInvitesError}
          onRefreshTeamInvites={loadCaptainTeamInvites}
          cancellingInviteId={cancellingInviteId}
          onCancelTeamInvite={handleCancelTeamInvite}
          removingUserId={removingUserId}
          rosterActionError={rosterActionError}
          rosterActionSuccess={rosterActionSuccess}
          onRemoveMember={handleRemoveMember}
          onOpenPlayer={setActivePlayerEntry}
          playerStatsById={playerStatsById}
          playerCardThemesById={playerCardThemesById}
          isMarketOpen={isMarketOpen}
          marketSession={marketSession}
          marketRemainingMs={marketRemainingMs}
          loadingMarketStatus={loadingMarketStatus}
          onRefreshMarketStatus={() => loadTournamentMarketStatus({ silent: false })}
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
      </div>

      <PlayerProfileModal
        entry={activePlayerEntry}
        playerStatsById={playerStatsById}
        playerCardThemesById={playerCardThemesById}
        onClose={() => setActivePlayerEntry(null)}
      />
    </div>
  );
}
