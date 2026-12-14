import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useOutletContext, useParams } from 'react-router-dom';
import {
  addTeamToGroup,
  addTeamMember,
  assignTeamCaptain,
  createGroup,
  createMatch,
  createTournamentTeam,
  deleteMatch,
  deleteTournamentTeam,
  generateTournamentFixtures,
  getMarketStatus,
  getTeamLogoAvailability,
  getTeamRoster,
  getTournamentEligiblePlayers,
  getTournamentGroups,
  getTournamentMatches,
  getTournamentPlayers,
  getTournamentStatistics,
  getTournamentTeams,
  getTournaments,
  removeTeamFromGroup,
  removeTeamMember,
  scheduleMatch,
  sendTeamInvite,
  updateTournamentMarket,
  updateTournamentStatus,
  updateTournamentTeam,
} from '../../services/auth';
import { useToast } from '../../context/ToastContext';
import { buildAutoGroupNames } from '../../utils/groupNames';
import {
  canManageTournamentForUser,
  findCaptainTeamForUser,
  findPlayerTeamForUser,
  isTournamentOrganizer,
  ROLES,
} from '../../utils/permissions';
import { getTournamentTheme } from '../../utils/tournamentTheme';
import {
  buildTournamentUrl,
  getTournamentSlug,
  isUuid,
  resolveTabFromUrlSection,
  resolveTournamentFromParam,
} from '../../utils/tournamentRoutes';
import { buildTournamentPlayerCardMeta } from '../../utils/playerCardClassification';
import { TournamentHeader } from '../../components/tournament/TournamentHeader';
import { OverviewTab } from '../../components/tournament/OverviewTab';
import { TeamsTab } from '../../components/tournament/TeamsTab';
import { GroupsTab } from '../../components/tournament/GroupsTab';
import { PlayersTab } from '../../components/tournament/PlayersTab';
import { MatchesTab } from '../../components/tournament/MatchesTab';
import { KnockoutBracketTab } from '../../components/tournament/KnockoutBracketTab';
import {
  getKnockoutStageLabel,
  resolveTournamentKnockoutState,
} from '../../utils/knockoutBracket';
import {
  MATCH_UPDATED_EVENT,
  MATCH_UPDATED_STORAGE_KEY,
} from './MatchCenter';
import { ManagementTab } from '../../components/tournament/ManagementTab';
import { PlayerProfileModal } from '../../components/tournament/TournamentVisuals';
import { AssignCaptainModal } from '../../components/tournament/selectors/AssignCaptainModal';
import { ConfirmDeleteMatchModal } from '../../components/tournament/ConfirmDeleteMatchModal';
import { ConfirmDeleteTeamModal } from '../../components/tournament/ConfirmDeleteTeamModal';
import { ConfirmRemoveFromGroupModal } from '../../components/tournament/ConfirmRemoveFromGroupModal';
import { EditTeamModal } from '../../components/tournament/EditTeamModal';
import { TournamentStatisticsPanel } from '../../components/tournament/TournamentStatisticsPanel';
import { StandingsTab } from '../../components/tournament/StandingsTab';
import { PlayerTournamentView } from '../../components/tournament/player/PlayerTournamentView';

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
    // Ignore storage quota errors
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

function writeStoredGroups(tournamentId, groupList) {
  try {
    const scoped = (groupList || []).filter(
      (g) => g && typeof g.id === 'string' && g.tournamentId === tournamentId
    );
    localStorage.setItem(`${KNOWN_GROUPS_STORAGE_PREFIX}${tournamentId}`, JSON.stringify(scoped));
  } catch {
    // Ignore storage quota errors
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

function writeStoredMatches(tournamentId, matchList) {
  try {
    const scoped = (matchList || []).filter(
      (m) => m && typeof m.id === 'string' && m.tournamentId === tournamentId
    );
    localStorage.setItem(`${KNOWN_MATCHES_STORAGE_PREFIX}${tournamentId}`, JSON.stringify(scoped));
  } catch {
    // Ignore storage quota errors
  }
}

function getInitialMatchForm(format) {
  return {
    stage: format === 'GROUPS' ? 'GROUP' : 'LIGA',
    roundNumber: 1,
    homeTeamId: '',
    awayTeamId: '',
    groupId: '',
    scheduledAt: '',
  };
}

export function TournamentDetail() {
  const { slug, '*': extraWildcard, section: sectionParam } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useOutletContext();

  const [allTournaments, setAllTournaments] = useState([]);
  const [resolving, setResolving] = useState(true);
  const [resolveError, setResolveError] = useState('');
  const resolvedSlugFetchRef = useRef('');

  const resolvedTournament = useMemo(
    () => resolveTournamentFromParam(slug, allTournaments),
    [slug, allTournaments]
  );

  useEffect(() => {
    let active = true;

    async function resolveFromDirectory() {
      // Avoid redundant refetch when slug resolves cleanly or was already queried
      if (resolvedTournament || resolvedSlugFetchRef.current === slug) {
        setResolving(false);
        setResolveError('');
        return;
      }

      resolvedSlugFetchRef.current = slug;
      setResolving(true);
      setResolveError('');
      try {
        const data = await getTournaments();
        if (!active) return;
        const list = data?.tournaments || [];
        setAllTournaments(list);
      } catch (err) {
        if (!active) return;
        setResolveError(err.message || 'Unable to load tournaments directory.');
      } finally {
        if (active) setResolving(false);
      }
    }

    resolveFromDirectory();
    return () => {
      active = false;
    };
  }, [slug, resolvedTournament]);

  const canonicalSlug = useMemo(
    () => (resolvedTournament ? getTournamentSlug(resolvedTournament, allTournaments) : ''),
    [resolvedTournament, allTournaments]
  );

  const rawSection = extraWildcard ? `__invalid__/${extraWildcard}` : sectionParam || '';
  const { tabId: requestedTabId, isValidSyntax: isSectionSyntaxValid } = useMemo(
    () => resolveTabFromUrlSection(rawSection),
    [rawSection]
  );

  // Redirect legacy paths (/tournament/:id, /dashboard/tournaments/:id) or raw UUID slugs cleanly
  useEffect(() => {
    if (!resolvedTournament || !canonicalSlug) return;
    const isLegacyPrefix =
      location.pathname.startsWith('/dashboard/tournaments/') ||
      location.pathname.startsWith('/tournament/');
    const shouldCanonicalize =
      isLegacyPrefix || isUuid(slug) || String(slug || '') !== canonicalSlug;

    if (!shouldCanonicalize) return;

    const sectionSegment = extraWildcard
      ? extraWildcard
      : isSectionSyntaxValid && requestedTabId
        ? requestedTabId
        : sectionParam || '';
    const canonicalPath = buildTournamentUrl(canonicalSlug, sectionSegment, allTournaments);
    if (canonicalPath && location.pathname !== canonicalPath) {
      navigate(`${canonicalPath}${location.search || ''}`, { replace: true });
    }
  }, [
    resolvedTournament,
    canonicalSlug,
    slug,
    sectionParam,
    extraWildcard,
    isSectionSyntaxValid,
    requestedTabId,
    allTournaments,
    location.pathname,
    location.search,
    navigate,
  ]);

  if (resolving && !resolvedTournament) {
    return (
      <div className="flex min-h-[320px] w-full flex-1 items-center justify-center p-4 sm:p-6 lg:p-10">
        <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-6 py-5 text-sm font-semibold text-[#213448] shadow-2xs">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#94B4C1] border-t-[#213448]" />
          Loading competition workspace...
        </div>
      </div>
    );
  }

  if (resolveError || !resolvedTournament) {
    return (
      <div data-testid="tournament-not-found" className="w-full p-4 sm:p-6 lg:p-10">
        <div className="mx-auto max-w-xl space-y-4 rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-2xs sm:p-8">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#547792]">
            404 · Competition Not Found
          </p>
          <h2 className="text-xl font-bold tracking-tight text-[#213448]">
            Tournament not found
          </h2>
          <p className="text-sm text-[#547792]">
            {resolveError ||
              `No tournament matches "${slug}" or you do not have access to this competition.`}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            <Link
              to="/tournaments"
              className="inline-flex min-h-[40px] items-center justify-center rounded-xl bg-[#213448] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#547792]"
            >
              Browse Tournaments
            </Link>
            <Link
              to="/dashboard"
              className="inline-flex min-h-[40px] items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-[#213448] transition hover:border-[#94B4C1] hover:bg-slate-50"
            >
              Dashboard Overview
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (user?.role === ROLES.PLAYER) {
    return (
      <PlayerTournamentView
        tournamentId={resolvedTournament.id}
        user={user}
        tournamentSlug={canonicalSlug}
        urlSection={rawSection}
        requestedTabId={requestedTabId}
        isSectionSyntaxValid={isSectionSyntaxValid}
        initialAllTournaments={allTournaments}
      />
    );
  }

  if (user?.role === ROLES.SUPER_USER || user?.role === ROLES.BDS) {
    return (
      <OrganizerTournamentDetail
        tournamentId={resolvedTournament.id}
        user={user}
        tournamentSlug={canonicalSlug}
        urlSection={rawSection}
        requestedTabId={requestedTabId}
        isSectionSyntaxValid={isSectionSyntaxValid}
        initialAllTournaments={allTournaments}
      />
    );
  }

  return <Navigate to="/dashboard" replace />;
}

function OrganizerTournamentDetail({
  tournamentId,
  user,
  tournamentSlug = '',
  urlSection = '',
  requestedTabId = 'overview',
  isSectionSyntaxValid = true,
  initialAllTournaments = [],
}) {
  const navigate = useNavigate();
  const { toast, confirm } = useToast();

  const activeTab = isSectionSyntaxValid && requestedTabId ? requestedTabId : '__invalid__';
  const [allTournaments, setAllTournaments] = useState(initialAllTournaments);
  const [tournament, setTournament] = useState(null);
  const [loadingTournament, setLoadingTournament] = useState(true);
  const [tournamentError, setTournamentError] = useState('');

  const [teams, setTeams] = useState([]);
  const [loadingTeams, setLoadingTeams] = useState(false);
  const [teamsError, setTeamsError] = useState('');
  const [groups, setGroups] = useState([]);
  const [loadingGroups, setLoadingGroups] = useState(false);
  const [groupsError, setGroupsError] = useState('');
  const [generatingMissingGroups, setGeneratingMissingGroups] = useState(false);
  const [players, setPlayers] = useState([]);
  const [loadingPlayers, setLoadingPlayers] = useState(false);
  const [playersError, setPlayersError] = useState('');
  const [matches, setMatches] = useState([]);
  const [loadingMatches, setLoadingMatches] = useState(false);
  const [matchesError, setMatchesError] = useState('');
  const [playerStatsById, setPlayerStatsById] = useState({});
  const [playerCardThemesById, setPlayerCardThemesById] = useState({});
  const [generatingFixtures, setGeneratingFixtures] = useState(false);
  const [generateFixturesError, setGenerateFixturesError] = useState('');
  const [generateFixturesSuccess, setGenerateFixturesSuccess] = useState('');
  const [syncingKnockoutFixtures, setSyncingKnockoutFixtures] = useState(false);
  const autoKnockoutInFlightRef = useRef(false);
  const attemptedKnockoutKeysRef = useRef(new Set());

  // Modals
  const [activePlayerEntry, setActivePlayerEntry] = useState(null);
  const [captainModalTeam, setCaptainModalTeam] = useState(null);
  const [editTeamModalTeam, setEditTeamModalTeam] = useState(null);
  const [savingTeamEdit, setSavingTeamEdit] = useState(false);
  const [deleteTeamTarget, setDeleteTeamTarget] = useState(null);
  const [deletingTeam, setDeletingTeam] = useState(false);
  const [deleteTeamError, setDeleteTeamError] = useState('');
  const [editTeamError, setEditTeamError] = useState('');
  const [takenLogos, setTakenLogos] = useState([]);
  const [deleteMatchTarget, setDeleteMatchTarget] = useState(null);
  const [deletingMatch, setDeletingMatch] = useState(false);
  const [deleteMatchError, setDeleteMatchError] = useState('');
  const [updatingStatus, setUpdatingStatus] = useState(false);

  // Create team state (initial captain selected visually from eligible players!)
  const [teamName, setTeamName] = useState('');
  const [teamLogoUrl, setTeamLogoUrl] = useState('');
  const [initialCaptainId, setInitialCaptainId] = useState('');
  const [creatingTeam, setCreatingTeam] = useState(false);
  const [teamFormError, setTeamFormError] = useState('');
  const [teamFormSuccess, setTeamFormSuccess] = useState('');

  // Eligible unassigned players fetched from GET /api/tournaments/:tournamentId/eligible-players (SUPER_USER & BDS)
  const [eligiblePlayers, setEligiblePlayers] = useState([]);
  const [loadingEligiblePlayers, setLoadingEligiblePlayers] = useState(false);
  const [eligiblePlayersError, setEligiblePlayersError] = useState('');

  // Create group & assign team to group state
  const [groupName, setGroupName] = useState('');
  const [creatingGroup, setCreatingGroup] = useState(false);
  const [groupFormError, setGroupFormError] = useState('');
  const [groupFormSuccess, setGroupFormSuccess] = useState('');

  const [assignGroupId, setAssignGroupId] = useState('');
  const [assignTeamId, setAssignTeamId] = useState('');
  const [assigningGroupTeam, setAssigningGroupTeam] = useState(false);
  const [assignGroupError, setAssignGroupError] = useState('');
  const [assignGroupSuccess, setAssignGroupSuccess] = useState('');
  const [removeGroupTarget, setRemoveGroupTarget] = useState(null);
  const [removingGroupTeam, setRemovingGroupTeam] = useState(false);
  const [removeGroupModalError, setRemoveGroupModalError] = useState('');

  // Players / Captain roster state (human-readable 42 Intra Login — no UUID inputs!)
  const [selectedTeamId, setSelectedTeamId] = useState('');
  const [refreshingRoster, setRefreshingRoster] = useState(false);
  const [inviteIntraLogin, setInviteIntraLogin] = useState('');
  const [sendingInvite, setSendingInvite] = useState(false);
  const [inviteError, setInviteError] = useState('');
  const [inviteSuccess, setInviteSuccess] = useState('');
  const [removingUserId, setRemovingUserId] = useState(null);
  const [rosterActionError, setRosterActionError] = useState('');
  const [rosterActionSuccess, setRosterActionSuccess] = useState('');

  // Assign captain state (dynamic TeamSelect + PlayerSelect — no UUID inputs!)
  const [captainTeamId, setCaptainTeamId] = useState('');
  const [captainCandidateId, setCaptainCandidateId] = useState('');
  const [loadingCaptainTeam, setLoadingCaptainTeam] = useState(false);
  const [assigningCaptain, setAssigningCaptain] = useState(false);
  const [captainError, setCaptainError] = useState('');
  const [captainSuccess, setCaptainSuccess] = useState('');

  // Transfer market state
  const [marketType, setMarketType] = useState('WINTER_MARKET');
  const [marketClosesAt, setMarketClosesAt] = useState('');
  const [updatingMarket, setUpdatingMarket] = useState(false);
  const [marketError, setMarketError] = useState('');
  const [marketSuccess, setMarketSuccess] = useState('');
  const [registrationCloseError, setRegistrationCloseError] = useState(null);

  // Authoritative tournament-specific MarketSession state (GET /api/market?tournamentId=...)
  const [marketSession, setMarketSession] = useState(null);
  const [loadingMarketStatus, setLoadingMarketStatus] = useState(false);
  const [marketServerOffsetMs, setMarketServerOffsetMs] = useState(0);
  const [marketNowTick, setMarketNowTick] = useState(() => Date.now());
  const marketExpiredSyncRef = useRef(false);

  // Schedule match state (POST /api/matches using TeamSelect + GroupSelect)
  const [matchForm, setMatchForm] = useState(() => getInitialMatchForm('LIGA'));
  const [creatingMatch, setCreatingMatch] = useState(false);
  const [matchError, setMatchError] = useState('');
  const [matchSuccess, setMatchSuccess] = useState('');

  const isOrganizer = isTournamentOrganizer(user.role);

  const loadTournamentMarketStatus = useCallback(
    async ({ silent = false } = {}) => {
      if (!tournamentId) {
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
    [tournamentId]
  );

  useEffect(() => {
    const activeClosesAt = marketSession?.closesAt || tournament?.marketClosesAt;
    if (!activeClosesAt) return undefined;
    const id = window.setInterval(() => setMarketNowTick(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [marketSession?.closesAt, tournament?.marketClosesAt]);

  const isTerminalTournamentStatus =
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

  const isMarketOpen =
    !isTerminalTournamentStatus && (hasOpenMarketSession || hasLegacyOngoingMarket);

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

  const loadEligiblePlayers = useCallback(async () => {
    if (!canManageTournamentForUser(user, tournament) || !tournamentId) {
      setEligiblePlayers([]);
      setEligiblePlayersError('');
      return;
    }
    setLoadingEligiblePlayers(true);
    setEligiblePlayersError('');
    try {
      const data = await getTournamentEligiblePlayers(tournamentId);
      setEligiblePlayers(data?.players || []);
    } catch (err) {
      setEligiblePlayers([]);
      setEligiblePlayersError(err.message || 'Unable to load eligible players.');
    } finally {
      setLoadingEligiblePlayers(false);
    }
  }, [user, tournament, tournamentId]);

  const loadTournamentAndTeams = useCallback(async ({ silent = false } = {}) => {
    setTournamentError('');
    if (!silent) {
      setLoadingTournament(true);
    }

    try {
      const data = await getTournaments();
      const list = data?.tournaments || [];
      setAllTournaments(list);
      const found = list.find((item) => item.id === tournamentId) || null;
      setTournament(found);

      if (!found) {
        setTeams([]);
        setGroups([]);
        setPlayers([]);
        setMatches([]);
        return;
      }

      const isLeagueFormat = found.format === 'LIGA';

      setMatchForm((prev) => ({
        ...prev,
        stage: isLeagueFormat ? 'LIGA' : 'GROUP',
        groupId: isLeagueFormat ? '' : prev.groupId,
      }));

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
        const [teamsResult, groupsResult, playersResult, matchesResult, statsResult, logosResult] =
          await Promise.allSettled([
            getTournamentTeams(tournamentId),
            isLeagueFormat ? Promise.resolve({ groups: [] }) : getTournamentGroups(tournamentId),
            getTournamentPlayers(tournamentId),
            getTournamentMatches(tournamentId),
            getTournamentStatistics(tournamentId),
            getTeamLogoAvailability(tournamentId),
          ]);
        if (logosResult.status === 'fulfilled') {
          setTakenLogos(logosResult.value?.takenLogos || []);
        }

        if (teamsResult.status === 'fulfilled') {
          const resolvedTeams = teamsResult.value?.teams || [];
          setTeams(resolvedTeams);
          writeStoredTeamIds(
            tournamentId,
            resolvedTeams.map((t) => t.id)
          );
        } else {
          setTeams([]);
          setTeamsError(teamsResult.reason?.message || 'Failed to load tournament teams.');
        }

        if (!isLeagueFormat) {
          if (groupsResult.status === 'fulfilled') {
            const resolvedGroups = groupsResult.value?.groups || [];
            setGroups(resolvedGroups);
            writeStoredGroups(tournamentId, resolvedGroups);
          } else {
            setGroups([]);
            setGroupsError(groupsResult.reason?.message || 'Failed to load tournament groups.');
          }
        }

        if (playersResult.status === 'fulfilled') {
          setPlayers(playersResult.value?.players || []);
        } else {
          setPlayers([]);
          setPlayersError(playersResult.reason?.message || 'Failed to load tournament players.');
        }

        if (matchesResult.status === 'fulfilled') {
          const resolvedMatches = matchesResult.value?.matches || [];
          setMatches(resolvedMatches);
          writeStoredMatches(tournamentId, resolvedMatches);
        } else {
          setMatches([]);
          setMatchesError(matchesResult.reason?.message || 'Failed to load tournament matches.');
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
        setTournamentError(err.message || 'Unable to load tournament details.');
      }
    } finally {
      if (!silent) {
        setLoadingTournament(false);
      }
    }
  }, [tournamentId]);

  useEffect(() => {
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
    setGenerateFixturesError('');
    setGenerateFixturesSuccess('');
    setSelectedTeamId('');
    setCaptainTeamId('');
    setCaptainCandidateId('');
    setAssignGroupId('');
    setAssignTeamId('');
    setTeamFormError('');
    setTeamFormSuccess('');
    setInitialCaptainId('');
    setEligiblePlayers([]);
    setEligiblePlayersError('');
    setGroupFormError('');
    setGroupFormSuccess('');
    setAssignGroupError('');
    setAssignGroupSuccess('');
    setRemoveGroupTarget(null);
    setRemovingGroupTeam(false);
    setRemoveGroupModalError('');
    setCaptainError('');
    setCaptainSuccess('');
    setInviteError('');
    setInviteSuccess('');
    setRosterActionError('');
    setRosterActionSuccess('');
    setMatchError('');
    setMatchSuccess('');
    setMarketError('');
    setMarketSuccess('');
    setRegistrationCloseError(null);
    setMarketSession(null);
    setLoadingMarketStatus(false);
    setMarketServerOffsetMs(0);
    setMarketNowTick(Date.now());
    marketExpiredSyncRef.current = false;
    setActivePlayerEntry(null);
    setCaptainModalTeam(null);
    loadTournamentAndTeams();
    loadTournamentMarketStatus();
  }, [loadTournamentAndTeams, loadTournamentMarketStatus]);

  useEffect(() => {
    loadEligiblePlayers();
  }, [loadEligiblePlayers]);

  // Keep standings, match statuses, and automatic knockout bracket fresh after a match finishes
  useEffect(() => {
    const syncFreshMatchesAndStandings = (targetTournamentId = null) => {
      if (targetTournamentId && targetTournamentId !== tournamentId) return;
      loadTournamentAndTeams({ silent: true });
    };

    const handleMatchUpdatedEvent = (event) => {
      syncFreshMatchesAndStandings(event?.detail?.tournamentId || null);
    };

    const handleStorageSync = (event) => {
      if (event.key !== MATCH_UPDATED_STORAGE_KEY || !event.newValue) return;
      try {
        const parsed = JSON.parse(event.newValue);
        syncFreshMatchesAndStandings(parsed?.tournamentId || null);
      } catch {
        syncFreshMatchesAndStandings(null);
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        syncFreshMatchesAndStandings(null);
      }
    };

    window.addEventListener(MATCH_UPDATED_EVENT, handleMatchUpdatedEvent);
    window.addEventListener('storage', handleStorageSync);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.removeEventListener(MATCH_UPDATED_EVENT, handleMatchUpdatedEvent);
      window.removeEventListener('storage', handleStorageSync);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [tournamentId, loadTournamentAndTeams]);

  useEffect(() => {
    if (teams.length === 0) {
      setCaptainTeamId('');
      return;
    }
    if (!teams.some((t) => t.id === captainTeamId)) {
      setCaptainTeamId(teams[0].id);
    }
  }, [teams, captainTeamId]);

  function upsertTeamRecord(teamObj) {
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

  async function refreshTournamentMetadata() {
    const refreshedList = await getTournaments().catch(() => null);
    const list = refreshedList?.tournaments || [];
    if (list.length > 0) setAllTournaments(list);
    const updated = list.find((item) => item.id === tournamentId);
    if (updated) setTournament(updated);
  }

  async function refreshLogoAvailability() {
    try {
      const data = await getTeamLogoAvailability(tournamentId);
      setTakenLogos(data?.takenLogos || []);
    } catch {
      // Non-fatal fallback; server still enforces uniqueness transactionally
    }
  }

  async function reloadTeamsFromApi() {
    setTeamsError('');
    setLoadingTeams(true);
    try {
      const data = await getTournamentTeams(tournamentId);
      const list = data?.teams || [];
      setTeams(list);
      writeStoredTeamIds(
        tournamentId,
        list.map((t) => t.id)
      );
      await refreshLogoAvailability();
    } catch (err) {
      setTeamsError(err.message || 'Failed to load tournament teams.');
    } finally {
      setLoadingTeams(false);
    }
  }

  async function reloadGroupsFromApi() {
    if (tournament?.format === 'LIGA') return;
    setGroupsError('');
    setLoadingGroups(true);
    try {
      const data = await getTournamentGroups(tournamentId);
      const list = data?.groups || [];
      setGroups(list);
      writeStoredGroups(tournamentId, list);
    } catch (err) {
      setGroupsError(err.message || 'Failed to load tournament groups.');
    } finally {
      setLoadingGroups(false);
    }
  }

  async function reloadPlayersFromApi() {
    setPlayersError('');
    setLoadingPlayers(true);
    try {
      const data = await getTournamentPlayers(tournamentId);
      setPlayers(data?.players || []);
    } catch (err) {
      setPlayersError(err.message || 'Failed to load tournament players.');
    } finally {
      setLoadingPlayers(false);
    }
  }

  async function reloadMatchesFromApi() {
    setMatchesError('');
    setLoadingMatches(true);
    try {
      const data = await getTournamentMatches(tournamentId);
      const list = data?.matches || [];
      setMatches(list);
      writeStoredMatches(tournamentId, list);
    } catch (err) {
      setMatchesError(err.message || 'Failed to load tournament matches.');
    } finally {
      setLoadingMatches(false);
    }
  }

  async function handleGenerateFixtures({ leagueLegs, regenerate = false }) {
    if (generatingFixtures) return;
    setGenerateFixturesError('');
    setGenerateFixturesSuccess('');
    setGeneratingFixtures(true);

    try {
      const data = await generateTournamentFixtures(tournamentId, {
        leagueLegs,
        regenerate,
      });
      if (Array.isArray(data?.matches)) {
        setMatches(data.matches);
        writeStoredMatches(tournamentId, data.matches);
      } else {
        await reloadMatchesFromApi();
      }
      if (data?.leagueLegs) {
        setTournament((prev) => (prev ? { ...prev, leagueLegs: data.leagueLegs } : prev));
      }
      setGenerateFixturesSuccess(data?.message || 'Fixtures generated successfully.');
      await refreshTournamentMetadata();
    } catch (err) {
      setGenerateFixturesError(err.message || 'Failed to generate fixtures.');
    } finally {
      setGeneratingFixtures(false);
    }
  }

  async function handleSaveMatchSchedule(matchId, scheduledAtIso) {
    const data = await scheduleMatch(matchId, scheduledAtIso);
    if (data?.match) {
      setMatches((prev) => {
        const next = prev.map((m) => (m.id === data.match.id ? data.match : m));
        writeStoredMatches(tournamentId, next);
        return next;
      });
    } else {
      await reloadMatchesFromApi();
    }
    return data;
  }

  async function refreshSingleTeam(teamId) {
    setRefreshingRoster(true);
    setRosterActionError('');
    try {
      const res = await getTeamRoster(tournamentId, teamId);
      if (res?.team) {
        upsertTeamRecord(res.team);
      }
    } catch (err) {
      setRosterActionError(err.message);
    } finally {
      setRefreshingRoster(false);
    }
  }

  async function handleRefreshCaptainTeam(teamId) {
    if (!teamId) return;
    setLoadingCaptainTeam(true);
    try {
      const res = await getTeamRoster(tournamentId, teamId);
      if (res?.team) {
        upsertTeamRecord(res.team);
      }
    } catch {
      // Non-fatal; existing roster remains displayed
    } finally {
      setLoadingCaptainTeam(false);
    }
  }

  async function handleCreateTeam(event) {
    event.preventDefault();
    if (creatingTeam) return;

    setTeamFormError('');
    setTeamFormSuccess('');

    const trimmedName = teamName.trim();
    if (!trimmedName) {
      setTeamFormError('Club name is required.');
      return;
    }

    setCreatingTeam(true);
    try {
      const payload = {
        name: trimmedName,
        ...(teamLogoUrl.trim() ? { logoUrl: teamLogoUrl.trim() } : {}),
        ...(initialCaptainId ? { captainUserId: initialCaptainId } : {}),
      };

      const data = await createTournamentTeam(tournamentId, payload);
      if (data?.team) {
        upsertTeamRecord({
          ...data.team,
          rosterCount: data.team.members?.length || 0,
          minPlayersPerTeam: tournament?.minPlayersPerTeam,
          maxPlayersPerTeam: tournament?.maxPlayersPerTeam,
          isReadyForDraw: (data.team.members?.length || 0) >= (tournament?.minPlayersPerTeam || 5),
        });
        setCaptainTeamId(data.team.id);
      }

      setTeamName('');
      setTeamLogoUrl('');
      setInitialCaptainId('');
      const createdMsg = data?.message || 'Team created successfully.';
      setTeamFormSuccess(createdMsg);
      toast.success(createdMsg);
      await Promise.all([
        refreshTournamentMetadata(),
        reloadTeamsFromApi(),
        reloadPlayersFromApi(),
        loadEligiblePlayers(),
        refreshLogoAvailability(),
      ]);
    } catch (err) {
      setTeamFormError(err.message);
      toast.error(err.message || 'Failed to create team.');
      await refreshLogoAvailability();
    } finally {
      setCreatingTeam(false);
    }
  }

  async function handleCreateGroup(event) {
    event.preventDefault();
    if (creatingGroup || tournament?.format === 'LIGA') return;

    setGroupFormError('');
    setGroupFormSuccess('');

    const targetGroupCount = Number(tournament?.groupCount) || 0;
    if (targetGroupCount > 0 && groups.length >= targetGroupCount) {
      setGroupFormError(
        `This tournament already has all ${targetGroupCount} configured groups.`
      );
      return;
    }

    const trimmed = groupName.trim();
    if (!trimmed) {
      setGroupFormError('Group name is required.');
      return;
    }

    setCreatingGroup(true);
    try {
      const data = await createGroup({ name: trimmed, tournamentId });
      if (data?.group) {
        setAssignGroupId(data.group.id);
      }
      setGroupName('');
      const groupMsg = data?.message || 'Group created successfully.';
      setGroupFormSuccess(groupMsg);
      toast.success(groupMsg);
      await reloadGroupsFromApi();
    } catch (err) {
      setGroupFormError(err.message);
      toast.error(err.message || 'Failed to create group.');
    } finally {
      setCreatingGroup(false);
    }
  }

  async function handleGenerateMissingGroups() {
    if (generatingMissingGroups || tournament?.format !== 'GROUPS') return;
    const targetGroupCount = Number(tournament?.groupCount) || 0;
    if (targetGroupCount <= 0 || groups.length >= targetGroupCount) return;

    setGroupFormError('');
    setGroupFormSuccess('');
    setGeneratingMissingGroups(true);

    try {
      const existingNames = new Set(groups.map((g) => (g.name || '').trim().toLowerCase()));
      const neededCount = targetGroupCount - groups.length;
      const missingNames = buildAutoGroupNames(targetGroupCount)
        .filter((name) => !existingNames.has(name.toLowerCase()))
        .slice(0, neededCount);

      let createdCount = 0;
      for (const name of missingNames) {
        await createGroup({ name, tournamentId });
        createdCount += 1;
      }

      setGroupFormSuccess(
        `Generated ${createdCount} missing group${createdCount === 1 ? '' : 's'} automatically.`
      );
      await reloadGroupsFromApi();
    } catch (err) {
      setGroupFormError(err.message || 'Failed to generate missing groups.');
      await reloadGroupsFromApi();
    } finally {
      setGeneratingMissingGroups(false);
    }
  }

  async function handleAssignTeamToGroup(event) {
    event.preventDefault();
    if (assigningGroupTeam || tournament?.format === 'LIGA') return;

    setAssignGroupError('');
    setAssignGroupSuccess('');

    if (!assignGroupId || !assignTeamId) {
      setAssignGroupError('Please select both a group and an unassigned club.');
      return;
    }

    setAssigningGroupTeam(true);
    try {
      const data = await addTeamToGroup(assignGroupId, assignTeamId);
      setAssignTeamId('');
      setAssignGroupSuccess(data?.message || 'Team added to group successfully.');
      await Promise.all([reloadGroupsFromApi(), reloadTeamsFromApi(), reloadPlayersFromApi()]);
    } catch (err) {
      setAssignGroupError(err.message);
    } finally {
      setAssigningGroupTeam(false);
    }
  }

  function openRemoveFromGroupModal(group, team) {
    if (!team?.id) return;
    const resolvedGroupId = group?.id || team.groupId;
    if (!resolvedGroupId) return;
    const resolvedGroupName =
      group?.name || team.group?.name || resolveGroupName(resolvedGroupId) || 'Group';
    setRemoveGroupModalError('');
    setRemoveGroupTarget({
      groupId: resolvedGroupId,
      groupName: resolvedGroupName,
      team,
    });
  }

  async function handleConfirmRemoveTeamFromGroup() {
    if (!removeGroupTarget?.groupId || !removeGroupTarget?.team?.id || removingGroupTeam) return;

    setRemoveGroupModalError('');
    setAssignGroupError('');
    setAssignGroupSuccess('');
    setRemovingGroupTeam(true);

    try {
      const { groupId, groupName: targetGroupName, team } = removeGroupTarget;
      const data = await removeTeamFromGroup(groupId, team.id);
      if (assignTeamId === team.id) {
        setAssignTeamId('');
      }
      const successMessage =
        data?.message ||
        `${team.name} removed from ${targetGroupName}. The club remains registered in the tournament.`;
      setAssignGroupSuccess(successMessage);
      toast.success(successMessage);
      setRemoveGroupTarget(null);
      await Promise.all([reloadGroupsFromApi(), reloadTeamsFromApi(), reloadPlayersFromApi()]);
    } catch (err) {
      const message = err.message || 'Failed to remove club from group.';
      setRemoveGroupModalError(message);
      setAssignGroupError(message);
      toast.error(message);
    } finally {
      setRemovingGroupTeam(false);
    }
  }

  async function handleAddMember(teamId, memberUserId) {
    if (!teamId || !memberUserId) return;
    setRosterActionError('');
    setRosterActionSuccess('');
    try {
      const data = await addTeamMember(tournamentId, teamId, memberUserId);
      if (data?.team) {
        upsertTeamRecord({
          ...data.team,
          rosterCount: data.rosterCount ?? data.team.members?.length ?? 0,
        });
      } else {
        await refreshSingleTeam(teamId);
      }
      await Promise.all([reloadTeamsFromApi(), reloadPlayersFromApi(), loadEligiblePlayers()]);
      const addedMsg = data?.message || 'Player added to team roster.';
      setRosterActionSuccess(addedMsg);
      toast.success(addedMsg);
    } catch (err) {
      setRosterActionError(err.message);
      toast.error(err.message || 'Failed to add player.');
    }
  }

  async function handleSendInvite(event, targetCaptainTeamId) {
    event.preventDefault();
    if (sendingInvite || !targetCaptainTeamId) return;

    setInviteError('');
    setInviteSuccess('');

    const normalizedLogin = inviteIntraLogin.trim().replace(/^@+/, '').toLowerCase();
    if (!normalizedLogin) {
      setInviteError('Enter the student 42 Intra login.');
      return;
    }

    setSendingInvite(true);
    try {
      const data = await sendTeamInvite(tournamentId, targetCaptainTeamId, {
        intraLogin: normalizedLogin,
      });
      setInviteIntraLogin('');
      const inviteMsg = data?.message || 'Invitation sent to player.';
      setInviteSuccess(inviteMsg);
      toast.success(inviteMsg);
      await refreshSingleTeam(targetCaptainTeamId);
    } catch (err) {
      setInviteError(err.message);
      toast.error(err.message || 'Failed to send invitation.');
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
        upsertTeamRecord({
          ...data.team,
          rosterCount: data.rosterCount ?? data.team.members?.length ?? 0,
        });
      } else {
        await refreshSingleTeam(teamId);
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

  async function handleAssignCaptain(event) {
    if (event?.preventDefault) event.preventDefault();
    if (assigningCaptain || !captainTeamId) return;

    setCaptainError('');
    setCaptainSuccess('');

    if (!captainCandidateId) {
      setCaptainError('Select an eligible player from the list.');
      return;
    }

    setAssigningCaptain(true);
    try {
      const data = await assignTeamCaptain(tournamentId, captainTeamId, captainCandidateId);
      if (data?.team) {
        upsertTeamRecord({
          ...data.team,
          rosterCount: data.team.members?.length ?? 0,
          minPlayersPerTeam: tournament?.minPlayersPerTeam,
          maxPlayersPerTeam: tournament?.maxPlayersPerTeam,
          isReadyForDraw:
            (data.team.members?.length ?? 0) >= (tournament?.minPlayersPerTeam || 5),
        });
      } else {
        await refreshSingleTeam(captainTeamId);
      }
      setCaptainCandidateId('');
      const captainMsg = data?.message || 'Team captain assigned successfully.';
      setCaptainSuccess(captainMsg);
      toast.success(captainMsg);
      await Promise.all([
        reloadPlayersFromApi(),
        loadEligiblePlayers(),
        tournament?.format === 'GROUPS' ? reloadGroupsFromApi() : Promise.resolve(),
      ]);
    } catch (err) {
      setCaptainError(err.message);
      toast.error(err.message || 'Failed to assign captain.');
    } finally {
      setAssigningCaptain(false);
    }
  }

  async function handleModalCaptainAssigned(updatedTeam, message) {
    if (updatedTeam) {
      upsertTeamRecord({
        ...updatedTeam,
        rosterCount: updatedTeam.members?.length ?? 0,
        minPlayersPerTeam: tournament?.minPlayersPerTeam,
        maxPlayersPerTeam: tournament?.maxPlayersPerTeam,
        isReadyForDraw:
          (updatedTeam.members?.length ?? 0) >= (tournament?.minPlayersPerTeam || 5),
      });
    } else if (captainModalTeam?.id) {
      await refreshSingleTeam(captainModalTeam.id);
    }
    toast.success(message || 'Team captain assigned successfully.');
    await Promise.all([
      reloadPlayersFromApi(),
      loadEligiblePlayers(),
      tournament?.format === 'GROUPS' ? reloadGroupsFromApi() : Promise.resolve(),
    ]);
  }

  async function handleMarketUpdate(nextMarketType) {
    if (updatingMarket) return;
    setMarketError('');
    setMarketSuccess('');
    setRegistrationCloseError(null);
    setUpdatingMarket(true);

    try {
      const payload = nextMarketType
        ? {
          marketType: nextMarketType,
          ...(marketClosesAt ? { closesAt: new Date(marketClosesAt).toISOString() } : {}),
        }
        : { marketType: null };

      const data = await updateTournamentMarket(tournamentId, payload);
      if (data?.tournament) {
        setTournament((prev) => ({ ...(prev || {}), ...data.tournament }));
      }
      const marketMsg = data?.message || 'Transfer market updated.';
      setMarketSuccess(marketMsg);
      toast.success(marketMsg);
    } catch (err) {
      setMarketError(err.message);
      toast.error(err.message || 'Failed to update transfer market.');
    } finally {
      setUpdatingMarket(false);
    }
  }

  async function handleTransitionTournamentStatus(actionConfig) {
    if (!actionConfig?.nextStatus || updatingStatus || !tournament) return;

    const confirmed = await confirm({
      title: actionConfig.confirmTitle,
      message: actionConfig.confirmMessage,
      confirmLabel: actionConfig.confirmLabel,
      cancelLabel: 'Cancel',
      tone: actionConfig.tone || 'primary',
    });

    if (!confirmed) return;

    setUpdatingStatus(true);
    setRegistrationCloseError(null);
    try {
      const data = await updateTournamentStatus(tournamentId, actionConfig.nextStatus);
      if (data?.tournament) {
        setTournament(data.tournament);
        setAllTournaments((prev) =>
          prev.map((item) => (item.id === data.tournament.id ? data.tournament : item))
        );
      } else {
        await refreshTournamentMetadata();
      }
      const msg = data?.message || 'Tournament status updated.';
      if (actionConfig.nextStatus === 'READY_TO_START') {
        toast.info(msg);
      } else {
        toast.success(msg);
      }
    } catch (err) {
      const errMsg = err.message || 'Failed to update tournament status.';
      toast.error(errMsg);
      if (err.code === 'REGISTRATION_CLOSE_VALIDATION_FAILED' || err.details) {
        setRegistrationCloseError({
          message: errMsg,
          details: err.details || null,
        });
      }
    } finally {
      setUpdatingStatus(false);
    }
  }

  async function handleCreateMatch(event) {
    event.preventDefault();
    if (creatingMatch) return;
    setMatchError('');
    setMatchSuccess('');

    const roundNumber = Number(matchForm.roundNumber);
    if (!matchForm.homeTeamId || !matchForm.awayTeamId) {
      setMatchError('Please select both a home club and an away club.');
      return;
    }
    if (matchForm.homeTeamId === matchForm.awayTeamId) {
      setMatchError('A club cannot play against itself.');
      return;
    }
    if (!Number.isInteger(roundNumber) || roundNumber < 1) {
      setMatchError('Round number must be a positive integer.');
      return;
    }

    setCreatingMatch(true);
    try {
      const isLeagueFormat = tournament?.format === 'LIGA';
      const resolvedStage =
        isLeagueFormat && matchForm.stage === 'GROUP' ? 'LIGA' : matchForm.stage;
      const payload = {
        tournamentId,
        stage: resolvedStage,
        roundNumber,
        homeTeamId: matchForm.homeTeamId,
        awayTeamId: matchForm.awayTeamId,
        ...(!isLeagueFormat && matchForm.groupId ? { groupId: matchForm.groupId } : {}),
        ...(matchForm.scheduledAt
          ? { scheduledAt: new Date(matchForm.scheduledAt).toISOString() }
          : {}),
      };

      const data = await createMatch(payload);
      if (data?.match) {
        setMatches((prev) => {
          const next = [data.match, ...prev];
          writeStoredMatches(tournamentId, next);
          return next;
        });
      }
      setMatchForm(getInitialMatchForm(tournament?.format));
      setMatchSuccess(data?.message || 'Match scheduled successfully.');
      await refreshTournamentMetadata();
    } catch (err) {
      setMatchError(err.message);
    } finally {
      setCreatingMatch(false);
    }
  }

  async function handleSaveEditTeam(teamId, payload) {
    if (savingTeamEdit) return;
    setEditTeamError('');
    setSavingTeamEdit(true);
    try {
      const data = await updateTournamentTeam(tournamentId, teamId, payload);
      if (data?.team) {
        upsertTeamRecord(data.team);
      }
      setEditTeamModalTeam(null);
      toast.success(data?.message || 'Team updated successfully.');
      await Promise.all([
        reloadTeamsFromApi(),
        reloadPlayersFromApi(),
        reloadMatchesFromApi(),
        reloadGroupsFromApi(),
        refreshLogoAvailability(),
      ]);
    } catch (err) {
      const msg = err.message || 'Failed to update team.';
      setEditTeamError(msg);
      toast.error(msg);
      await refreshLogoAvailability();
    } finally {
      setSavingTeamEdit(false);
    }
  }

  function openDeleteTeamModal(team) {
    if (!team) return;
    setEditTeamModalTeam(null);
    setEditTeamError('');
    setDeleteTeamError('');
    setDeleteTeamTarget(team);
  }

  async function handleConfirmDeleteTeam(confirmCascade = false) {
    if (!deleteTeamTarget || deletingTeam) return;
    const targetId = deleteTeamTarget.id;
    setDeleteTeamError('');
    setDeletingTeam(true);
    try {
      const data = await deleteTournamentTeam(tournamentId, targetId, {
        confirmCascade,
      });
      setTeams((prev) => {
        const next = prev.filter((t) => t.id !== targetId);
        writeStoredTeamIds(
          tournamentId,
          next.map((t) => t.id)
        );
        return next;
      });
      setMatches((prev) => {
        const next = prev.filter((m) => m.homeTeamId !== targetId && m.awayTeamId !== targetId);
        writeStoredMatches(tournamentId, next);
        return next;
      });
      setDeleteTeamTarget(null);
      toast.success(data?.message || 'Team deleted successfully.');
      await Promise.all([
        refreshTournamentMetadata(),
        loadTournamentAndTeams({ silent: true }),
        loadEligiblePlayers(),
      ]);
    } catch (err) {
      const msg = err.message || 'Failed to delete team.';
      setDeleteTeamError(msg);
      toast.error(msg);
    } finally {
      setDeletingTeam(false);
    }
  }

  async function handleConfirmDeleteMatch(confirmCascade = false) {
    if (!deleteMatchTarget || deletingMatch) return;
    setDeleteMatchError('');
    setDeletingMatch(true);
    try {
      const res = await deleteMatch(deleteMatchTarget.id, { confirmCascade });
      const removedIds = new Set([
        deleteMatchTarget.id,
        ...(Array.isArray(res?.deletedDownstreamIds) ? res.deletedDownstreamIds : []),
      ]);
      setMatches((prev) => {
        const next = prev.filter((m) => !removedIds.has(m.id));
        writeStoredMatches(tournamentId, next);
        return next;
      });
      setDeleteMatchTarget(null);
      toast.success(res?.message || 'Match deleted successfully.');
      await Promise.all([
        reloadMatchesFromApi(),
        refreshTournamentMetadata(),
        loadStatistics(),
      ]);
    } catch (err) {
      const msg = err.message || 'Failed to delete match.';
      setDeleteMatchError(msg);
      toast.error(msg);
    } finally {
      setDeletingMatch(false);
    }
  }

  const resolveGroupName = useCallback(
    (groupId) => {
      if (!groupId) return null;
      return groups.find((g) => g.id === groupId)?.name || null;
    },
    [groups]
  );

  const captainTeam = useMemo(() => findCaptainTeamForUser(teams, user), [teams, user]);

  const loadedPlayersCount = useMemo(
    () =>
      players.length > 0
        ? players.length
        : teams.reduce((sum, t) => sum + (t.members?.length ?? 0), 0),
    [players.length, teams]
  );

  const theme = useMemo(() => getTournamentTheme(tournament), [tournament]);

  const canManageMatches = canManageTournamentForUser(user, tournament);

  const knockoutState = useMemo(() => {
    if (!tournament || tournament.format !== 'GROUPS') return null;
    return resolveTournamentKnockoutState(tournament, groups, teams, matches);
  }, [tournament, groups, teams, matches]);

  // Automatic, strictly idempotent persistence of ready knockout fixtures via existing POST /api/matches
  // Runs ONLY for authorized organizers (SUPER_USER / tournament-owning BDS) and never duplicates existing matches.
  useEffect(() => {
    if (
      !canManageMatches ||
      !tournament ||
      tournament.format !== 'GROUPS' ||
      tournament.status === 'CANCELLED' ||
      loadingTournament ||
      loadingTeams ||
      loadingGroups ||
      loadingMatches ||
      autoKnockoutInFlightRef.current ||
      !knockoutState?.pendingFixturesToCreate?.length
    ) {
      return;
    }

    const toCreate = knockoutState.pendingFixturesToCreate.filter(
      (item) => item.dedupeKey && !attemptedKnockoutKeysRef.current.has(item.dedupeKey)
    );
    if (toCreate.length === 0) return;

    let cancelled = false;
    autoKnockoutInFlightRef.current = true;
    setSyncingKnockoutFixtures(true);
    for (const item of toCreate) {
      attemptedKnockoutKeysRef.current.add(item.dedupeKey);
    }

    (async () => {
      const created = [];
      for (const item of toCreate) {
        if (cancelled) break;
        try {
          const res = await createMatch({
            tournamentId: tournament.id,
            stage: item.stage,
            roundNumber: item.roundNumber,
            homeTeamId: item.homeTeamId,
            awayTeamId: item.awayTeamId,
            groupId: null,
            scheduledAt: null,
          });
          if (res?.match) {
            created.push(res.match);
          }
        } catch {
          // Non-fatal: keep calculated bracket visible; do not retry infinitely on backend rejection
        }
      }

      if (!cancelled && created.length > 0) {
        const stages = Array.from(new Set(created.map((m) => getKnockoutStageLabel(m.stage))));
        toast.success(
          `Created ${created.length} ${stages.join(' / ')} fixture${created.length === 1 ? '' : 's'} automatically.`
        );
        await reloadMatchesFromApi();
        await refreshTournamentMetadata();
      }
    })().finally(() => {
      autoKnockoutInFlightRef.current = false;
      if (!cancelled) {
        setSyncingKnockoutFixtures(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [
    canManageMatches,
    tournament,
    loadingTournament,
    loadingTeams,
    loadingGroups,
    loadingMatches,
    knockoutState,
    toast,
  ]);

  const tabs = useMemo(() => {
    if (!tournament) return [];
    const isGroupFormat = tournament.format === 'GROUPS';
    const matchesBadge =
      (matches.length || tournament._count?.matches || 0) > 0
        ? matches.length || tournament._count?.matches
        : null;

    const list = [{ id: 'overview', label: 'Overview' }];

    if (isGroupFormat) {
      list.push({
        id: 'groups',
        label: 'Groups',
        badge: groups.length > 0 ? groups.length : null,
      });
    } else {
      list.push({
        id: 'teams',
        label: 'Teams',
        badge: `${teams.length}/${tournament.teamCount}`,
      });
    }

    list.push({ id: 'standings', label: 'Standings' });

    list.push({
      id: 'matches',
      label: 'Matches',
      badge: matchesBadge,
    });

    list.push({
      id: 'statistics',
      label: 'Statistics',
    });

    if (isGroupFormat) {
      list.push({
        id: 'knockout',
        label: 'Knockouts',
        badge: knockoutState?.tabBadge ?? null,
      });
    }

    list.push({
      id: 'players',
      label: 'Players',
      badge: loadedPlayersCount > 0 ? loadedPlayersCount : null,
    });

    if (isGroupFormat) {
      list.push({
        id: 'teams',
        label: 'Teams',
        badge: `${teams.length}/${tournament.teamCount}`,
      });
    }

    if (canManageMatches || captainTeam) {
      list.push({
        id: 'management',
        label: 'Management',
      });
    }

    return list;
  }, [
    tournament,
    teams,
    groups,
    loadedPlayersCount,
    matches,
    knockoutState,
    canManageMatches,
    captainTeam,
  ]);

  const selectTab = useCallback(
    (nextTabId) => {
      const targetUrl = buildTournamentUrl(
        tournamentSlug || tournament || tournamentId,
        nextTabId,
        allTournaments
      );
      navigate(targetUrl);
    },
    [navigate, tournamentSlug, tournament, tournamentId, allTournaments]
  );

  const isWaitingForRoleTabResolution = loadingTeams && activeTab === 'management';
  const isAvailableSection = tabs.some((tab) => tab.id === activeTab);

  if (loadingTournament) {
    return (
      <div className="flex min-h-[320px] w-full flex-1 items-center justify-center p-4 sm:p-6 lg:p-10">
        <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-6 py-5 text-sm font-semibold text-[#213448] shadow-2xs">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#94B4C1] border-t-[#213448]" />
          Loading competition workspace...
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
            {tournamentError || 'Tournament not found or not accessible for your account.'}
          </div>
          <Link
            to="/tournaments"
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#213448] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#547792]"
          >
            &larr; Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  const isTournamentOwner = canManageMatches;

  return (
    <div className="flex w-full min-w-0 flex-1 flex-col">
      <TournamentHeader
        tournament={tournament}
        allTournaments={allTournaments}
        onSwitchTournament={(nextId) => {
          const nextTournament = allTournaments.find((item) => item.id === nextId);
          navigate(buildTournamentUrl(nextTournament || nextId, '', allTournaments));
        }}
        theme={theme}
        tabs={tabs}
        activeTab={activeTab}
        onSelectTab={selectTab}
        onRefresh={() => {
          loadTournamentAndTeams();
          loadEligiblePlayers();
        }}
        refreshing={loadingTeams}
        loadedTeamsCount={teams.length}
        loadedPlayersCount={loadedPlayersCount}
        captainTeam={captainTeam}
        isOrganizer={canManageMatches}
        canManageLifecycle={canManageMatches}
        updatingStatus={updatingStatus}
        onTransitionStatus={handleTransitionTournamentStatus}
      />

      <div
        key={activeTab}
        data-testid="tournament-content-area"
        className="athleets-tab-panel w-full min-w-0 flex-1 space-y-6 px-4 py-5 sm:px-6 sm:py-6 lg:px-10 xl:px-12"
      >
        {isWaitingForRoleTabResolution ? (
          <div className="flex min-h-[240px] items-center justify-center">
            <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-6 py-4 text-sm font-semibold text-[#213448] shadow-2xs">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#94B4C1] border-t-[#213448]" />
              Loading section...
            </div>
          </div>
        ) : !isAvailableSection ? (
          <div
            data-testid="tournament-section-not-found"
            className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-2xs sm:p-8"
          >
            <p className="text-xs font-semibold uppercase tracking-wider text-[#547792]">
              Section Unavailable
            </p>
            <h3 className="mt-2 text-lg font-bold text-[#213448]">
              {urlSection ? `/${urlSection}` : 'Section'} is not available here
            </h3>
            <p className="mt-1.5 text-sm text-[#547792]">
              This section does not apply to {tournament.name} or your current role in this tournament.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => selectTab('overview')}
                className="inline-flex min-h-[40px] cursor-pointer items-center justify-center rounded-xl bg-[#213448] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#547792]"
              >
                Return to Overview
              </button>
              <Link
                to="/tournaments"
                className="inline-flex min-h-[40px] items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-[#213448] transition hover:border-[#94B4C1] hover:bg-slate-50"
              >
                All Tournaments
              </Link>
            </div>
          </div>
        ) : null}

        {isAvailableSection && activeTab === 'overview' && (
          <OverviewTab
            tournament={tournament}
            theme={theme}
            teams={teams}
            groups={groups}
            matches={matches}
            loadingGroups={loadingGroups}
            groupsError={groupsError}
            onRetryGroups={reloadGroupsFromApi}
            loadingMatches={loadingMatches}
            matchesError={matchesError}
            onRetryMatches={reloadMatchesFromApi}
            isOrganizer={canManageMatches}
            canManageLifecycle={canManageMatches}
            updatingStatus={updatingStatus}
            onTransitionStatus={handleTransitionTournamentStatus}
            captainTeam={captainTeam}
            onSelectTab={selectTab}
            onSelectTeamRoster={(teamId) => {
              setSelectedTeamId(teamId);
              selectTab('players');
            }}
            onOpenPlayer={setActivePlayerEntry}
            playerStatsById={playerStatsById}
            playerCardThemesById={playerCardThemesById}
          />
        )}

        {isAvailableSection && activeTab === 'teams' && (
          <TeamsTab
            tournament={tournament}
            theme={theme}
            user={user}
            teams={teams}
            loadingTeams={loadingTeams}
            teamsError={teamsError}
            onRetryTeams={reloadTeamsFromApi}
            resolveGroupName={resolveGroupName}
            teamName={teamName}
            setTeamName={setTeamName}
            teamLogoUrl={teamLogoUrl}
            setTeamLogoUrl={setTeamLogoUrl}
            takenLogos={takenLogos}
            initialCaptainId={initialCaptainId}
            setInitialCaptainId={setInitialCaptainId}
            eligiblePlayers={eligiblePlayers}
            loadingEligiblePlayers={loadingEligiblePlayers}
            eligiblePlayersError={eligiblePlayersError}
            onRefreshEligiblePlayers={loadEligiblePlayers}
            creatingTeam={creatingTeam}
            teamFormError={teamFormError}
            teamFormSuccess={teamFormSuccess}
            onCreateTeam={handleCreateTeam}
            onViewTeamRoster={(teamId) => {
              setSelectedTeamId(teamId);
              selectTab('players');
            }}
            onAddPlayerToTeam={(teamId) => {
              setSelectedTeamId(teamId);
              selectTab('players');
              window.setTimeout(() => {
                document.getElementById('add-player-panel')?.scrollIntoView({
                  behavior: 'smooth',
                  block: 'start',
                });
              }, 80);
            }}
            onOpenAssignCaptainModal={(team) => setCaptainModalTeam(team)}
            onOpenEditTeamModal={(team) => {
              setEditTeamError('');
              setEditTeamModalTeam(team);
              refreshLogoAvailability();
            }}
            onRequestDeleteTeam={openDeleteTeamModal}
            onRequestRemoveTeamFromGroup={openRemoveFromGroupModal}
            onManageOwnCaptainTeam={() => {
              selectTab('management');
            }}
            onOpenPlayer={setActivePlayerEntry}
            playerStatsById={playerStatsById}
            playerCardThemesById={playerCardThemesById}
          />
        )}

        {isAvailableSection && activeTab === 'groups' && tournament.format === 'GROUPS' && (
          <GroupsTab
            tournament={tournament}
            theme={theme}
            user={user}
            teams={teams}
            groups={groups}
            matches={matches}
            loadingGroups={loadingGroups}
            groupsError={groupsError}
            onRetryGroups={reloadGroupsFromApi}
            loadingMatches={loadingMatches}
            matchesError={matchesError}
            onRetryMatches={reloadMatchesFromApi}
            resolveGroupName={resolveGroupName}
            groupName={groupName}
            setGroupName={setGroupName}
            creatingGroup={creatingGroup}
            generatingMissingGroups={generatingMissingGroups}
            onGenerateMissingGroups={handleGenerateMissingGroups}
            groupFormError={groupFormError}
            groupFormSuccess={groupFormSuccess}
            onCreateGroup={handleCreateGroup}
            assignGroupId={assignGroupId}
            setAssignGroupId={setAssignGroupId}
            assignTeamId={assignTeamId}
            setAssignTeamId={setAssignTeamId}
            assigningGroupTeam={assigningGroupTeam}
            assignGroupError={assignGroupError}
            assignGroupSuccess={assignGroupSuccess}
            onAssignTeamToGroup={handleAssignTeamToGroup}
            onRequestRemoveTeamFromGroup={openRemoveFromGroupModal}
            onViewTeamRoster={(teamId) => {
              setSelectedTeamId(teamId);
              selectTab('players');
            }}
            onOpenPlayer={setActivePlayerEntry}
          />
        )}

        {isAvailableSection && activeTab === 'knockout' && tournament.format === 'GROUPS' && (
          <KnockoutBracketTab
            tournament={tournament}
            groups={groups}
            teams={teams}
            matches={matches}
            loadingMatches={loadingMatches}
            matchesError={matchesError}
            onRetryMatches={reloadMatchesFromApi}
            loadingGroups={loadingGroups}
            myTeamId={captainTeam?.id || ''}
            isOrganizer={canManageMatches}
            syncingKnockoutFixtures={syncingKnockoutFixtures}
            onGoToManagement={canManageMatches ? () => selectTab('management') : undefined}
            onGoToGroups={() => selectTab('groups')}
          />
        )}

        {isAvailableSection && activeTab === 'players' && (
          <PlayersTab
            tournament={tournament}
            user={user}
            teams={teams}
            players={players}
            loadingPlayers={loadingPlayers}
            playersError={playersError}
            onRetryPlayers={reloadPlayersFromApi}
            captainTeam={captainTeam}
            selectedTeamId={selectedTeamId}
            setSelectedTeamId={setSelectedTeamId}
            resolveGroupName={resolveGroupName}
            refreshingRoster={refreshingRoster}
            onRefreshSingleTeam={refreshSingleTeam}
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
            onAddMember={handleAddMember}
            onOpenPlayer={setActivePlayerEntry}
            onGoToManagement={canManageMatches ? () => selectTab('management') : undefined}
            eligiblePlayers={eligiblePlayers}
            loadingEligiblePlayers={loadingEligiblePlayers}
            eligiblePlayersError={eligiblePlayersError}
            onRefreshEligiblePlayers={loadEligiblePlayers}
            playerStatsById={playerStatsById}
            playerCardThemesById={playerCardThemesById}
            isMarketOpen={isMarketOpen}
            marketSession={marketSession}
            loadingMarketStatus={loadingMarketStatus}
            onRefreshMarketStatus={() => loadTournamentMarketStatus({ silent: false })}
          />
        )}

        {isAvailableSection && activeTab === 'standings' && (
          <StandingsTab
            tournament={tournament}
            theme={theme}
            groups={groups}
            teams={teams}
            matches={matches}
            myTeamId={captainTeam?.id || ''}
            loadingTeams={loadingTeams}
            teamsError={teamsError}
            onRetryTeams={reloadTeamsFromApi}
            loadingGroups={loadingGroups}
            groupsError={groupsError}
            onRetryGroups={reloadGroupsFromApi}
            loadingMatches={loadingMatches}
            matchesError={matchesError}
            onRetryMatches={reloadMatchesFromApi}
            onSelectTeam={(teamId) => {
              setSelectedTeamId(teamId);
              selectTab('players');
            }}
          />
        )}

        {isAvailableSection && activeTab === 'matches' && (
          <MatchesTab
            tournament={tournament}
            theme={theme}
            teams={teams}
            groups={groups}
            matches={matches}
            myTeamId={findPlayerTeamForUser(teams, user)?.id || captainTeam?.id || ''}
            loadingMatches={loadingMatches}
            matchesError={matchesError}
            onRetryMatches={reloadMatchesFromApi}
            canManageMatches={canManageMatches}
            generatingFixtures={generatingFixtures}
            generateError={generateFixturesError}
            generateSuccess={generateFixturesSuccess}
            onGenerateFixtures={handleGenerateFixtures}
            onSaveMatchSchedule={handleSaveMatchSchedule}
            onRequestDeleteMatch={(m) => {
              setDeleteMatchError('');
              setDeleteMatchTarget(m);
            }}
          />
        )}

        {isAvailableSection && activeTab === 'statistics' && (
          <TournamentStatisticsPanel
            tournamentId={tournament.id}
            tournament={tournament}
            teams={teams}
            matches={matches}
            theme={theme}
          />
        )}

        {isAvailableSection && activeTab === 'management' && (
          <ManagementTab
            tournament={tournament}
            user={user}
            teams={teams}
            groups={groups}
            matches={matches}
            captainTeam={captainTeam}
            isTournamentOwner={isTournamentOwner}
            canManageLifecycle={canManageMatches}
            updatingStatus={updatingStatus}
            onTransitionStatus={handleTransitionTournamentStatus}
            resolveGroupName={resolveGroupName}
            teamName={teamName}
            setTeamName={setTeamName}
            teamLogoUrl={teamLogoUrl}
            setTeamLogoUrl={setTeamLogoUrl}
            takenLogos={takenLogos}
            initialCaptainId={initialCaptainId}
            setInitialCaptainId={setInitialCaptainId}
            eligiblePlayers={eligiblePlayers}
            loadingEligiblePlayers={loadingEligiblePlayers}
            eligiblePlayersError={eligiblePlayersError}
            onRefreshEligiblePlayers={loadEligiblePlayers}
            creatingTeam={creatingTeam}
            teamFormError={teamFormError}
            teamFormSuccess={teamFormSuccess}
            onCreateTeam={handleCreateTeam}
            groupName={groupName}
            setGroupName={setGroupName}
            creatingGroup={creatingGroup}
            generatingMissingGroups={generatingMissingGroups}
            onGenerateMissingGroups={handleGenerateMissingGroups}
            groupFormError={groupFormError}
            groupFormSuccess={groupFormSuccess}
            onCreateGroup={handleCreateGroup}
            assignGroupId={assignGroupId}
            setAssignGroupId={setAssignGroupId}
            assignTeamId={assignTeamId}
            setAssignTeamId={setAssignTeamId}
            assigningGroupTeam={assigningGroupTeam}
            assignGroupError={assignGroupError}
            assignGroupSuccess={assignGroupSuccess}
            onAssignTeamToGroup={handleAssignTeamToGroup}
            onRequestRemoveTeamFromGroup={openRemoveFromGroupModal}
            onOpenEditTeamModal={(team) => {
              setEditTeamError('');
              setEditTeamModalTeam(team);
              refreshLogoAvailability();
            }}
            onRequestDeleteTeam={openDeleteTeamModal}
            captainTeamId={captainTeamId}
            setCaptainTeamId={setCaptainTeamId}
            captainCandidateId={captainCandidateId}
            setCaptainCandidateId={setCaptainCandidateId}
            loadingCaptainTeam={loadingCaptainTeam}
            onRefreshCaptainTeam={handleRefreshCaptainTeam}
            assigningCaptain={assigningCaptain}
            captainError={captainError}
            captainSuccess={captainSuccess}
            onAssignCaptain={handleAssignCaptain}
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
            marketType={marketType}
            setMarketType={setMarketType}
            marketClosesAt={marketClosesAt}
            setMarketClosesAt={setMarketClosesAt}
            updatingMarket={updatingMarket}
            marketError={marketError}
            marketSuccess={marketSuccess}
            onMarketUpdate={handleMarketUpdate}
            matchForm={matchForm}
            setMatchForm={setMatchForm}
            creatingMatch={creatingMatch}
            matchError={matchError}
            matchSuccess={matchSuccess}
            onCreateMatch={handleCreateMatch}
            onRequestDeleteMatch={(m) => {
              setDeleteMatchError('');
              setDeleteMatchTarget(m);
            }}
            onOpenPlayer={setActivePlayerEntry}
            playerStatsById={playerStatsById}
            playerCardThemesById={playerCardThemesById}
            isMarketOpen={isMarketOpen}
            marketSession={marketSession}
            loadingMarketStatus={loadingMarketStatus}
            onRefreshMarketStatus={() => loadTournamentMarketStatus({ silent: false })}
          />
        )}
      </div>

      <ConfirmRemoveFromGroupModal
        open={Boolean(removeGroupTarget)}
        target={removeGroupTarget}
        removing={removingGroupTeam}
        error={removeGroupModalError}
        onConfirm={handleConfirmRemoveTeamFromGroup}
        onCancel={() => {
          if (!removingGroupTeam) {
            setRemoveGroupModalError('');
            setRemoveGroupTarget(null);
          }
        }}
      />

      <AssignCaptainModal
        open={Boolean(captainModalTeam)}
        tournament={tournament}
        team={captainModalTeam}
        allTeams={teams}
        onClose={() => setCaptainModalTeam(null)}
        onAssigned={handleModalCaptainAssigned}
      />

      <EditTeamModal
        open={Boolean(editTeamModalTeam)}
        team={editTeamModalTeam}
        takenLogos={takenLogos}
        canDelete={canManageMatches}
        saving={savingTeamEdit}
        deleting={deletingTeam}
        error={editTeamError}
        onSave={handleSaveEditTeam}
        onDelete={(team) => openDeleteTeamModal(team)}
        onClose={() => {
          if (!savingTeamEdit && !deletingTeam) {
            setEditTeamError('');
            setEditTeamModalTeam(null);
          }
        }}
      />

      <ConfirmDeleteTeamModal
        open={Boolean(deleteTeamTarget)}
        tournament={tournament}
        team={deleteTeamTarget}
        deleting={deletingTeam}
        error={deleteTeamError}
        onConfirm={handleConfirmDeleteTeam}
        onCancel={() => {
          if (!deletingTeam) {
            setDeleteTeamError('');
            setDeleteTeamTarget(null);
          }
        }}
      />

      <ConfirmDeleteMatchModal
        open={Boolean(deleteMatchTarget)}
        match={deleteMatchTarget}
        deleting={deletingMatch}
        error={deleteMatchError}
        onConfirm={handleConfirmDeleteMatch}
        onCancel={() => {
          if (!deletingMatch) {
            setDeleteMatchError('');
            setDeleteMatchTarget(null);
          }
        }}
      />

      <PlayerProfileModal
        entry={activePlayerEntry}
        playerStatsById={playerStatsById}
        playerCardThemesById={playerCardThemesById}
        onClose={() => setActivePlayerEntry(null)}
      />

      {registrationCloseError && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reg-close-error-title"
          data-testid="registration-close-validation-modal"
          onClick={() => setRegistrationCloseError(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f1b29]/75 p-3 backdrop-blur-xs sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-red-200 bg-white shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3 border-b border-red-100 bg-red-50/90 px-5 py-4">
              <div className="min-w-0">
                <p className="text-[10px] font-extrabold uppercase tracking-widest text-red-700">
                  Registration Requirements Not Met
                </p>
                <h3
                  id="reg-close-error-title"
                  className="mt-0.5 text-base font-extrabold text-[#213448]"
                >
                  Cannot Close Registration Yet
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close validation details"
                onClick={() => setRegistrationCloseError(null)}
                className="rounded-lg p-1.5 text-red-700 transition hover:bg-red-100"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="space-y-4 overflow-y-auto p-5">
              <p className="text-sm font-medium leading-relaxed text-[#213448]">
                {registrationCloseError.message}
              </p>

              {registrationCloseError.details &&
                registrationCloseError.details.teamCountValid === false && (
                  <div
                    data-testid="reg-close-team-count-error"
                    className="rounded-xl border border-amber-200 bg-amber-50/80 p-3.5 text-xs text-amber-950"
                  >
                    <p className="font-extrabold uppercase tracking-wider text-amber-900">
                      Team Count Mismatch
                    </p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-bold">
                      <span>
                        Required: {registrationCloseError.details.expectedTeamCount} teams
                      </span>
                      <span>
                        Registered: {registrationCloseError.details.actualTeamCount} teams
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-amber-900/90">
                      {registrationCloseError.details.actualTeamCount <
                        registrationCloseError.details.expectedTeamCount
                        ? `Register ${registrationCloseError.details.expectedTeamCount -
                        registrationCloseError.details.actualTeamCount
                        } more team${registrationCloseError.details.expectedTeamCount -
                          registrationCloseError.details.actualTeamCount ===
                          1
                          ? ''
                          : 's'
                        } before closing registration.`
                        : `Remove ${registrationCloseError.details.actualTeamCount -
                        registrationCloseError.details.expectedTeamCount
                        } excess team${registrationCloseError.details.actualTeamCount -
                          registrationCloseError.details.expectedTeamCount ===
                          1
                          ? ''
                          : 's'
                        } to match the configured team count.`}
                    </p>
                  </div>
                )}

              {Array.isArray(registrationCloseError.details?.invalidTeams) &&
                registrationCloseError.details.invalidTeams.length > 0 && (
                  <div data-testid="reg-close-invalid-teams-list" className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-extrabold uppercase tracking-wider text-[#213448]">
                        Teams With Invalid Rosters (
                        {registrationCloseError.details.invalidTeams.length})
                      </p>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-[#547792]">
                        Required: {registrationCloseError.details.minPlayersPerTeam}–
                        {registrationCloseError.details.maxPlayersPerTeam} confirmed players
                      </span>
                    </div>

                    <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-slate-50/70">
                      {registrationCloseError.details.invalidTeams.map((teamItem) => {
                        const tooFew = teamItem.issue === 'TOO_FEW_PLAYERS';
                        return (
                          <li
                            key={teamItem.teamId || teamItem.teamName}
                            className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="truncate font-bold text-[#213448]">
                                {teamItem.teamName}
                              </p>
                              <p className="text-[11px] text-[#547792]">
                                {teamItem.currentPlayerCount} confirmed player
                                {teamItem.currentPlayerCount === 1 ? '' : 's'} (allowed{' '}
                                {teamItem.minPlayersPerTeam}–{teamItem.maxPlayersPerTeam})
                              </p>
                            </div>
                            <span
                              className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${tooFew
                                ? 'border-amber-300 bg-amber-50 text-amber-900'
                                : 'border-red-300 bg-red-50 text-red-800'
                                }`}
                            >
                              {tooFew
                                ? `Needs +${teamItem.difference} more`
                                : `${teamItem.difference} over max`}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                    <p className="text-[11px] text-[#547792]">
                      Pending invitations do not count toward confirmed roster size until accepted.
                    </p>
                  </div>
                )}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 bg-slate-50/70 px-5 py-3.5">
              {registrationCloseError.details?.teamCountValid === false && (
                <button
                  type="button"
                  onClick={() => {
                    setRegistrationCloseError(null);
                    selectTab('teams');
                  }}
                  className="inline-flex min-h-[38px] items-center justify-center rounded-lg border border-[#94B4C1] bg-white px-3.5 py-2 text-xs font-bold text-[#213448] transition hover:bg-[#EAE0CF]/40"
                >
                  Go to Teams
                </button>
              )}
              {Array.isArray(registrationCloseError.details?.invalidTeams) &&
                registrationCloseError.details.invalidTeams.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setRegistrationCloseError(null);
                      selectTab('players');
                    }}
                    className="inline-flex min-h-[38px] items-center justify-center rounded-lg border border-[#94B4C1] bg-white px-3.5 py-2 text-xs font-bold text-[#213448] transition hover:bg-[#EAE0CF]/40"
                  >
                    Go to Players
                  </button>
                )}
              <button
                type="button"
                onClick={() => setRegistrationCloseError(null)}
                className="inline-flex min-h-[38px] items-center justify-center rounded-lg bg-[#213448] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#547792]"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
