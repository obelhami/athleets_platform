import { useEffect, useMemo, useState } from 'react';
import { Button } from '../Button';
import {
  calculateExpectedFixtures,
  getMatchDisplayStatus,
} from '../../utils/matchSchedule';
import { getKnockoutStageLabel, KNOCKOUT_ROUNDS } from '../../utils/knockoutBracket';
import { MatchCard } from './MatchCard';

function groupMatchesByRound(matchList) {
  const byRound = new Map();
  for (const m of matchList) {
    const r = Number(m.roundNumber) || 1;
    if (!byRound.has(r)) byRound.set(r, []);
    byRound.get(r).push(m);
  }
  return Array.from(byRound.entries()).sort((a, b) => a[0] - b[0]);
}

export function MatchesTab({
  tournament,
  theme,
  teams = [],
  groups = [],
  matches = [],
  loadingMatches = false,
  matchesError = '',
  onRetryMatches,
  canManageMatches = false,
  generatingFixtures = false,
  generateError = '',
  generateSuccess = '',
  onGenerateFixtures,
  onSaveMatchSchedule,
}) {
  const isLeague = tournament.format === 'LIGA';
  const [selectedLegs, setSelectedLegs] = useState(tournament.leagueLegs === 2 ? 2 : 1);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [legFilter, setLegFilter] = useState('ALL');
  const [groupFilter, setGroupFilter] = useState('ALL');
  const [confirmRegenerate, setConfirmRegenerate] = useState(false);

  useEffect(() => {
    setSelectedLegs(tournament.leagueLegs === 2 ? 2 : 1);
    setConfirmRegenerate(false);
    setStatusFilter('ALL');
    setLegFilter('ALL');
    setGroupFilter('ALL');
  }, [tournament.id, tournament.leagueLegs]);

  const targetStage = isLeague ? 'LIGA' : 'GROUP';
  const generatedStageMatches = useMemo(
    () => matches.filter((m) => m.stage === targetStage),
    [matches, targetStage]
  );

  const hasStartedOrFinishedStageMatches = useMemo(
    () =>
      generatedStageMatches.some((m) => {
        const s = getMatchDisplayStatus(m);
        return s === 'LIVE' || s === 'FINISHED';
      }),
    [generatedStageMatches]
  );

  const counts = useMemo(() => {
    let unscheduled = 0;
    let scheduled = 0;
    let live = 0;
    let finished = 0;
    let cancelled = 0;
    for (const m of matches) {
      const s = getMatchDisplayStatus(m);
      if (s === 'UNSCHEDULED') unscheduled += 1;
      else if (s === 'SCHEDULED') scheduled += 1;
      else if (s === 'LIVE') live += 1;
      else if (s === 'FINISHED') finished += 1;
      else if (s === 'CANCELLED') cancelled += 1;
    }
    return { total: matches.length, unscheduled, scheduled, live, finished, cancelled };
  }, [matches]);

  const hasSecondLeg = useMemo(
    () => matches.some((m) => Number(m.legNumber) === 2),
    [matches]
  );

  const expectedPreview = useMemo(
    () => calculateExpectedFixtures(tournament, teams, groups, selectedLegs),
    [tournament, teams, groups, selectedLegs]
  );

  const filteredMatches = useMemo(() => {
    return matches.filter((m) => {
      const s = getMatchDisplayStatus(m);
      if (statusFilter !== 'ALL' && s !== statusFilter) return false;
      if (legFilter !== 'ALL' && String(m.legNumber || 1) !== legFilter) return false;
      if (!isLeague && groupFilter === 'KNOCKOUT') {
        if (m.groupId || m.stage === 'GROUP') return false;
      } else if (!isLeague && groupFilter !== 'ALL' && m.groupId !== groupFilter) {
        return false;
      }
      return true;
    });
  }, [matches, statusFilter, legFilter, groupFilter, isLeague]);

  // For LIGA: separate by Leg 1 / Leg 2, then by Round
  const leagueSections = useMemo(() => {
    if (!isLeague) return [];
    const byLeg = new Map();
    for (const m of filteredMatches) {
      const leg = Number(m.legNumber) || 1;
      if (!byLeg.has(leg)) byLeg.set(leg, []);
      byLeg.get(leg).push(m);
    }
    return Array.from(byLeg.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([legNumber, legMatches]) => ({
        legNumber,
        label: legNumber === 1 ? 'First Leg (Leg 1)' : `Second Leg (Leg ${legNumber})`,
        rounds: groupMatchesByRound(legMatches),
        total: legMatches.length,
      }));
  }, [isLeague, filteredMatches]);

  // For GROUPS: strictly group fixtures by their respective Group (never mix groups!)
  const groupSections = useMemo(() => {
    if (isLeague) return { grouped: [], otherStage: [] };
    const map = new Map();

    // Initialize known tournament groups in canonical order so empty/filtered order stays stable
    for (const g of groups) {
      map.set(g.id, { id: g.id, name: g.name, matches: [] });
    }

    const otherStage = [];
    for (const m of filteredMatches) {
      if (m.groupId) {
        if (!map.has(m.groupId)) {
          map.set(m.groupId, {
            id: m.groupId,
            name: m.group?.name || 'Group',
            matches: [],
          });
        }
        map.get(m.groupId).matches.push(m);
      } else {
        otherStage.push(m);
      }
    }

    const grouped = Array.from(map.values())
      .filter((section) => section.matches.length > 0)
      .map((section) => ({
        ...section,
        rounds: groupMatchesByRound(section.matches),
      }));

    const stageOrder = new Map(KNOCKOUT_ROUNDS.map((r, idx) => [r.stage, idx]));
    const knockoutByStage = new Map();
    for (const m of otherStage) {
      const st = m.stage || 'PLAYOFF';
      if (!knockoutByStage.has(st)) knockoutByStage.set(st, []);
      knockoutByStage.get(st).push(m);
    }
    const knockoutStages = Array.from(knockoutByStage.entries())
      .sort((a, b) => (stageOrder.get(a[0]) ?? 99) - (stageOrder.get(b[0]) ?? 99))
      .map(([stage, stageMatches]) => ({
        stage,
        label: getKnockoutStageLabel(stage),
        matches: stageMatches,
      }));

    return { grouped, otherStage, knockoutStages };
  }, [isLeague, groups, filteredMatches]);

  const knockoutTotalCount = useMemo(
    () => (isLeague ? 0 : matches.filter((m) => !m.groupId && m.stage !== 'GROUP').length),
    [isLeague, matches]
  );

  const availableGroupTabs = useMemo(() => {
    if (isLeague) return [];
    const seen = new Map();
    for (const g of groups) {
      seen.set(g.id, { id: g.id, name: g.name, count: 0 });
    }
    for (const m of matches) {
      if (m.groupId) {
        if (!seen.has(m.groupId)) {
          seen.set(m.groupId, { id: m.groupId, name: m.group?.name || 'Group', count: 0 });
        }
        seen.get(m.groupId).count += 1;
      }
    }
    return Array.from(seen.values()).filter((item) => item.count > 0);
  }, [isLeague, groups, matches]);

  async function handleGenerateClick(regenerate = false) {
    if (!onGenerateFixtures || generatingFixtures) return;
    await onGenerateFixtures({ leagueLegs: selectedLegs, regenerate });
    setConfirmRegenerate(false);
  }

  return (
    <div className="space-y-6">
      {/* Match Center Header + KPI Summary */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
        <div className="flex flex-col gap-4 border-b border-slate-100 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#547792]">
              Official Match Center · {isLeague ? 'Single League' : 'Group Stage'}
            </p>
            <h3 className="mt-0.5 text-lg font-extrabold tracking-tight text-[#213448]">
              Fixtures &amp; Scheduling ({counts.total})
            </h3>
            <p className="mt-0.5 text-xs text-[#547792]">
              {canManageMatches
                ? 'Generate official round-robin fixtures first, then explicitly set the date and kickoff time for each match.'
                : 'View all official fixtures and scheduled kickoff dates for this competition.'}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-1.5 sm:shrink-0 sm:gap-2">
            <div className="min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-2 py-2 text-center sm:px-3">
              <p className="truncate text-[9px] font-bold uppercase tracking-wider text-[#547792] sm:text-[10px]">
                Total
              </p>
              <p className="text-sm font-extrabold text-[#213448] sm:text-base">{counts.total}</p>
            </div>
            <div className="min-w-0 rounded-xl border border-[#94B4C1]/60 bg-[#EAE0CF]/40 px-2 py-2 text-center sm:px-3">
              <p className="truncate text-[9px] font-bold uppercase tracking-wider text-[#213448] sm:text-[10px]">
                Scheduled
              </p>
              <p className="text-sm font-extrabold text-[#213448] sm:text-base">{counts.scheduled}</p>
            </div>
            <div className="min-w-0 rounded-xl border border-amber-200 bg-amber-50 px-2 py-2 text-center sm:px-3">
              <p className="truncate text-[9px] font-bold uppercase tracking-wider text-amber-800 sm:text-[10px]">
                Pending
              </p>
              <p className="text-sm font-extrabold text-amber-900 sm:text-base">{counts.unscheduled}</p>
            </div>
          </div>
        </div>

        {/* Organizer Fixture Generation Control Panel (BDS / SUPER_USER only) */}
        {canManageMatches && (
          <div className="bg-slate-50/60 p-5">
            {generateError && (
              <div
                role="alert"
                className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700"
              >
                {generateError}
              </div>
            )}
            {generateSuccess && (
              <div
                role="status"
                className="mb-4 rounded-xl border border-[#94B4C1] bg-[#EAE0CF]/45 px-4 py-3 text-xs font-semibold text-[#213448]"
              >
                {generateSuccess}
              </div>
            )}

            {generatedStageMatches.length === 0 ? (
              <div className="space-y-4">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                  <div className="min-w-0 flex-1 space-y-2">
                    <label
                      htmlFor="fixture-legs-select"
                      className="block text-xs font-bold uppercase tracking-wider text-[#213448]"
                    >
                      {isLeague ? 'League Legs Configuration' : 'Group-Stage Legs Configuration'}
                    </label>
                    <div className="grid max-w-md grid-cols-1 gap-2 sm:grid-cols-2">
                      {[
                        {
                          value: 1,
                          title: 'Single-Leg (1 Leg)',
                          desc: 'Each pair plays once',
                        },
                        {
                          value: 2,
                          title: 'Two-Leg (Home & Away)',
                          desc: 'Each pair plays twice, reversed',
                        },
                      ].map((opt) => {
                        const active = selectedLegs === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => setSelectedLegs(opt.value)}
                            className={`rounded-xl border px-3.5 py-2.5 text-left transition ${
                              active
                                ? 'border-[#213448] bg-[#213448] text-white shadow-xs'
                                : 'border-slate-300 bg-white text-[#213448] hover:border-[#547792]'
                            }`}
                          >
                            <p className="text-xs font-extrabold">{opt.title}</p>
                            <p
                              className={`mt-0.5 text-[11px] ${
                                active ? 'text-[#EAE0CF]' : 'text-[#547792]'
                              }`}
                            >
                              {opt.desc}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="w-full lg:w-auto">
                    <Button
                      type="button"
                      loading={generatingFixtures}
                      disabled={!expectedPreview.ready || generatingFixtures}
                      onClick={() => handleGenerateClick(false)}
                      className="lg:!w-auto lg:px-6"
                    >
                      {generatingFixtures ? 'Generating Fixtures...' : 'Generate Fixtures'}
                    </Button>
                  </div>
                </div>

                {/* Live Real-Team Fixture Calculation Preview */}
                {expectedPreview.ready ? (
                  <div className="rounded-xl border border-[#94B4C1]/60 bg-white px-4 py-3 text-xs leading-relaxed text-[#213448]">
                    <span className="font-bold">Fixture Preview:</span>{' '}
                    {isLeague ? (
                      <>
                        {expectedPreview.teamCount} clubs in this single league will generate{' '}
                        <strong>{expectedPreview.totalMatches}</strong>{' '}
                        {selectedLegs === 2 ? 'two-leg' : 'single-leg'} fixture
                        {expectedPreview.totalMatches === 1 ? '' : 's'} across{' '}
                        <strong>{expectedPreview.totalRounds}</strong> round
                        {expectedPreview.totalRounds === 1 ? '' : 's'}
                        {expectedPreview.hasBye
                          ? ' (odd team count handled automatically with 1 bye per round — no fake teams created).'
                          : '.'}
                      </>
                    ) : (
                      <>
                        {expectedPreview.groupSummaries.length} groups (
                        {expectedPreview.groupSummaries
                          .map((g) => `${g.name}: ${g.teamCount} clubs → ${g.matchesCount} matches`)
                          .join(' · ')}
                        ) will generate <strong>{expectedPreview.totalMatches}</strong>{' '}
                        group-stage fixture{expectedPreview.totalMatches === 1 ? '' : 's'} with zero
                        cross-group pairings
                        {expectedPreview.hasBye ? ' (odd group sizes handled with byes).' : '.'}
                      </>
                    )}{' '}
                    Every match starts <strong>Unscheduled</strong> until you assign its date and
                    time.
                  </div>
                ) : (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900">
                    {expectedPreview.reason}
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="text-xs text-[#213448]">
                    <p className="font-extrabold">
                      {generatedStageMatches.length} official{' '}
                      {isLeague ? 'league' : 'group-stage'} fixture
                      {generatedStageMatches.length === 1 ? '' : 's'} active (
                      {tournament.leagueLegs === 2 ? 'Two-Leg' : 'Single-Leg'}).
                    </p>
                    <p className="mt-0.5 text-[#547792]">
                      Duplicate generation is disabled to protect existing schedules. Schedule or
                      reschedule any match directly on its card below.
                    </p>
                  </div>

                  {!hasStartedOrFinishedStageMatches && !confirmRegenerate && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="!w-auto shrink-0"
                      onClick={() => setConfirmRegenerate(true)}
                    >
                      Regenerate Fixtures...
                    </Button>
                  )}
                </div>

                {confirmRegenerate && !hasStartedOrFinishedStageMatches && (
                  <div className="space-y-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950">
                    <p className="font-bold">
                      Explicit Regeneration Confirmation: This replaces all{' '}
                      {generatedStageMatches.length} unplayed {isLeague ? 'league' : 'group-stage'}{' '}
                      fixtures (clearing their current dates/times) and generates a fresh unscheduled
                      fixture list.
                    </p>

                    <div className="flex flex-wrap items-center gap-3">
                      <label className="font-semibold text-[#213448]">
                        Legs:
                        <select
                          value={selectedLegs}
                          onChange={(e) => setSelectedLegs(Number(e.target.value))}
                          className="ml-2 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-[#213448]"
                        >
                          <option value={1}>Single-Leg (1 Leg)</option>
                          <option value={2}>Two-Leg (Home &amp; Away)</option>
                        </select>
                      </label>

                      <Button
                        type="button"
                        size="sm"
                        loading={generatingFixtures}
                        disabled={!expectedPreview.ready || generatingFixtures}
                        onClick={() => handleGenerateClick(true)}
                        className="!w-auto"
                      >
                        Confirm Regenerate
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={generatingFixtures}
                        onClick={() => setConfirmRegenerate(false)}
                        className="!w-auto"
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Filter Bar (Status + Legs / Groups navigation) */}
      {matches.length > 0 && (
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {[
                { id: 'ALL', label: `All (${counts.total})` },
                { id: 'UNSCHEDULED', label: `Unscheduled (${counts.unscheduled})` },
                { id: 'SCHEDULED', label: `Scheduled (${counts.scheduled})` },
                ...(counts.live > 0 ? [{ id: 'LIVE', label: `Live (${counts.live})` }] : []),
                ...(counts.finished > 0
                  ? [{ id: 'FINISHED', label: `Completed (${counts.finished})` }]
                  : []),
                ...(counts.cancelled > 0
                  ? [{ id: 'CANCELLED', label: `Cancelled (${counts.cancelled})` }]
                  : []),
              ].map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setStatusFilter(pill.id)}
                  className={`min-h-[34px] rounded-full px-3 py-1 text-xs font-bold transition ${
                    statusFilter === pill.id
                      ? 'bg-[#213448] text-[#EAE0CF]'
                      : 'border border-slate-200 bg-slate-50 text-[#547792] hover:border-[#94B4C1] hover:text-[#213448]'
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>

            {hasSecondLeg && (
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'ALL', label: 'All Legs' },
                  { id: '1', label: 'First Leg' },
                  { id: '2', label: 'Second Leg' },
                ].map((pill) => (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setLegFilter(pill.id)}
                    className={`min-h-[34px] rounded-full px-3 py-1 text-xs font-bold transition ${
                      legFilter === pill.id
                        ? 'bg-[#547792] text-white'
                        : 'border border-slate-200 bg-white text-[#547792] hover:text-[#213448]'
                    }`}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {!isLeague && (availableGroupTabs.length > 1 || knockoutTotalCount > 0) && (
            <div className="flex items-center gap-1.5 overflow-x-auto border-t border-slate-100 pt-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <button
                type="button"
                onClick={() => setGroupFilter('ALL')}
                className={`min-h-[34px] shrink-0 rounded-lg px-3 py-1 text-xs font-bold transition ${
                  groupFilter === 'ALL'
                    ? 'bg-[#213448] text-[#EAE0CF]'
                    : 'border border-slate-200 bg-slate-50 text-[#547792] hover:text-[#213448]'
                }`}
              >
                All Stages
              </button>
              {knockoutTotalCount > 0 && (
                <button
                  type="button"
                  data-testid="matches-filter-knockout"
                  onClick={() => setGroupFilter('KNOCKOUT')}
                  className={`min-h-[34px] shrink-0 rounded-lg px-3 py-1 text-xs font-bold transition ${
                    groupFilter === 'KNOCKOUT'
                      ? 'bg-[#213448] text-[#EAE0CF]'
                      : 'border border-[#94B4C1]/60 bg-[#EAE0CF]/40 text-[#213448] hover:bg-[#EAE0CF]/70'
                  }`}
                >
                  Knockout Stage ({knockoutTotalCount})
                </button>
              )}
              {availableGroupTabs.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setGroupFilter(g.id)}
                  className={`min-h-[34px] shrink-0 rounded-lg px-3 py-1 text-xs font-bold transition ${
                    groupFilter === g.id
                      ? 'bg-[#213448] text-[#EAE0CF]'
                      : 'border border-slate-200 bg-slate-50 text-[#547792] hover:text-[#213448]'
                  }`}
                >
                  {g.name} ({g.count})
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Loading / Error / Empty / Fixtures Display */}
      {loadingMatches ? (
        <div className="flex items-center justify-center gap-2.5 rounded-2xl border border-slate-200 bg-white p-8 text-sm font-semibold text-[#547792]">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#94B4C1] border-t-[#213448]" />
          Loading tournament fixtures...
        </div>
      ) : matchesError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700"
        >
          <span>{matchesError}</span>
          {onRetryMatches && (
            <button
              type="button"
              onClick={onRetryMatches}
              className="text-xs font-bold underline hover:text-red-900"
            >
              Retry
            </button>
          )}
        </div>
      ) : matches.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <p className="text-sm font-bold text-[#213448]">No fixtures generated yet</p>
          <p className="mx-auto mt-1.5 max-w-lg text-xs leading-relaxed text-[#547792]">
            {canManageMatches
              ? `Use the Generate Fixtures button above once your ${isLeague ? 'league clubs' : 'group assignments'} are ready. Every generated match will appear here ready for individual scheduling.`
              : 'Official fixtures will appear here once the tournament organizer generates the match list.'}
          </p>
        </div>
      ) : filteredMatches.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-[#547792]">
          No matches match the current filter.
        </div>
      ) : isLeague ? (
        /* LEAGUE VIEW: Organized cleanly by Leg (Leg 1 / Leg 2) and Round */
        <div className="space-y-6">
          {leagueSections.map((legSection) => (
            <section key={legSection.legNumber} className="space-y-4">
              {(hasSecondLeg || leagueSections.length > 1) && (
                <div className="flex items-center justify-between rounded-xl border border-[#94B4C1]/50 bg-[#213448] px-4 py-2.5 text-white">
                  <h4 className="text-sm font-extrabold tracking-tight">{legSection.label}</h4>
                  <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-bold text-[#EAE0CF]">
                    {legSection.total} {legSection.total === 1 ? 'Match' : 'Matches'}
                  </span>
                </div>
              )}

              {legSection.rounds.map(([roundNum, roundMatches]) => (
                <div key={`${legSection.legNumber}-r${roundNum}`} className="space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-1.5">
                    <h5 className="text-xs font-extrabold uppercase tracking-wider text-[#213448]">
                      Round {roundNum}
                      {hasSecondLeg ? ` · Leg ${legSection.legNumber}` : ''}
                    </h5>
                    <span className="text-[11px] font-semibold text-[#547792]">
                      {roundMatches.length} {roundMatches.length === 1 ? 'fixture' : 'fixtures'}
                    </span>
                  </div>
                  <div className="grid gap-4 xl:grid-cols-2">
                    {roundMatches.map((match) => (
                      <MatchCard
                        key={match.id}
                        match={match}
                        theme={theme}
                        isLeague
                        canSchedule={canManageMatches}
                        onSaveSchedule={onSaveMatchSchedule}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </section>
          ))}
        </div>
      ) : (
        /* GROUP-BASED VIEW: Fixtures strictly separated under their respective Groups & Rounds */
        <div className="space-y-6">
          {groupSections.grouped.map((groupSection) => (
            <section
              key={groupSection.id}
              className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs"
            >
              <div
                className={`flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 text-white ${theme.groupHeaderBg}`}
              >
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[#94B4C1]">
                    Group Stage Fixtures
                  </p>
                  <h4 className="mt-0.5 text-base font-extrabold tracking-tight">
                    {groupSection.name}
                  </h4>
                </div>
                <span className="rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-[11px] font-bold text-[#EAE0CF]">
                  {groupSection.matches.length}{' '}
                  {groupSection.matches.length === 1 ? 'Match' : 'Matches'}
                </span>
              </div>

              <div className="space-y-5 p-4 sm:p-5">
                {groupSection.rounds.map(([roundNum, roundMatches]) => (
                  <div key={`${groupSection.id}-r${roundNum}`} className="space-y-3">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                      <h5 className="text-xs font-extrabold uppercase tracking-wider text-[#213448]">
                        {groupSection.name} · Round {roundNum}
                      </h5>
                      <span className="text-[11px] font-semibold text-[#547792]">
                        {roundMatches.length} {roundMatches.length === 1 ? 'fixture' : 'fixtures'}
                      </span>
                    </div>
                    <div className="grid gap-4 xl:grid-cols-2">
                      {roundMatches.map((match) => (
                        <MatchCard
                          key={match.id}
                          match={match}
                          theme={theme}
                          isLeague={false}
                          canSchedule={canManageMatches}
                          onSaveSchedule={onSaveMatchSchedule}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}

          {groupSections.knockoutStages.length > 0 && (
            <section
              data-testid="matches-knockout-section"
              className="overflow-hidden rounded-2xl border border-[#213448]/20 bg-white shadow-2xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 bg-gradient-to-r from-[#152436] via-[#213448] to-[#2c4660] px-5 py-3.5 text-white">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[#EAE0CF]">
                    Knockout Stage Fixtures
                  </p>
                  <h4 className="mt-0.5 text-base font-extrabold tracking-tight">
                    Elimination Rounds
                  </h4>
                </div>
                <span className="rounded-full border border-[#EAE0CF]/40 bg-[#EAE0CF]/15 px-2.5 py-0.5 text-[11px] font-bold text-[#EAE0CF]">
                  {groupSections.otherStage.length}{' '}
                  {groupSections.otherStage.length === 1 ? 'Match' : 'Matches'}
                </span>
              </div>

              <div className="space-y-5 p-4 sm:p-5">
                {groupSections.knockoutStages.map((stageGroup) => (
                  <div key={stageGroup.stage} className="space-y-3">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                      <h5 className="text-xs font-extrabold uppercase tracking-wider text-[#213448]">
                        {stageGroup.label}
                      </h5>
                      <span className="text-[11px] font-semibold text-[#547792]">
                        {stageGroup.matches.length}{' '}
                        {stageGroup.matches.length === 1 ? 'fixture' : 'fixtures'}
                      </span>
                    </div>
                    <div className="grid gap-4 xl:grid-cols-2">
                      {stageGroup.matches.map((match) => (
                        <MatchCard
                          key={match.id}
                          match={match}
                          theme={theme}
                          isLeague={false}
                          canSchedule={canManageMatches}
                          onSaveSchedule={onSaveMatchSchedule}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
