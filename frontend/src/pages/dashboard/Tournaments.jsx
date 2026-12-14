import { useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { CompetitionCrest } from '../../components/tournament/TournamentVisuals';
import { useToast } from '../../context/ToastContext';
import {
  createGroup,
  createTournament,
  deleteTournament,
  getTournaments,
  updateTournament,
} from '../../services/auth';
import { buildAutoGroupNames } from '../../utils/groupNames';
import {
  canCreateTournaments,
  canManageTournamentForUser,
  ROLES,
} from '../../utils/permissions';
import {
  deriveSeasonLabel,
  formatCompetitionDate,
  getStatusBadgeStyle,
  getTournamentTheme,
} from '../../utils/tournamentTheme';
import { buildTournamentUrl } from '../../utils/tournamentRoutes';

const CAMPUSES = ['Khouribga', 'Benguerir', 'Tetouan', 'Rabat'];

function getInitialTournament(user) {
  return {
    name: '',
    campus: user?.campus || 'Benguerir',
    format: 'LIGA',
    teamCount: 8,
    minPlayersPerTeam: 5,
    maxPlayersPerTeam: 10,
    leagueLegs: 1,
    groupCount: 2,
    qualifiersCount: 2,
    bracketLegs: 1,
    startDate: '',
  };
}

export function Tournaments() {
  const { user } = useOutletContext();
  const { toast } = useToast();
  const canCreate = canCreateTournaments(user.role);
  const isSuperUser = user.role === ROLES.SUPER_USER;

  const [tournaments, setTournaments] = useState([]);
  const [loadingList, setLoadingList] = useState(true);
  const [listError, setListError] = useState('');
  const [formatFilter, setFormatFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [form, setForm] = useState(() => getInitialTournament(user));
  const [creating, setCreating] = useState(false);
  const [creatingStatus, setCreatingStatus] = useState('');
  const [formError, setFormError] = useState('');
  const [createdTournament, setCreatedTournament] = useState(null);
  const [createdGroups, setCreatedGroups] = useState([]);
  const [groupCreationWarning, setGroupCreationWarning] = useState('');

  // Edit & Delete Competition modals (SUPER_USER & same-campus BDS)
  const [editTarget, setEditTarget] = useState(null);
  const [editForm, setEditForm] = useState({
    name: '',
    startDate: '',
    minPlayersPerTeam: 5,
    maxPlayersPerTeam: 10,
  });
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState('');

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deletingTournament, setDeletingTournament] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [acknowledgeTournamentCascade, setAcknowledgeTournamentCascade] = useState(false);

  function openEditTournamentModal(item) {
    setEditError('');
    setEditTarget(item);
    setEditForm({
      name: item.name || '',
      startDate: item.startDate ? String(item.startDate).slice(0, 10) : '',
      minPlayersPerTeam: item.minPlayersPerTeam ?? 5,
      maxPlayersPerTeam: item.maxPlayersPerTeam ?? 10,
    });
  }

  async function handleSaveTournamentEdit(event) {
    event.preventDefault();
    if (!editTarget || savingEdit) return;
    setEditError('');
    setSavingEdit(true);
    try {
      const payload = {
        name: editForm.name.trim(),
        startDate: editForm.startDate,
      };
      if (editTarget.status === 'REGISTRATION') {
        payload.minPlayersPerTeam = Number(editForm.minPlayersPerTeam);
        payload.maxPlayersPerTeam = Number(editForm.maxPlayersPerTeam);
      }
      const res = await updateTournament(editTarget.id, payload);
      if (res?.tournament) {
        setTournaments((prev) =>
          prev.map((t) =>
            t.id === editTarget.id
              ? { ...t, ...res.tournament, _count: t._count }
              : t
          )
        );
      }
      setEditTarget(null);
      toast.success(res?.message || 'Tournament updated successfully.');
      await loadTournaments();
    } catch (err) {
      const msg = err.message || 'Failed to update tournament.';
      setEditError(msg);
      toast.error(msg);
    } finally {
      setSavingEdit(false);
    }
  }

  function openDeleteTournamentModal(item) {
    setDeleteError('');
    setAcknowledgeTournamentCascade(false);
    setDeleteTarget(item);
  }

  async function handleConfirmDeleteTournament() {
    if (!deleteTarget || deletingTournament) return;
    setDeleteError('');
    setDeletingTournament(true);
    try {
      const teamsCount = deleteTarget._count?.teams ?? 0;
      const res = await deleteTournament(deleteTarget.id, {
        confirmCascade: teamsCount > 0 || acknowledgeTournamentCascade,
      });
      setTournaments((prev) => prev.filter((t) => t.id !== deleteTarget.id));
      if (createdTournament?.id === deleteTarget.id) {
        setCreatedTournament(null);
      }
      setDeleteTarget(null);
      toast.success(res?.message || 'Tournament deleted successfully.');
    } catch (err) {
      const msg = err.message || 'Failed to delete tournament.';
      setDeleteError(msg);
      toast.error(msg);
    } finally {
      setDeletingTournament(false);
    }
  }

  async function loadTournaments() {
    setListError('');
    setLoadingList(true);
    try {
      const data = await getTournaments();
      setTournaments(data?.tournaments || []);
    } catch (err) {
      setListError(err.message);
    } finally {
      setLoadingList(false);
    }
  }

  useEffect(() => {
    loadTournaments();
  }, []);

  async function handleCreateTournament(event) {
    event.preventDefault();
    if (creating) return;

    setFormError('');
    setCreatedTournament(null);
    setCreatedGroups([]);
    setGroupCreationWarning('');

    const trimmedName = form.name.trim();
    if (!trimmedName || trimmedName.length < 2) {
      setFormError('Tournament name must be at least 2 characters.');
      return;
    }

    const trimmedCampus = isSuperUser ? form.campus.trim() : (user.campus || '').trim();
    if (!trimmedCampus) {
      setFormError('Tournament campus is required.');
      return;
    }

    if (!['LIGA', 'GROUPS'].includes(form.format)) {
      setFormError('Format must be LIGA or GROUPS.');
      return;
    }

    if (!form.startDate) {
      setFormError('Start date is required.');
      return;
    }

    const parsedDate = new Date(form.startDate);
    if (Number.isNaN(parsedDate.getTime())) {
      setFormError('Please enter a valid start date.');
      return;
    }

    const teamCount = Number(form.teamCount);
    const minPlayersPerTeam = Number(form.minPlayersPerTeam);
    const maxPlayersPerTeam = Number(form.maxPlayersPerTeam);
    const leagueLegs = Number(form.leagueLegs);

    if (!Number.isInteger(teamCount) || teamCount < 2 || teamCount > 128) {
      setFormError('Team count must be an integer between 2 and 128.');
      return;
    }

    if (!Number.isInteger(minPlayersPerTeam) || minPlayersPerTeam < 1 || minPlayersPerTeam > 30) {
      setFormError('Minimum players per team must be an integer between 1 and 30.');
      return;
    }

    if (
      !Number.isInteger(maxPlayersPerTeam) ||
      maxPlayersPerTeam < minPlayersPerTeam ||
      maxPlayersPerTeam > 50
    ) {
      setFormError(
        `Maximum players per team must be an integer between ${minPlayersPerTeam} and 50.`
      );
      return;
    }

    if (!Number.isInteger(leagueLegs) || leagueLegs < 1 || leagueLegs > 2) {
      setFormError('League legs must be 1 or 2.');
      return;
    }

    const isGroups = form.format === 'GROUPS';
    const groupCount = isGroups ? Number(form.groupCount) : undefined;
    const qualifiersCount = isGroups ? Number(form.qualifiersCount) : undefined;
    const bracketLegs = isGroups ? Number(form.bracketLegs) : undefined;

    if (isGroups) {
      if (!Number.isInteger(groupCount) || groupCount < 2 || groupCount > teamCount) {
        setFormError('Group count must be an integer between 2 and the total team count.');
        return;
      }
      if (!Number.isInteger(qualifiersCount) || qualifiersCount < 1 || qualifiersCount > teamCount) {
        setFormError('Qualifiers count must be an integer between 1 and the total team count.');
        return;
      }
      if (!Number.isInteger(bracketLegs) || bracketLegs < 1 || bracketLegs > 2) {
        setFormError('Bracket legs must be 1 or 2.');
        return;
      }
    }

    setCreating(true);
    setCreatingStatus('Creating tournament...');
    try {
      const payload = {
        name: trimmedName,
        format: form.format,
        teamCount,
        minPlayersPerTeam,
        maxPlayersPerTeam,
        leagueLegs,
        startDate: form.startDate,
        ...(isSuperUser ? { campus: trimmedCampus } : {}),
        ...(isGroups ? { groupCount, qualifiersCount, bracketLegs } : {}),
      };

      const data = await createTournament(payload);
      const launched = data.tournament;
      const generatedGroups = [];

      if (launched && launched.format === 'GROUPS' && Number.isInteger(launched.groupCount) && launched.groupCount > 0) {
        const groupNames = buildAutoGroupNames(launched.groupCount);
        for (let idx = 0; idx < groupNames.length; idx += 1) {
          setCreatingStatus(`Creating ${groupNames[idx]} (${idx + 1}/${groupNames.length})...`);
          try {
            const gRes = await createGroup({
              name: groupNames[idx],
              tournamentId: launched.id,
            });
            if (gRes?.group) {
              generatedGroups.push(gRes.group);
            }
          } catch (groupErr) {
            setGroupCreationWarning(
              `Tournament was saved, but automatic group creation stopped after ${generatedGroups.length} of ${groupNames.length} groups (${groupErr.message}). Open the tournament Groups tab to generate the remaining groups.`
            );
            break;
          }
        }
      }

      setCreatedTournament(launched);
      setCreatedGroups(generatedGroups);
      setForm(getInitialTournament(user));
      setShowCreateForm(false);
      toast.success(`Tournament "${launched?.name || trimmedName}" created successfully.`);
      await loadTournaments();
    } catch (err) {
      setFormError(err.message);
      toast.error(err.message || 'Failed to create tournament.');
    } finally {
      setCreating(false);
      setCreatingStatus('');
    }
  }

  const visibleTournaments = tournaments.filter((item) => {
    const matchesFormat = formatFilter === 'ALL' || item.format === formatFilter;
    const matchesStatus = statusFilter === 'ALL' || item.status === statusFilter;
    return matchesFormat && matchesStatus;
  });

  const previewGroupCount = Number(form.groupCount);
  const previewMaxGroups = Number(form.teamCount) || 128;
  const previewGroupNames =
    form.format === 'GROUPS' &&
      Number.isInteger(previewGroupCount) &&
      previewGroupCount >= 2 &&
      previewGroupCount <= previewMaxGroups
      ? buildAutoGroupNames(previewGroupCount)
      : [];

  return (
    <div className="min-w-0 space-y-6">
      {/* Clean Page Header */}
      <section className="flex min-w-0 flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-4 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="min-w-0 space-y-1">
          <h2 className="text-xl font-bold tracking-tight text-[#213448] sm:text-2xl">
            {isSuperUser ? 'All Campus Competitions' : `${user.campus || 'Campus'} Competitions`}
          </h2>
          <p className="max-w-2xl text-sm text-[#547792]">
            {isSuperUser
              ? 'Manage football leagues and group competitions across all 1337 campuses.'
              : user.role === ROLES.BDS
                ? `Organize tournaments, clubs, groups, and match schedules for ${user.campus || 'your campus'}.`
                : `Explore ${user.campus || 'campus'} competitions, standings, squads, and fixtures.`}
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap gap-2">
          {canCreate && (
            <Button
              size="sm"
              className="!w-auto"
              onClick={() => setShowCreateForm((prev) => !prev)}
            >
              {showCreateForm ? 'Close Form' : '+ New Competition'}
            </Button>
          )}
          <Button
            size="sm"
            variant="outline"
            className="!w-auto"
            onClick={loadTournaments}
            disabled={loadingList}
          >
            {loadingList ? 'Syncing...' : 'Refresh'}
          </Button>
        </div>
      </section>

      {/* Created Tournament Confirmation */}
      {createdTournament && (
        <div
          role="status"
          className="space-y-3 rounded-2xl border border-[#94B4C1] bg-[#EAE0CF]/45 px-5 py-4 text-sm text-[#213448]"
        >
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div className="min-w-0">
              <p className="font-bold">
                Competition &ldquo;{createdTournament.name}&rdquo; launched in{' '}
                {createdTournament.status} status.
              </p>
              <p className="mt-0.5 text-xs text-[#547792]">
                {createdTournament.campus} ·{' '}
                {createdTournament.format === 'LIGA'
                  ? 'Single League (LIGA)'
                  : `Group-based (${createdTournament.groupCount || '—'} groups)`}{' '}
                · {createdTournament.teamCount} clubs
              </p>
            </div>
            <Link
              to={buildTournamentUrl(createdTournament, '', tournaments)}
              className="inline-flex min-h-[38px] shrink-0 items-center justify-center rounded-lg bg-[#213448] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#547792]"
            >
              {createdTournament.format === 'LIGA'
                ? 'Open League & Add Teams'
                : 'Enter Competition Hub'}{' '}
              &rarr;
            </Link>
          </div>

          {createdTournament.format === 'LIGA' && (
            <div className="rounded-xl border border-[#94B4C1]/50 bg-white/80 px-4 py-3 text-xs text-[#213448]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-extrabold">
                  Single League Ready · {createdTournament.name}
                </span>
                <span className="rounded-full bg-[#213448] px-2.5 py-0.5 text-[10px] font-bold text-[#EAE0CF]">
                  Team count: 0 / {createdTournament.teamCount}
                </span>
              </div>
              <p className="mt-1 text-[#547792]">
                Teams: No teams added yet. Open the league to add clubs directly — all created
                teams will appear automatically in the league and leaderboard.
              </p>
            </div>
          )}

          {createdTournament.format === 'GROUPS' && createdGroups.length > 0 && (
            <div className="rounded-xl border border-[#94B4C1]/50 bg-white/80 px-4 py-3 text-xs text-[#213448]">
              <p className="font-extrabold">
                {createdGroups.length} Group{createdGroups.length === 1 ? '' : 's'} Created
                Automatically:
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {createdGroups.map((group) => (
                  <span
                    key={group.id}
                    className="rounded-full border border-[#94B4C1]/60 bg-[#EAE0CF]/50 px-2.5 py-0.5 text-[11px] font-bold text-[#213448]"
                  >
                    {group.name}
                  </span>
                ))}
              </div>
            </div>
          )}

          {groupCreationWarning && (
            <div
              role="alert"
              className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900"
            >
              {groupCreationWarning}
            </div>
          )}
        </div>
      )}

      {/* Create Football Tournament Form (SUPER_USER & BDS only) */}
      {canCreate && showCreateForm && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:p-6 lg:p-7">
          <div className="mb-5 border-b border-slate-100 pb-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#547792]">
              Competition Setup
            </p>
            <h3 className="mt-0.5 text-lg font-extrabold tracking-tight text-[#213448]">
              Create Football Tournament
            </h3>
            <p className="mt-1 text-xs text-[#547792]">
              {isSuperUser
                ? 'Choose a league (LIGA) or group + knockout (GROUPS) competition for any 1337 campus.'
                : `Creates a new competition scoped to ${user.campus || 'your campus'}.`}
            </p>
          </div>

          {formError && (
            <div
              role="alert"
              className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              {formError}
            </div>
          )}

          <form onSubmit={handleCreateTournament} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Input
                id="name"
                label="Competition name"
                value={form.name}
                onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                placeholder="1337 Champions Cup"
                required
              />

              <div className="space-y-1.5">
                <label
                  htmlFor="campus"
                  className="block text-xs font-semibold tracking-wide text-[#213448]"
                >
                  Campus
                </label>
                {isSuperUser ? (
                  <select
                    id="campus"
                    name="campus"
                    value={form.campus}
                    onChange={(e) => setForm((prev) => ({ ...prev, campus: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#213448] focus:border-[#213448] focus:outline-none focus:ring-3 focus:ring-[#94B4C1]/35"
                  >
                    {CAMPUSES.map((campusName) => (
                      <option key={campusName} value={campusName}>
                        {campusName}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    id="campus"
                    name="campus"
                    type="text"
                    value={user.campus || ''}
                    disabled
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-[#547792]"
                  />
                )}
              </div>

              <div className="space-y-1.5 sm:col-span-2 lg:col-span-1">
                <label
                  htmlFor="format"
                  className="block text-xs font-semibold tracking-wide text-[#213448]"
                >
                  Competition Format
                </label>
                <select
                  id="format"
                  name="format"
                  value={form.format}
                  onChange={(e) => setForm((prev) => ({ ...prev, format: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#213448] focus:border-[#213448] focus:outline-none focus:ring-3 focus:ring-[#94B4C1]/35"
                >
                  <option value="LIGA">League — Single League Division (LIGA)</option>
                  <option value="GROUPS">Group-based — Multiple Groups + Knockout (GROUPS)</option>
                </select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <Input
                id="teamCount"
                label="Club count"
                type="number"
                min={2}
                max={128}
                value={form.teamCount}
                onChange={(e) => setForm((prev) => ({ ...prev, teamCount: e.target.value }))}
                required
              />
              <Input
                id="minPlayersPerTeam"
                label="Min players / club"
                type="number"
                min={1}
                max={30}
                value={form.minPlayersPerTeam}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, minPlayersPerTeam: e.target.value }))
                }
                required
              />
              <Input
                id="maxPlayersPerTeam"
                label="Max players / club"
                type="number"
                min={1}
                max={50}
                value={form.maxPlayersPerTeam}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, maxPlayersPerTeam: e.target.value }))
                }
                required
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                id="startDate"
                label="Kickoff date"
                type="date"
                value={form.startDate}
                onChange={(e) => setForm((prev) => ({ ...prev, startDate: e.target.value }))}
                required
              />
              <Input
                id="leagueLegs"
                label="League legs"
                type="number"
                min={1}
                max={2}
                value={form.leagueLegs}
                onChange={(e) => setForm((prev) => ({ ...prev, leagueLegs: e.target.value }))}
              />
            </div>

            {form.format === 'LIGA' && (
              <div className="rounded-xl border border-[#94B4C1]/60 bg-[#EAE0CF]/30 px-4 py-3 text-xs leading-relaxed text-[#213448]">
                <span className="font-bold">Single League Format:</span> All clubs created in this
                tournament automatically compete together in one league division. No groups are
                required — once saved, you can immediately register clubs.
              </div>
            )}

            {form.format === 'GROUPS' && (
              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <div className="grid gap-4 sm:grid-cols-3">
                  <Input
                    id="groupCount"
                    label="Group count"
                    type="number"
                    min={2}
                    max={Number(form.teamCount) || 128}
                    value={form.groupCount}
                    onChange={(e) => setForm((prev) => ({ ...prev, groupCount: e.target.value }))}
                    required
                  />
                  <Input
                    id="qualifiersCount"
                    label="Knockout qualifiers"
                    type="number"
                    min={1}
                    max={Number(form.teamCount) || 128}
                    value={form.qualifiersCount}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, qualifiersCount: e.target.value }))
                    }
                    required
                  />
                  <Input
                    id="bracketLegs"
                    label="Bracket legs (1 = Cup, 2 = Champions)"
                    type="number"
                    min={1}
                    max={2}
                    value={form.bracketLegs}
                    onChange={(e) => setForm((prev) => ({ ...prev, bracketLegs: e.target.value }))}
                  />
                </div>

                {previewGroupNames.length > 0 && (
                  <div className="rounded-lg border border-[#94B4C1]/50 bg-white px-3.5 py-2.5 text-xs text-[#213448]">
                    <span className="font-bold">
                      {previewGroupNames.length} groups will be created automatically:
                    </span>{' '}
                    <span className="text-[#547792]">
                      {previewGroupNames.slice(0, 8).join(', ')}
                      {previewGroupNames.length > 8
                        ? `, ... (+${previewGroupNames.length - 8} more)`
                        : ''}
                    </span>
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-wrap gap-3 pt-2">
              <div className="w-full sm:w-56">
                <Button type="submit" loading={creating}>
                  {creating ? creatingStatus || 'Creating...' : 'Launch Competition'}
                </Button>
              </div>
              <div className="w-full sm:w-32">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowCreateForm(false)}
                >
                  Cancel
                </Button>
              </div>
            </div>
          </form>
        </section>
      )}

      {/* Format Filter Pills + Tournament Grid */}
      <div className="min-w-0 space-y-4">
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {[
              { id: 'ALL', label: `All (${tournaments.length})` },
              {
                id: 'LIGA',
                label: `Leagues (${tournaments.filter((t) => t.format === 'LIGA').length})`,
              },
              {
                id: 'GROUPS',
                label: `Group Cups (${tournaments.filter((t) => t.format === 'GROUPS').length})`,
              },
            ].map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setFormatFilter(pill.id)}
                className={`min-h-[36px] rounded-full px-3.5 py-1.5 text-xs font-bold transition ${formatFilter === pill.id
                  ? 'bg-[#213448] text-[#EAE0CF]'
                  : 'border border-slate-200 bg-white text-[#547792] hover:border-[#94B4C1] hover:text-[#213448]'
                  }`}
              >
                {pill.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'ALL', label: 'All Stages' },
              { id: 'REGISTRATION', label: 'Registration' },
              { id: 'READY_TO_START', label: 'Ready to Start' },
              { id: 'ONGOING', label: 'In Progress' },
              { id: 'COMPLETED', label: 'Completed' },
            ].map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setStatusFilter(pill.id)}
                className={`min-h-[32px] rounded-full px-3 py-1 text-[11px] font-bold transition ${statusFilter === pill.id
                  ? 'bg-[#547792] text-white'
                  : 'border border-slate-200 bg-white text-[#547792] hover:border-[#94B4C1] hover:text-[#213448]'
                  }`}
              >
                {pill.label}
              </button>
            ))}
          </div>
        </div>

        {listError && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {listError}
          </div>
        )}

        {loadingList ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-[#547792]">
            Loading competitions...
          </div>
        ) : visibleTournaments.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-[#547792]">
            {canCreate
              ? 'No competitions found. Click "+ New Competition" above to launch one.'
              : 'No active football competitions are currently available for your campus.'}
          </div>
        ) : (
          <div className="grid min-w-0 gap-4 md:grid-cols-2">
            {visibleTournaments.map((item) => {
              const theme = getTournamentTheme(item);
              const statusInfo = getStatusBadgeStyle(item.status);
              const season = deriveSeasonLabel(item.startDate);
              const dbTeams = item._count?.teams ?? 0;
              const canManageItem = canManageTournamentForUser(user, item);
              const itemHref = buildTournamentUrl(item, '', tournaments);

              return (
                <article
                  key={item.id}
                  data-testid={`tournament-card-${item.id}`}
                  className="group flex min-w-0 w-full flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 transition-colors hover:border-[#94B4C1] sm:p-5"
                >
                  <div className="flex min-w-0 flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
                    <Link
                      to={itemHref}
                      className="flex min-w-0 flex-1 items-start gap-3"
                    >
                      <div className="shrink-0 rounded-xl bg-[#213448] p-1">
                        <CompetitionCrest themeId={theme.id} className="h-9 w-9" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className="break-words [overflow-wrap:anywhere] text-base font-bold leading-snug tracking-tight text-[#213448] group-hover:text-[#547792]">
                          {item.name}
                        </h3>
                        <p className="mt-1 break-words text-xs leading-relaxed text-[#547792]">
                          {item.campus} · {formatCompetitionDate(item.startDate)}
                          {season ? ` · ${season}` : ''}
                        </p>
                      </div>
                    </Link>

                    <span
                      className={`w-fit shrink-0 self-start rounded-full border px-2.5 py-0.5 text-[11px] font-semibold sm:self-auto ${statusInfo.lightClasses}`}
                    >
                      {statusInfo.label}
                    </span>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3.5 text-xs text-[#547792]">
                    <span className="min-w-0 leading-relaxed">
                      <strong className="font-semibold text-[#213448]">
                        {dbTeams}/{item.teamCount}
                      </strong>{' '}
                      clubs · {item.minPlayersPerTeam}–{item.maxPlayersPerTeam} players ·{' '}
                      {item.format === 'GROUPS'
                        ? `${item.groupCount || '—'} Groups (Top ${item.qualifiersCount})`
                        : `League (${item.leagueLegs} leg${item.leagueLegs > 1 ? 's' : ''})`}
                    </span>

                    <div className="flex shrink-0 flex-wrap items-center gap-2.5">
                      {canManageItem && (
                        <>
                          <button
                            type="button"
                            data-testid={`edit-tournament-btn-${item.id}`}
                            onClick={() => openEditTournamentModal(item)}
                            className="cursor-pointer font-semibold text-[#547792] transition-colors hover:text-[#213448]"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            data-testid={`delete-tournament-btn-${item.id}`}
                            onClick={() => openDeleteTournamentModal(item)}
                            className="cursor-pointer font-semibold text-red-600 transition-colors hover:text-red-700"
                          >
                            Delete
                          </button>
                        </>
                      )}
                      <Link
                        to={itemHref}
                        className="font-semibold text-[#213448] transition-transform group-hover:translate-x-0.5"
                      >
                        Open &rarr;
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Edit Tournament Modal */}
      {editTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-tournament-title"
          data-testid="edit-tournament-modal"
          onClick={() => !savingEdit && setEditTarget(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#213448]/65 p-3 backdrop-blur-[2px] sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
          >
            <div className="bg-gradient-to-r from-[#213448] to-[#547792] px-5 py-4 text-white">
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#EAE0CF]/80">
                Edit Competition ({editTarget.campus})
              </p>
              <h3 id="edit-tournament-title" className="mt-0.5 text-base font-extrabold">
                {editTarget.name}
              </h3>
            </div>

            <form onSubmit={handleSaveTournamentEdit} className="space-y-4 p-5">
              {editError && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
                >
                  {editError}
                </div>
              )}

              <Input
                id="edit-tournament-name"
                label="Competition name"
                value={editForm.name}
                onChange={(e) => setEditForm((p) => ({ ...p, name: e.target.value }))}
                required
              />

              <Input
                id="edit-tournament-start"
                label="Kickoff date"
                type="date"
                value={editForm.startDate}
                onChange={(e) => setEditForm((p) => ({ ...p, startDate: e.target.value }))}
                required
              />

              {editTarget.status === 'REGISTRATION' && (
                <div className="grid grid-cols-2 gap-3">
                  <Input
                    id="edit-tournament-min-players"
                    label="Min players / club"
                    type="number"
                    min={1}
                    max={30}
                    value={editForm.minPlayersPerTeam}
                    onChange={(e) =>
                      setEditForm((p) => ({ ...p, minPlayersPerTeam: e.target.value }))
                    }
                    required
                  />
                  <Input
                    id="edit-tournament-max-players"
                    label="Max players / club"
                    type="number"
                    min={1}
                    max={50}
                    value={editForm.maxPlayersPerTeam}
                    onChange={(e) =>
                      setEditForm((p) => ({ ...p, maxPlayersPerTeam: e.target.value }))
                    }
                    required
                  />
                </div>
              )}

              <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-3 sm:flex-row sm:justify-end">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="sm:!w-auto"
                  disabled={savingEdit}
                  onClick={() => setEditTarget(null)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  className="sm:!w-auto"
                  loading={savingEdit}
                  data-testid="save-edit-tournament-btn"
                >
                  {savingEdit ? 'Saving...' : 'Save Changes'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Tournament Confirmation Modal */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-tournament-title"
          data-testid="delete-tournament-modal"
          onClick={() => !deletingTournament && setDeleteTarget(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#213448]/65 p-3 backdrop-blur-[2px] sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
          >
            <div className="bg-gradient-to-r from-[#213448] to-[#547792] px-5 py-4 text-white">
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#EAE0CF]/80">
                Permanent Competition Deletion
              </p>
              <h3 id="delete-tournament-title" className="mt-0.5 text-base font-extrabold">
                Delete {deleteTarget.name}?
              </h3>
            </div>

            <div className="space-y-4 p-5">
              <div className="rounded-xl border border-red-200 bg-red-50/90 px-4 py-3 text-xs leading-relaxed text-red-900">
                <p className="font-bold">This action cannot be undone.</p>
                <p className="mt-1">
                  Deleting <strong>{deleteTarget.name}</strong> ({deleteTarget.campus}) permanently
                  removes this competition, its {deleteTarget._count?.teams ?? 0} registered
                  club(s), groups, fixtures, and market sessions. Player accounts remain untouched.
                </p>
              </div>

              {(deleteTarget._count?.teams ?? 0) > 0 && (
                <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs font-semibold text-amber-950">
                  <input
                    type="checkbox"
                    checked={acknowledgeTournamentCascade}
                    onChange={(e) => setAcknowledgeTournamentCascade(e.target.checked)}
                    data-testid="confirm-delete-tournament-checkbox"
                    className="mt-0.5 h-4 w-4 rounded border-amber-400 text-red-600 focus:ring-red-600"
                  />
                  <span>
                    I understand this tournament has {deleteTarget._count?.teams} club(s) and
                    confirm permanent removal.
                  </span>
                </label>
              )}

              {deleteError && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
                >
                  {deleteError}
                </div>
              )}

              <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-3 sm:flex-row sm:justify-end">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="sm:!w-auto"
                  disabled={deletingTournament}
                  onClick={() => setDeleteTarget(null)}
                >
                  Cancel
                </Button>
                <button
                  type="button"
                  disabled={
                    deletingTournament ||
                    ((deleteTarget._count?.teams ?? 0) > 0 && !acknowledgeTournamentCascade)
                  }
                  data-testid="confirm-delete-tournament-btn"
                  onClick={handleConfirmDeleteTournament}
                  className="inline-flex min-h-[38px] cursor-pointer items-center justify-center rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {deletingTournament ? 'Deleting...' : 'Delete Tournament'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
