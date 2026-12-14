import { useEffect, useMemo, useState } from 'react';
import { getMatchDisplayStatus } from '../../utils/matchSchedule';
import {
  filterTournamentMatches,
  getMatchStageLabel,
  organizeTournamentMatches,
} from '../../utils/matchOrganization';
import { MatchCard } from './MatchCard';

/**
 * Shared filter bar + 3-section match organizer (Live -> Upcoming -> Collapsible Finished)
 * reused identically by Organizer MatchesTab and read-only PlayerMatchesSection.
 */
export function OrganizedMatchesList({
  tournament,
  theme,
  teams = [],
  groups = [],
  matches = [],
  myTeamId = '',
  canSchedule = false,
  onSaveMatchSchedule,
  onRequestDeleteMatch,
  emptyTitle = 'No fixtures generated yet',
  emptyDescription = '',
  filterResetKey,
}) {
  const isLeague = tournament.format === 'LIGA';
  const [scopeFilter, setScopeFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [stageFilter, setStageFilter] = useState('ALL');
  const [legFilter, setLegFilter] = useState('ALL');
  const [groupFilter, setGroupFilter] = useState('ALL');
  const [teamFilter, setTeamFilter] = useState('ALL');
  const [dateFilter, setDateFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [finishedUserToggled, setFinishedUserToggled] = useState(null);

  useEffect(() => {
    setScopeFilter('ALL');
    setStatusFilter('ALL');
    setStageFilter('ALL');
    setLegFilter('ALL');
    setGroupFilter('ALL');
    setTeamFilter('ALL');
    setDateFilter('');
    setSearchQuery('');
    setFinishedUserToggled(null);
  }, [tournament.id, filterResetKey]);

  const counts = useMemo(() => {
    let unscheduled = 0;
    let scheduled = 0;
    let live = 0;
    let finished = 0;
    let cancelled = 0;
    for (const m of matches || []) {
      const s = getMatchDisplayStatus(m);
      if (s === 'UNSCHEDULED') unscheduled += 1;
      else if (s === 'SCHEDULED') scheduled += 1;
      else if (s === 'LIVE') live += 1;
      else if (s === 'FINISHED') finished += 1;
      else if (s === 'CANCELLED') cancelled += 1;
    }
    return {
      total: (matches || []).length,
      unscheduled,
      scheduled,
      live,
      finished,
      cancelled,
    };
  }, [matches]);

  const hasSecondLeg = useMemo(
    () => (matches || []).some((m) => Number(m.legNumber) === 2),
    [matches]
  );

  const availableStages = useMemo(() => {
    const seen = new Set();
    for (const m of matches || []) {
      if (m?.stage) seen.add(m.stage);
    }
    return Array.from(seen).map((stage) => ({
      id: stage,
      label: getMatchStageLabel(stage),
    }));
  }, [matches]);

  const availableTeams = useMemo(() => {
    const map = new Map();
    for (const t of teams || []) {
      if (t?.id) map.set(t.id, t.name || 'Club');
    }
    for (const m of matches || []) {
      if (m.homeTeam?.id && !map.has(m.homeTeam.id)) {
        map.set(m.homeTeam.id, m.homeTeam.name || 'Club');
      }
      if (m.awayTeam?.id && !map.has(m.awayTeam.id)) {
        map.set(m.awayTeam.id, m.awayTeam.name || 'Club');
      }
    }
    return Array.from(map.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [teams, matches]);

  const myTeamMatchesCount = useMemo(
    () =>
      myTeamId
        ? (matches || []).filter((m) => m.homeTeamId === myTeamId || m.awayTeamId === myTeamId).length
        : 0,
    [matches, myTeamId]
  );

  const availableGroupTabs = useMemo(() => {
    if (isLeague) return [];
    const seen = new Map();
    for (const g of groups || []) {
      seen.set(g.id, { id: g.id, name: g.name, count: 0 });
    }
    for (const m of matches || []) {
      if (m.groupId) {
        if (!seen.has(m.groupId)) {
          seen.set(m.groupId, { id: m.groupId, name: m.group?.name || 'Group', count: 0 });
        }
        seen.get(m.groupId).count += 1;
      }
    }
    return Array.from(seen.values()).filter((item) => item.count > 0);
  }, [isLeague, groups, matches]);

  const knockoutTotalCount = useMemo(
    () => (isLeague ? 0 : (matches || []).filter((m) => !m.groupId && m.stage !== 'GROUP').length),
    [isLeague, matches]
  );

  const filteredMatches = useMemo(
    () =>
      filterTournamentMatches(
        matches,
        {
          scopeFilter,
          statusFilter,
          stageFilter,
          legFilter,
          groupFilter,
          teamFilter,
          dateFilter,
          searchQuery,
        },
        { isLeague, myTeamId }
      ),
    [
      matches,
      scopeFilter,
      statusFilter,
      stageFilter,
      legFilter,
      groupFilter,
      teamFilter,
      dateFilter,
      searchQuery,
      isLeague,
      myTeamId,
    ]
  );

  const organized = useMemo(
    () =>
      organizeTournamentMatches(filteredMatches, {
        isLeague,
        groups,
      }),
    [filteredMatches, isLeague, groups]
  );

  const completedBucket = useMemo(
    () => [...organized.finishedMatches, ...organized.cancelledMatches],
    [organized.finishedMatches, organized.cancelledMatches]
  );

  const shouldAutoExpandFinished =
    statusFilter === 'FINISHED' ||
    statusFilter === 'CANCELLED' ||
    (organized.liveMatches.length === 0 && organized.upcomingCount === 0);

  const finishedExpanded =
    finishedUserToggled !== null ? finishedUserToggled : shouldAutoExpandFinished;

  const hasActiveFilter =
    scopeFilter !== 'ALL' ||
    statusFilter !== 'ALL' ||
    stageFilter !== 'ALL' ||
    legFilter !== 'ALL' ||
    groupFilter !== 'ALL' ||
    teamFilter !== 'ALL' ||
    Boolean(dateFilter) ||
    Boolean(searchQuery.trim());

  function resetAllFilters() {
    setScopeFilter('ALL');
    setStatusFilter('ALL');
    setStageFilter('ALL');
    setLegFilter('ALL');
    setGroupFilter('ALL');
    setTeamFilter('ALL');
    setDateFilter('');
    setSearchQuery('');
    setFinishedUserToggled(null);
  }

  if (counts.total === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
        <p className="text-sm font-bold text-[#213448]">{emptyTitle}</p>
        {emptyDescription ? (
          <p className="mx-auto mt-1.5 max-w-lg text-xs leading-relaxed text-[#547792]">
            {emptyDescription}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div className="min-w-0 space-y-6">
      {/* Unified Filter Bar (Scope + Search + Team + Stage + Date + Status + Legs + Group Tabs) */}
      <div className="min-w-0 space-y-3 rounded-2xl border border-slate-200/80 bg-white p-3.5 sm:p-4">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          {/* Scope Toggle: All Matches vs My Team */}
          <div className="inline-flex w-full rounded-xl border border-slate-200 bg-[#F7F9FB] p-1 sm:w-auto xl:shrink-0">
            <button
              type="button"
              data-testid="matches-scope-all"
              onClick={() => setScopeFilter('ALL')}
              className={`min-h-[36px] flex-1 cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-semibold transition sm:flex-initial ${
                scopeFilter === 'ALL'
                  ? 'bg-[#213448] text-[#EAE0CF] shadow-2xs'
                  : 'text-[#547792] hover:text-[#213448]'
              }`}
            >
              All Matches ({counts.total})
            </button>
            <button
              type="button"
              data-testid="matches-scope-my-team"
              onClick={() => {
                setScopeFilter('MY_TEAM');
                setTeamFilter('ALL');
              }}
              className={`min-h-[36px] flex-1 cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-semibold transition sm:flex-initial ${
                scopeFilter === 'MY_TEAM'
                  ? 'bg-[#213448] text-[#EAE0CF] shadow-2xs'
                  : 'text-[#547792] hover:text-[#213448]'
              }`}
            >
              My Team{myTeamId ? ` (${myTeamMatchesCount})` : ''}
            </button>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:items-center">
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search club or round..."
              aria-label="Search tournament matches"
              data-testid="matches-search-input"
              className="min-h-[38px] w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-[#213448] placeholder:text-slate-400 focus:border-[#547792] focus:outline-none focus:ring-3 focus:ring-[#94B4C1]/30 sm:w-44"
            />

            {availableTeams.length > 0 && (
              <select
                value={teamFilter}
                onChange={(e) => {
                  const val = e.target.value;
                  setTeamFilter(val);
                  if (val !== 'ALL' && scopeFilter === 'MY_TEAM' && val !== myTeamId) {
                    setScopeFilter('ALL');
                  }
                }}
                aria-label="Filter matches by team"
                data-testid="matches-team-filter"
                className="min-h-[38px] w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[#213448] focus:border-[#547792] focus:outline-none focus:ring-3 focus:ring-[#94B4C1]/30 sm:w-44"
              >
                <option value="ALL">All Teams</option>
                {availableTeams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            )}

            {availableStages.length > 1 && (
              <select
                value={stageFilter}
                onChange={(e) => setStageFilter(e.target.value)}
                aria-label="Filter matches by stage"
                data-testid="matches-stage-filter"
                className="min-h-[38px] w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[#213448] focus:border-[#547792] focus:outline-none focus:ring-3 focus:ring-[#94B4C1]/30 sm:w-40"
              >
                <option value="ALL">All Stages</option>
                {availableStages.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            )}

            <div className="flex min-w-0 items-center gap-1.5">
              <input
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                aria-label="Filter matches by date"
                data-testid="matches-date-filter"
                className="min-h-[38px] w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[#213448] focus:border-[#547792] focus:outline-none focus:ring-3 focus:ring-[#94B4C1]/30 sm:w-auto"
              />
              {dateFilter && (
                <button
                  type="button"
                  onClick={() => setDateFilter('')}
                  className="min-h-[38px] shrink-0 cursor-pointer rounded-xl border border-slate-200 bg-[#F7F9FB] px-2.5 text-xs font-semibold text-[#547792] transition hover:text-[#213448]"
                >
                  Clear
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Status & Leg Filters */}
        <div className="flex flex-col gap-2.5 border-t border-slate-100 pt-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:flex-wrap sm:overflow-visible sm:pb-0">
            {[
              { id: 'ALL', label: `All (${counts.total})` },
              ...(counts.live > 0 ? [{ id: 'LIVE', label: `Live (${counts.live})` }] : []),
              { id: 'SCHEDULED', label: `Scheduled (${counts.scheduled})` },
              { id: 'UNSCHEDULED', label: `Unscheduled (${counts.unscheduled})` },
              ...(counts.finished > 0
                ? [{ id: 'FINISHED', label: `Completed (${counts.finished})` }]
                : []),
              ...(counts.cancelled > 0
                ? [{ id: 'CANCELLED', label: `Cancelled (${counts.cancelled})` }]
                : []),
            ].map((pill) => {
              const isLivePill = pill.id === 'LIVE';
              const active = statusFilter === pill.id;
              return (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setStatusFilter(pill.id)}
                  className={`inline-flex min-h-[34px] shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition ${
                    active
                      ? isLivePill
                        ? 'bg-emerald-600 text-white'
                        : 'bg-[#213448] text-white'
                      : isLivePill
                        ? 'border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                        : 'border border-slate-200 bg-[#F7F9FB] text-[#547792] hover:border-[#94B4C1] hover:text-[#213448]'
                  }`}
                >
                  {isLivePill && (
                    <span
                      className={`h-1.5 w-1.5 rounded-full motion-safe:animate-pulse ${
                        active ? 'bg-white' : 'bg-emerald-600'
                      }`}
                    />
                  )}
                  {pill.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {hasSecondLeg &&
              [
                { id: 'ALL', label: 'All Legs' },
                { id: '1', label: 'First Leg' },
                { id: '2', label: 'Second Leg' },
              ].map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setLegFilter(pill.id)}
                  className={`min-h-[34px] cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition ${
                    legFilter === pill.id
                      ? 'bg-[#547792] text-white'
                      : 'border border-slate-200 bg-white text-[#547792] hover:text-[#213448]'
                  }`}
                >
                  {pill.label}
                </button>
              ))}

            {hasActiveFilter && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="min-h-[34px] cursor-pointer rounded-full px-2.5 py-1 text-xs font-semibold text-[#547792] underline hover:text-[#213448]"
              >
                Reset filters
              </button>
            )}
          </div>
        </div>

        {/* Group / Knockout Quick Tabs */}
        {!isLeague && (availableGroupTabs.length > 1 || knockoutTotalCount > 0) && (
          <div className="flex items-center gap-1.5 overflow-x-auto border-t border-slate-100 pt-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <button
              type="button"
              onClick={() => setGroupFilter('ALL')}
              className={`min-h-[34px] shrink-0 cursor-pointer rounded-lg px-3 py-1 text-xs font-bold transition ${
                groupFilter === 'ALL'
                  ? 'bg-[#213448] text-[#EAE0CF]'
                  : 'border border-slate-200 bg-slate-50 text-[#547792] hover:text-[#213448]'
              }`}
            >
              All Groups &amp; Knockout
            </button>
            {knockoutTotalCount > 0 && (
              <button
                type="button"
                data-testid="matches-filter-knockout"
                onClick={() => setGroupFilter('KNOCKOUT')}
                className={`min-h-[34px] shrink-0 cursor-pointer rounded-lg px-3 py-1 text-xs font-bold transition ${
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
                className={`min-h-[34px] shrink-0 cursor-pointer rounded-lg px-3 py-1 text-xs font-bold transition ${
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

      {/* Empty filtered result */}
      {filteredMatches.length === 0 ? (
        <div
          data-testid="matches-empty-filtered"
          className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center"
        >
          <p className="text-sm font-bold text-[#213448]">
            {scopeFilter === 'MY_TEAM' && !myTeamId
              ? 'No team membership in this tournament'
              : 'No matches found'}
          </p>
          <p className="mx-auto mt-1 max-w-md text-xs text-[#547792]">
            {scopeFilter === 'MY_TEAM' && !myTeamId
              ? 'You are not currently a confirmed member of any club in this competition.'
              : 'No fixtures match your current filters.'}
          </p>
          <button
            type="button"
            onClick={resetAllFilters}
            className="mt-4 inline-flex min-h-[36px] cursor-pointer items-center justify-center rounded-xl bg-[#213448] px-4 py-1.5 text-xs font-semibold text-[#EAE0CF] transition hover:bg-[#547792] hover:text-white"
          >
            Show All Matches
          </button>
        </div>
      ) : (
        <div className="min-w-0 space-y-6">
          {/* SECTION A: LIVE MATCHES */}
          {organized.liveMatches.length > 0 && (
            <section
              data-testid="matches-section-live"
              className="overflow-hidden rounded-2xl border border-emerald-200 bg-emerald-50/25 p-4 sm:p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-200/70 pb-3">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-600 motion-safe:animate-pulse" />
                  <h4 className="text-sm font-extrabold uppercase tracking-wider text-emerald-950">
                    Live Matches
                  </h4>
                </div>
                <span className="rounded-full bg-emerald-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
                  {organized.liveMatches.length} Live
                </span>
              </div>

              <div className="mt-4 grid gap-4 xl:grid-cols-2">
                {organized.liveMatches.map((match) => (
                  <MatchCard
                    key={match.id}
                    match={match}
                    theme={theme}
                    isLeague={isLeague}
                    canSchedule={canSchedule}
                    myTeamId={myTeamId}
                    onSaveSchedule={onSaveMatchSchedule}
                    onDeleteMatch={onRequestDeleteMatch}
                  />
                ))}
              </div>
            </section>
          )}

          {/* SECTION B: UPCOMING MATCHES (Scheduled Chronologically by Date, then Unscheduled by Round) */}
          {organized.upcomingCount > 0 && (
            <section data-testid="matches-section-upcoming" className="min-w-0 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
                <div className="min-w-0">
                  <h4 className="text-base font-extrabold tracking-tight text-[#213448]">
                    Upcoming Matches
                  </h4>
                  <p className="text-xs text-[#547792]">
                    {organized.scheduledUpcoming.length > 0 && organized.unscheduledUpcoming.length > 0
                      ? `${organized.scheduledUpcoming.length} scheduled chronologically · ${organized.unscheduledUpcoming.length} pending schedule by round`
                      : organized.scheduledUpcoming.length > 0
                        ? 'Ordered chronologically by kickoff date and time'
                        : 'Organized by stage and round until kickoff dates are set'}
                  </p>
                </div>
                <span className="shrink-0 rounded-full border border-[#94B4C1]/60 bg-[#EAE0CF]/40 px-2.5 py-0.5 text-[11px] font-bold text-[#213448]">
                  {organized.upcomingCount}{' '}
                  {organized.upcomingCount === 1 ? 'Match' : 'Matches'}
                </span>
              </div>

              {/* 1. Scheduled Upcoming Matches grouped by date */}
              {organized.scheduledUpcomingGroups.length > 0 && (
                <div className="space-y-5">
                  {organized.scheduledUpcomingGroups.map((dateGroup) => (
                    <div key={dateGroup.dateKey} className="space-y-3">
                      <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 pb-1.5">
                        <h5 className="text-xs font-extrabold uppercase tracking-wider text-[#213448]">
                          {dateGroup.label}
                        </h5>
                        <span className="text-[11px] font-semibold text-[#547792]">
                          {dateGroup.matches.length}{' '}
                          {dateGroup.matches.length === 1 ? 'fixture' : 'fixtures'}
                        </span>
                      </div>

                      <div className="grid gap-4 xl:grid-cols-2">
                        {dateGroup.matches.map((match) => (
                          <MatchCard
                            key={match.id}
                            match={match}
                            theme={theme}
                            isLeague={isLeague}
                            canSchedule={canSchedule}
                            myTeamId={myTeamId}
                            onSaveSchedule={onSaveMatchSchedule}
                            onDeleteMatch={onRequestDeleteMatch}
                            isNextUpcoming={match.id === organized.nextUpcomingMatchId}
                          />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* 2. Unscheduled Matches (strictly by round/leg/group/stage — never invented dates) */}
              {organized.unscheduledUpcoming.length > 0 && (
                <div
                  data-testid="matches-unscheduled-subsection"
                  className="space-y-5"
                >
                  {organized.scheduledUpcomingGroups.length > 0 && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200/80 bg-amber-50/50 px-4 py-2.5">
                      <span className="text-xs font-bold uppercase tracking-wider text-amber-900">
                        Unscheduled Fixtures · Organized by Round
                      </span>
                      <span className="text-xs font-semibold text-amber-800">
                        {organized.unscheduledUpcoming.length} awaiting date
                      </span>
                    </div>
                  )}

                  {isLeague ? (
                    <div className="space-y-6">
                      {organized.unscheduledSections.leagueSections.map((legSection) => (
                        <div key={legSection.legNumber} className="space-y-4">
                          {(hasSecondLeg ||
                            organized.unscheduledSections.leagueSections.length > 1) && (
                            <div className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-white px-4 py-2.5 text-[#213448]">
                              <h5 className="text-sm font-bold tracking-tight">
                                {legSection.label}
                              </h5>
                              <span className="rounded-full bg-[#F7F9FB] px-2.5 py-0.5 text-[11px] font-semibold text-[#547792]">
                                {legSection.total}{' '}
                                {legSection.total === 1 ? 'Match' : 'Matches'}
                              </span>
                            </div>
                          )}

                          {legSection.rounds.map(([roundNum, roundMatches]) => (
                            <div key={`unsched-${legSection.legNumber}-r${roundNum}`} className="space-y-3">
                              <div className="flex items-center justify-between border-b border-slate-200 pb-1.5">
                                <h6 className="text-xs font-extrabold uppercase tracking-wider text-[#213448]">
                                  Round {roundNum}
                                  {hasSecondLeg ? ` · Leg ${legSection.legNumber}` : ''}
                                </h6>
                                <span className="text-[11px] font-semibold text-[#547792]">
                                  {roundMatches.length}{' '}
                                  {roundMatches.length === 1 ? 'fixture' : 'fixtures'}
                                </span>
                              </div>
                              <div className="grid gap-4 xl:grid-cols-2">
                                {roundMatches.map((match) => (
                                  <MatchCard
                                    key={match.id}
                                    match={match}
                                    theme={theme}
                                    isLeague
                                    canSchedule={canSchedule}
                                    myTeamId={myTeamId}
                                    onSaveSchedule={onSaveMatchSchedule}
                                    onDeleteMatch={onRequestDeleteMatch}
                                  />
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="space-y-6">
                      {organized.unscheduledSections.groupSections.grouped.map((groupSection) => (
                        <div
                          key={groupSection.id}
                          className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5">
                            <h5 className="text-base font-bold tracking-tight text-[#213448]">
                              {groupSection.name}
                            </h5>
                            <span className="rounded-full border border-slate-200 bg-[#F7F9FB] px-2.5 py-0.5 text-[11px] font-semibold text-[#547792]">
                              {groupSection.matches.length}{' '}
                              {groupSection.matches.length === 1 ? 'Match' : 'Matches'}
                            </span>
                          </div>

                          <div className="space-y-5 p-4 sm:p-5">
                            {groupSection.rounds.map(([roundNum, roundMatches]) => (
                              <div key={`unsched-${groupSection.id}-r${roundNum}`} className="space-y-3">
                                <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                                  <h6 className="text-xs font-extrabold uppercase tracking-wider text-[#213448]">
                                    {groupSection.name} · Round {roundNum}
                                  </h6>
                                  <span className="text-[11px] font-semibold text-[#547792]">
                                    {roundMatches.length}{' '}
                                    {roundMatches.length === 1 ? 'fixture' : 'fixtures'}
                                  </span>
                                </div>
                                <div className="grid gap-4 xl:grid-cols-2">
                                  {roundMatches.map((match) => (
                                    <MatchCard
                                      key={match.id}
                                      match={match}
                                      theme={theme}
                                      isLeague={false}
                                      canSchedule={canSchedule}
                                      myTeamId={myTeamId}
                                      onSaveSchedule={onSaveMatchSchedule}
                                      onDeleteMatch={onRequestDeleteMatch}
                                    />
                                  ))}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}

                      {organized.unscheduledSections.groupSections.knockoutStages.length > 0 && (
                        <div
                          data-testid="matches-knockout-section"
                          className="overflow-hidden rounded-2xl border border-[#213448]/20 bg-white shadow-2xs"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 bg-[#213448] px-5 py-3.5 text-white">
                            <div>
                              <p className="text-[10px] font-bold uppercase tracking-widest text-[#EAE0CF]">
                                Knockout Stage Fixtures
                              </p>
                              <h5 className="mt-0.5 text-base font-extrabold tracking-tight">
                                Elimination Rounds
                              </h5>
                            </div>
                            <span className="rounded-full border border-[#EAE0CF]/40 bg-[#EAE0CF]/15 px-2.5 py-0.5 text-[11px] font-bold text-[#EAE0CF]">
                              {organized.unscheduledSections.groupSections.otherStage.length}{' '}
                              {organized.unscheduledSections.groupSections.otherStage.length === 1
                                ? 'Match'
                                : 'Matches'}
                            </span>
                          </div>

                          <div className="space-y-5 p-4 sm:p-5">
                            {organized.unscheduledSections.groupSections.knockoutStages.map(
                              (stageGroup) => (
                                <div key={stageGroup.stage} className="space-y-3">
                                  <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                                    <h6 className="text-xs font-extrabold uppercase tracking-wider text-[#213448]">
                                      {stageGroup.label}
                                    </h6>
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
                                        canSchedule={canSchedule}
                                        myTeamId={myTeamId}
                                        onSaveSchedule={onSaveMatchSchedule}
                                        onDeleteMatch={onRequestDeleteMatch}
                                      />
                                    ))}
                                  </div>
                                </div>
                              )
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </section>
          )}

          {/* SECTION C: COLLAPSIBLE FINISHED MATCHES */}
          {completedBucket.length > 0 && (
            <section
              data-testid="matches-section-finished"
              className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white"
            >
              <button
                type="button"
                data-testid="toggle-finished-matches"
                aria-expanded={finishedExpanded}
                onClick={() => setFinishedUserToggled((prev) => !(prev ?? finishedExpanded))}
                className="flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3.5 text-left transition hover:bg-[#F7F9FB] sm:px-5"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="text-sm font-extrabold tracking-tight text-[#213448] sm:text-base">
                      Finished Matches
                    </h4>
                    <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-[#213448]">
                      {completedBucket.length}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-[#547792]">
                    {finishedExpanded
                      ? 'Final scores and completed results'
                      : 'Click to view completed results and final scores'}
                  </p>
                </div>

                <span className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-[#547792]">
                  <span>{finishedExpanded ? 'Hide' : 'Show'}</span>
                  <svg
                    aria-hidden="true"
                    className={`h-3.5 w-3.5 transition-transform ${
                      finishedExpanded ? 'rotate-180' : ''
                    }`}
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                  </svg>
                </span>
              </button>

              {finishedExpanded && (
                <div className="border-t border-slate-100 bg-slate-50/40 p-4 sm:p-5">
                  <div className="grid gap-4 xl:grid-cols-2">
                    {completedBucket.map((match) => (
                      <MatchCard
                        key={match.id}
                        match={match}
                        theme={theme}
                        isLeague={isLeague}
                        canSchedule={canSchedule}
                        myTeamId={myTeamId}
                        onSaveSchedule={onSaveMatchSchedule}
                        onDeleteMatch={onRequestDeleteMatch}
                      />
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}
        </div>
      )}
    </div>
  );
}
