import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useOutletContext, useParams } from 'react-router-dom';
import {
  addTeamToGroup,
  addTeamMember,
  assignTeamCaptain,
  createGroup,
  createMatch,
  createTournamentTeam,
  generateTournamentFixtures,
  getTeamRoster,
  getTournamentEligiblePlayers,
  getTournamentGroups,
  getTournamentMatches,
  getTournamentPlayers,
  getTournamentTeams,
  getTournaments,
  removeTeamFromGroup,
  removeTeamMember,
  scheduleMatch,
  sendTeamInvite,
  updateTournamentMarket,
} from '../../services/auth';
import { buildAutoGroupNames } from '../../utils/groupNames';
import {
  findCaptainTeamForUser,
  isTournamentOrganizer,
  ROLES,
} from '../../utils/permissions';
import { getTournamentTheme } from '../../utils/tournamentTheme';
import { TournamentHeader } from '../../components/tournament/TournamentHeader';
import { OverviewTab } from '../../components/tournament/OverviewTab';
import { TeamsTab } from '../../components/tournament/TeamsTab';
import { GroupsTab } from '../../components/tournament/GroupsTab';
import { PlayersTab } from '../../components/tournament/PlayersTab';
import { MatchesTab } from '../../components/tournament/MatchesTab';
import { ManagementTab } from '../../components/tournament/ManagementTab';
import { PlayerProfileModal } from '../../components/tournament/TournamentVisuals';
import { AssignCaptainModal } from '../../components/tournament/selectors/AssignCaptainModal';
import { ConfirmRemoveFromGroupModal } from '../../components/tournament/ConfirmRemoveFromGroupModal';
import { TournamentStatisticsPanel } from '../../components/tournament/TournamentStatisticsPanel';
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
  const { tournamentId } = useParams();
  const { user } = useOutletContext();

  if (user?.role === ROLES.PLAYER) {
    return <PlayerTournamentView tournamentId={tournamentId} user={user} />;
  }

  return <OrganizerTournamentDetail tournamentId={tournamentId} user={user} />;
}

function OrganizerTournamentDetail({ tournamentId, user }) {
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
  const [generatingMissingGroups, setGeneratingMissingGroups] = useState(false);
  const [players, setPlayers] = useState([]);
  const [loadingPlayers, setLoadingPlayers] = useState(false);
  const [playersError, setPlayersError] = useState('');
  const [matches, setMatches] = useState([]);
  const [loadingMatches, setLoadingMatches] = useState(false);
  const [matchesError, setMatchesError] = useState('');
  const [generatingFixtures, setGeneratingFixtures] = useState(false);
  const [generateFixturesError, setGenerateFixturesError] = useState('');
  const [generateFixturesSuccess, setGenerateFixturesSuccess] = useState('');

  // Modals
  const [activePlayerEntry, setActivePlayerEntry] = useState(null);
  const [captainModalTeam, setCaptainModalTeam] = useState(null);
  const [globalToast, setGlobalToast] = useState('');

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

  // Schedule match state (POST /api/matches using TeamSelect + GroupSelect)
  const [matchForm, setMatchForm] = useState(() => getInitialMatchForm('LIGA'));
  const [creatingMatch, setCreatingMatch] = useState(false);
  const [matchError, setMatchError] = useState('');
  const [matchSuccess, setMatchSuccess] = useState('');

  const isOrganizer = isTournamentOrganizer(user.role);

  const loadEligiblePlayers = useCallback(async () => {
    if (!isOrganizer || !tournamentId) {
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
  }, [isOrganizer, tournamentId]);

  const loadTournamentAndTeams = useCallback(async () => {
    setTournamentError('');
    setLoadingTournament(true);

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
      } finally {
        setLoadingTeams(false);
        setLoadingGroups(false);
        setLoadingPlayers(false);
        setLoadingMatches(false);
      }
    } catch (err) {
      setTournamentError(err.message || 'Unable to load tournament details.');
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
    setGlobalToast('');
    setActivePlayerEntry(null);
    setCaptainModalTeam(null);
    loadTournamentAndTeams();
    loadEligiblePlayers();
  }, [loadTournamentAndTeams, loadEligiblePlayers]);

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
      setTeamFormSuccess(data?.message || 'Team created successfully.');
      await Promise.all([
        refreshTournamentMetadata(),
        reloadTeamsFromApi(),
        reloadPlayersFromApi(),
        loadEligiblePlayers(),
      ]);
    } catch (err) {
      setTeamFormError(err.message);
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
      setGroupFormSuccess(data?.message || 'Group created successfully.');
      await reloadGroupsFromApi();
    } catch (err) {
      setGroupFormError(err.message);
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
      setGlobalToast(successMessage);
      setRemoveGroupTarget(null);
      await Promise.all([reloadGroupsFromApi(), reloadTeamsFromApi(), reloadPlayersFromApi()]);
    } catch (err) {
      const message = err.message || 'Failed to remove club from group.';
      setRemoveGroupModalError(message);
      setAssignGroupError(message);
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
      setRosterActionSuccess(data?.message || 'Player added to team roster.');
    } catch (err) {
      setRosterActionError(err.message);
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
      setInviteSuccess(data?.message || 'Invitation sent to player.');
      await refreshSingleTeam(targetCaptainTeamId);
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
        upsertTeamRecord({
          ...data.team,
          rosterCount: data.rosterCount ?? data.team.members?.length ?? 0,
        });
      } else {
        await refreshSingleTeam(teamId);
      }
      setRosterActionSuccess(data?.message || 'Player removed from team roster.');
    } catch (err) {
      setRosterActionError(err.message);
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
      setCaptainSuccess(data?.message || 'Team captain assigned successfully.');
      await Promise.all([
        reloadPlayersFromApi(),
        loadEligiblePlayers(),
        tournament?.format === 'GROUPS' ? reloadGroupsFromApi() : Promise.resolve(),
      ]);
    } catch (err) {
      setCaptainError(err.message);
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
    setGlobalToast(message || 'Team captain assigned successfully.');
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
      setMarketSuccess(data?.message || 'Transfer market updated.');
    } catch (err) {
      setMarketError(err.message);
    } finally {
      setUpdatingMarket(false);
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

  const tabs = useMemo(() => {
    if (!tournament) return [];
    const list = [
      { id: 'overview', label: 'Overview' },
      {
        id: 'teams',
        label: 'Teams',
        badge: `${teams.length}/${tournament.teamCount}`,
      },
    ];

    if (tournament.format === 'GROUPS') {
      list.push({
        id: 'groups',
        label: 'Groups',
        badge: groups.length > 0 ? groups.length : null,
      });
    }

    list.push({
      id: 'players',
      label: 'Players',
      badge: loadedPlayersCount > 0 ? loadedPlayersCount : null,
    });

    list.push({
      id: 'matches',
      label: 'Matches',
      badge: (matches.length || tournament._count?.matches || 0) > 0
        ? matches.length || tournament._count?.matches
        : null,
    });

    list.push({
      id: 'statistics',
      label: 'Statistics',
    });

    if (isOrganizer || captainTeam) {
      list.push({
        id: 'management',
        label: 'Management',
      });
    }

    return list;
  }, [
    tournament,
    teams.length,
    groups.length,
    loadedPlayersCount,
    matches.length,
    isOrganizer,
    captainTeam,
  ]);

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
          Loading competition workspace...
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
          {tournamentError || 'Tournament not found or not accessible for your account.'}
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

  const isTournamentOwner =
    isOrganizer &&
    tournament.bdsId === user.id &&
    tournament.campus === user.campus;

  const canManageMatches =
    user.role === ROLES.SUPER_USER ||
    (user.role === ROLES.BDS &&
      tournament.bdsId === user.id &&
      tournament.campus === user.campus);

  return (
    <div className="space-y-6">
      <TournamentHeader
        tournament={tournament}
        allTournaments={allTournaments}
        onSwitchTournament={(nextId) => navigate(`/dashboard/tournaments/${nextId}`)}
        theme={theme}
        tabs={tabs}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onRefresh={() => {
          loadTournamentAndTeams();
          loadEligiblePlayers();
        }}
        refreshing={loadingTeams}
        loadedTeamsCount={teams.length}
        loadedPlayersCount={loadedPlayersCount}
        captainTeam={captainTeam}
        isOrganizer={isOrganizer}
      />

      {globalToast && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#94B4C1] bg-[#EAE0CF]/45 px-4 py-3 text-sm font-semibold text-[#213448]"
        >
          <span>{globalToast}</span>
          <button
            type="button"
            onClick={() => setGlobalToast('')}
            className="text-xs font-bold text-[#547792] underline hover:text-[#213448]"
          >
            Dismiss
          </button>
        </div>
      )}

      {activeTab === 'overview' && (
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
          isOrganizer={isOrganizer}
          captainTeam={captainTeam}
          onSelectTab={setActiveTab}
          onSelectTeamRoster={(teamId) => {
            setSelectedTeamId(teamId);
            setActiveTab('players');
          }}
          onOpenPlayer={setActivePlayerEntry}
        />
      )}

      {activeTab === 'teams' && (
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
            setActiveTab('players');
          }}
          onOpenAssignCaptainModal={(team) => setCaptainModalTeam(team)}
          onRequestRemoveTeamFromGroup={openRemoveFromGroupModal}
          onManageOwnCaptainTeam={() => {
            setActiveTab('management');
          }}
          onOpenPlayer={setActivePlayerEntry}
        />
      )}

      {activeTab === 'groups' && tournament.format === 'GROUPS' && (
        <GroupsTab
          tournament={tournament}
          theme={theme}
          user={user}
          teams={teams}
          groups={groups}
          loadingGroups={loadingGroups}
          groupsError={groupsError}
          onRetryGroups={reloadGroupsFromApi}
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
            setActiveTab('players');
          }}
          onOpenPlayer={setActivePlayerEntry}
        />
      )}

      {activeTab === 'players' && (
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
          onGoToManagement={() => setActiveTab('management')}
          eligiblePlayers={eligiblePlayers}
          loadingEligiblePlayers={loadingEligiblePlayers}
          eligiblePlayersError={eligiblePlayersError}
          onRefreshEligiblePlayers={loadEligiblePlayers}
        />
      )}

      {activeTab === 'matches' && (
        <MatchesTab
          tournament={tournament}
          theme={theme}
          teams={teams}
          groups={groups}
          matches={matches}
          loadingMatches={loadingMatches}
          matchesError={matchesError}
          onRetryMatches={reloadMatchesFromApi}
          canManageMatches={canManageMatches}
          generatingFixtures={generatingFixtures}
          generateError={generateFixturesError}
          generateSuccess={generateFixturesSuccess}
          onGenerateFixtures={handleGenerateFixtures}
          onSaveMatchSchedule={handleSaveMatchSchedule}
        />
      )}

      {activeTab === 'statistics' && (
        <TournamentStatisticsPanel tournamentId={tournament.id} theme={theme} />
      )}

      {activeTab === 'management' && (
        <ManagementTab
          tournament={tournament}
          user={user}
          teams={teams}
          groups={groups}
          matches={matches}
          captainTeam={captainTeam}
          isTournamentOwner={isTournamentOwner}
          resolveGroupName={resolveGroupName}
          teamName={teamName}
          setTeamName={setTeamName}
          teamLogoUrl={teamLogoUrl}
          setTeamLogoUrl={setTeamLogoUrl}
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
          onOpenPlayer={setActivePlayerEntry}
        />
      )}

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

      <PlayerProfileModal
        entry={activePlayerEntry}
        onClose={() => setActivePlayerEntry(null)}
      />
    </div>
  );
}
