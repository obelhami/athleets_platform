import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  assignTeamCaptain,
  getTeamRoster,
  getTournamentEligiblePlayers,
} from '../../../services/auth';
import { Button } from '../../Button';
import { PlayerAvatar, TeamCrest } from '../TournamentVisuals';
import { PlayerSelect } from './PlayerSelect';

/**
 * Builds the normalized list of real player candidates for captain assignment,
 * matching backend rules in tournament.controller.js (assignTeamCaptain):
 * 1. Existing non-captain members of targetTeam can be promoted to CAPTAIN.
 * 2. Unassigned eligible same-campus players (from GET /:tournamentId/eligible-players)
 *    can be added & assigned as CAPTAIN if the team has remaining roster capacity.
 * 3. Current captain of targetTeam is shown as unavailable ("Current Captain").
 * 4. Players already on a different team in this tournament are shown as unavailable.
 */
export function buildCaptainCandidatesForTeam(
  targetTeam,
  allTeams,
  tournamentCampus,
  eligiblePlayers = [],
  maxPlayersPerTeam = null
) {
  if (!targetTeam) return [];

  const candidates = [];
  const seenIds = new Set();

  const currentCount = targetTeam.members?.length ?? targetTeam.rosterCount ?? 0;
  const resolvedMax = targetTeam.maxPlayersPerTeam || maxPlayersPerTeam || null;
  const isTeamFull = Boolean(resolvedMax && currentCount >= resolvedMax);

  // 1. Existing members of the target team
  for (const member of targetTeam.members || []) {
    const u = member.user;
    const id = u?.id || member.userId;
    if (!id || seenIds.has(id)) continue;
    seenIds.add(id);

    const isCurrentCaptain = member.role === 'CAPTAIN';
    const wrongCampus = Boolean(u?.campus && tournamentCampus && u.campus !== tournamentCampus);

    candidates.push({
      id,
      firstName: u?.firstName || '',
      lastName: u?.lastName || '',
      intraLogin: u?.intraLogin || '',
      email: u?.email || '',
      avatarUrl: u?.avatarUrl || null,
      campus: u?.campus || tournamentCampus || '',
      currentTeamId: targetTeam.id,
      currentTeamName: targetTeam.name,
      teamRole: member.role,
      isUnassigned: false,
      disabled: isCurrentCaptain || wrongCampus,
      disabledReason: isCurrentCaptain
        ? 'Current Captain'
        : wrongCampus
          ? `Campus: ${u.campus}`
          : null,
    });
  }

  // 2. Unassigned eligible campus players (backend assignTeamCaptain adds & promotes them)
  for (const player of eligiblePlayers || []) {
    if (!player?.id || seenIds.has(player.id)) continue;
    seenIds.add(player.id);

    candidates.push({
      id: player.id,
      firstName: player.firstName || '',
      lastName: player.lastName || '',
      intraLogin: player.intraLogin || '',
      email: '',
      avatarUrl: player.avatarUrl || null,
      campus: player.campus || tournamentCampus || '',
      currentTeamId: null,
      currentTeamName: '',
      teamRole: null,
      isUnassigned: true,
      disabled: isTeamFull,
      disabledReason: isTeamFull ? 'Team Full' : null,
    });
  }

  // 3. Members on OTHER teams in this tournament (unavailable per backend 409)
  for (const otherTeam of allTeams || []) {
    if (!otherTeam || otherTeam.id === targetTeam.id) continue;
    for (const member of otherTeam.members || []) {
      const u = member.user;
      const id = u?.id || member.userId;
      if (!id || seenIds.has(id)) continue;
      seenIds.add(id);

      candidates.push({
        id,
        firstName: u?.firstName || '',
        lastName: u?.lastName || '',
        intraLogin: u?.intraLogin || '',
        email: u?.email || '',
        avatarUrl: u?.avatarUrl || null,
        campus: u?.campus || '',
        currentTeamId: otherTeam.id,
        currentTeamName: otherTeam.name,
        teamRole: member.role,
        isUnassigned: false,
        disabled: true,
        disabledReason: `On ${otherTeam.name}`,
      });
    }
  }

  return candidates;
}

export function AssignCaptainModal({
  open,
  tournament,
  team,
  allTeams = [],
  onClose,
  onAssigned,
}) {
  const [liveTeam, setLiveTeam] = useState(team || null);
  const [eligiblePlayers, setEligiblePlayers] = useState([]);
  const [loadingPlayers, setLoadingPlayers] = useState(false);
  const [loadError, setLoadError] = useState('');

  const [selectedPlayerId, setSelectedPlayerId] = useState('');
  const [selectedPlayer, setSelectedPlayer] = useState(null);
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const fetchCandidates = useCallback(async () => {
    if (!tournament?.id || !team?.id) return;
    setLoadingPlayers(true);
    setLoadError('');
    try {
      const [rosterData, eligibleData] = await Promise.all([
        getTeamRoster(tournament.id, team.id),
        getTournamentEligiblePlayers(tournament.id),
      ]);
      if (rosterData?.team) {
        setLiveTeam((prev) => ({ ...(prev || {}), ...rosterData.team }));
      }
      setEligiblePlayers(eligibleData?.players || []);
    } catch (err) {
      setLoadError(err.message || 'Failed to load eligible players.');
    } finally {
      setLoadingPlayers(false);
    }
  }, [tournament?.id, team?.id]);

  useEffect(() => {
    if (!open || !team?.id) return;
    setLiveTeam(team);
    setEligiblePlayers([]);
    setSelectedPlayerId('');
    setSelectedPlayer(null);
    setConfirming(false);
    setSubmitError('');
    fetchCandidates();
  }, [open, team, fetchCandidates]);

  useEffect(() => {
    if (!open) return undefined;
    function onKeyDown(e) {
      if (e.key === 'Escape' && !submitting) onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, submitting, onClose]);

  const candidates = useMemo(
    () =>
      buildCaptainCandidatesForTeam(
        liveTeam || team,
        allTeams,
        tournament?.campus,
        eligiblePlayers,
        tournament?.maxPlayersPerTeam
      ),
    [liveTeam, team, allTeams, tournament?.campus, eligiblePlayers, tournament?.maxPlayersPerTeam]
  );

  if (!open || !team) return null;

  const activeTeam = liveTeam || team;
  const currentCaptain = (activeTeam.members || []).find((m) => m.role === 'CAPTAIN') || null;
  const isRegistrationOpen = tournament?.status === 'REGISTRATION';

  async function handleConfirmAssign() {
    if (submitting || !selectedPlayerId || !tournament?.id || !activeTeam?.id) return;
    setSubmitError('');
    setSubmitting(true);
    try {
      const data = await assignTeamCaptain(tournament.id, activeTeam.id, selectedPlayerId);
      if (typeof onAssigned === 'function') {
        await onAssigned(data?.team || null, data?.message || 'Team captain assigned successfully.');
      }
      onClose();
    } catch (err) {
      setSubmitError(err.message || 'Unable to assign captain.');
      setConfirming(false);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="assign-captain-modal-title"
      onClick={() => {
        if (!submitting) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#213448]/60 p-4 backdrop-blur-[2px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
      >
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-3 bg-[#213448] px-5 py-4 text-white">
          <div className="flex min-w-0 items-center gap-3">
            <TeamCrest team={activeTeam} size="sm" />
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#94B4C1]">
                Team Leadership Assignment
              </p>
              <h3 id="assign-captain-modal-title" className="truncate text-base font-extrabold text-white">
                Assign Captain · {activeTeam.name}
              </h3>
            </div>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-[#94B4C1] transition hover:bg-white/10 hover:text-white disabled:opacity-50"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Scrollable Modal Body */}
        <div className="space-y-4 overflow-y-auto p-5">
          {/* Current Captain Strip */}
          <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <div className="flex min-w-0 items-center gap-3">
              <PlayerAvatar player={currentCaptain?.user} size="sm" />
              <div className="min-w-0 text-xs">
                <p className="font-semibold uppercase tracking-wider text-[#547792]">
                  Current Captain
                </p>
                <p className="truncate text-sm font-bold text-[#213448]">
                  {currentCaptain?.user
                    ? `${currentCaptain.user.firstName} ${currentCaptain.user.lastName}`
                    : 'No captain assigned'}
                </p>
                {currentCaptain?.user?.intraLogin && (
                  <p className="truncate font-mono text-[11px] text-[#547792]">
                    @{currentCaptain.user.intraLogin}
                  </p>
                )}
              </div>
            </div>
            <span className="shrink-0 rounded-full bg-[#EAE0CF] px-2.5 py-0.5 text-[11px] font-bold text-[#213448]">
              {activeTeam.members?.length ?? activeTeam.rosterCount ?? 0} /{' '}
              {tournament?.maxPlayersPerTeam || 10} players
            </span>
          </div>

          {!isRegistrationOpen && (
            <div
              role="alert"
              className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-950"
            >
              This tournament is currently in <strong>{tournament?.status}</strong> status. Captain
              assignments are only permitted during <strong>REGISTRATION</strong>.
            </div>
          )}

          {submitError && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              {submitError}
            </div>
          )}

          {/* Player Selection Interface powered by live roster + eligible-players endpoint */}
          <PlayerSelect
            id="modal-captain-player-select"
            label="Select Eligible Player"
            helperText={`Choose an existing ${activeTeam.name} member or an unassigned ${tournament?.campus || ''} campus student.`}
            players={candidates}
            value={selectedPlayerId}
            onChange={(id, playerObj) => {
              setSelectedPlayerId(id);
              setSelectedPlayer(playerObj);
              setConfirming(false);
              setSubmitError('');
            }}
            loading={loadingPlayers}
            error={loadError}
            onRetry={fetchCandidates}
            disabled={!isRegistrationOpen || submitting}
            emptyTitle={`No eligible players available for ${tournament?.campus || 'this'} campus`}
            emptyDescription="All active students from this campus are either already assigned to teams in this tournament or no player accounts have signed in via 42 Intra yet."
          />

          {/* Confirmation Step Before Submitting */}
          {confirming && selectedPlayer && (
            <div className="rounded-xl border-2 border-[#547792] bg-[#EAE0CF]/40 p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-[#213448]">
                Confirm Captain Assignment
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-[#213448]">
                Assign{' '}
                <strong>
                  {`${selectedPlayer.firstName || ''} ${selectedPlayer.lastName || ''}`.trim() ||
                    selectedPlayer.intraLogin}
                </strong>
                {selectedPlayer.intraLogin ? ` (@${selectedPlayer.intraLogin})` : ''} as the
                designated captain of <strong>{activeTeam.name}</strong>?
              </p>
              {selectedPlayer.isUnassigned && (
                <p className="mt-1 text-xs text-[#547792]">
                  This unassigned player will be automatically added to {activeTeam.name}&apos;s
                  roster as Captain.
                </p>
              )}
              {currentCaptain?.user && (
                <p className="mt-1 text-xs text-[#547792]">
                  {currentCaptain.user.firstName} {currentCaptain.user.lastName} will automatically
                  become a regular squad player.
                </p>
              )}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex flex-col-reverse gap-2 border-t border-slate-100 bg-slate-50 px-5 py-3.5 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="sm:!w-auto"
            disabled={submitting}
            onClick={() => {
              if (confirming) {
                setConfirming(false);
              } else {
                onClose();
              }
            }}
          >
            {confirming ? 'Back' : 'Cancel'}
          </Button>

          {!confirming ? (
            <Button
              type="button"
              size="sm"
              className="sm:!w-auto"
              disabled={!selectedPlayerId || !isRegistrationOpen || loadingPlayers}
              onClick={() => setConfirming(true)}
            >
              Review &amp; Continue
            </Button>
          ) : (
            <Button
              type="button"
              size="sm"
              className="sm:!w-auto"
              loading={submitting}
              onClick={handleConfirmAssign}
            >
              {submitting ? 'Assigning Captain...' : 'Confirm Assign Captain'}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
