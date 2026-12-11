import { useEffect, useMemo, useState } from 'react';
import { formatCompetitionDate } from '../../../utils/tournamentTheme';
import { getMatchDisplayStatus } from '../../../utils/matchSchedule';
import { getKnockoutStageLabel, KNOCKOUT_ROUNDS } from '../../../utils/knockoutBracket';
import { MatchCard } from '../MatchCard';

function groupMatchesByRound(matchList) {
  const byRound = new Map();
  for (const m of matchList) {
    const r = Number(m.roundNumber) || 1;
    if (!byRound.has(r)) byRound.set(r, []);
    byRound.get(r).push(m);
  }
  return Array.from(byRound.entries()).sort((a, b) => a[0] - b[0]);
}

/**
 * Strictly read-only PLAYER Match Center.
 * Displays all generated fixtures, real scheduled dates/times, unscheduled markers,
 * group/round/leg organization, and real scores when available.
 * Never renders Generate Fixtures, Schedule, Edit Schedule, or Reschedule controls.
 */
export function PlayerMatchesSection({
  tournament,
  theme,
  groups = [],
  matches = [],
  loading = false,
  error = '',
  onRetry,
  myTeamId = '',
}) {
  const isLeague = tournament.format === 'LIGA';
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [legFilter, setLegFilter] = useState('ALL');
  const [groupFilter, setGroupFilter] = useState('ALL');

  useEffect(() => {
    setStatusFilter('ALL');
    setLegFilter('ALL');
    setGroupFilter('ALL');
  }, [tournament.id]);

  const counts = useMemo(() => {
    let scheduled = 0;
    let unscheduled = 0;
    let live = 0;
    let finished = 0;
    let cancelled = 0;
    for (const m of matches || []) {
      const s = getMatchDisplayStatus(m);
      if (s === 'SCHEDULED') scheduled += 1;
      else if (s === 'UNSCHEDULED') unscheduled += 1;
      else if (s === 'LIVE') live += 1;
      else if (s === 'FINISHED') finished += 1;
      else if (s === 'CANCELLED') cancelled += 1;
    }
    return {
      total: (matches || []).length,
      scheduled,
      unscheduled,
      live,
      finished,
      cancelled,
    };
  }, [matches]);

  const hasSecondLeg = useMemo(
    () => (matches || []).some((m) => Number(m.legNumber) === 2),
    [matches]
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

  const filteredMatches = useMemo(() => {
    const knockoutTotalCount = useMemo(
    () => (isLeague ? 0 : (matches || []).filter((m) => !m.groupId && m.stage !== 'GROUP').length),
    [isLeague, matches]
  );

  return (matches || []).filter((m) => {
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

  const groupSections = useMemo(() => {
    if (isLeague) return { grouped: [], otherStage: [] };
    const map = new Map();
    for (const g of groups || []) {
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
    () => (isLeague ? 0 : (matches || []).filter((m) => !m.groupId && m.stage !== 'GROUP').length),
    [isLeague, matches]
  );

  return (
    <div className="space-y-6">
      {/* Match Center Header */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#547792]">
            Official Match Center · {isLeague ? 'Single League' : 'Group Stage'}
          </p>
          <h3 className="mt-0.5 text-lg font-extrabold tracking-tight text-[#213448]">
            Fixtures &amp; Schedule ({counts.total})
          </h3>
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

      {/* Filters (Status + Legs / Group Navigation) */}
      {counts.total > 0 && (
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {[
                { id: 'ALL', label: `All (${counts.total})` },
                { id: 'SCHEDULED', label: `Scheduled (${counts.scheduled})` },
                { id: 'UNSCHEDULED', label: `Not Scheduled (${counts.unscheduled})` },
                ...(counts.live > 0 ? [{ id: 'LIVE', label: `Live (${counts.live})` }] : []),
                ...(counts.finished > 0
                  ? [{ id: 'FINISHED', label: `Completed (${counts.finished})` }]
                  : []),
              ].map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setStatusFilter(pill.id)}
                  className={`min-h-[34px] rounded-full px-3 py-1 text-xs font-bold transition ${
                    statusFilter === pill.id
                      ? 'bg-[#213448] text-[#EAE0CF]'
                      : 'border border-slate-200 bg-slate-50 text-[#547792] hover:text-[#213448]'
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

      {/* Loading / Error / Empty / Match Lists */}
      {loading ? (
        <div className="flex items-center justify-center gap-2.5 rounded-2xl border border-slate-200 bg-white p-8 text-sm font-semibold text-[#547792]">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#94B4C1] border-t-[#213448]" />
          Loading tournament fixtures...
        </div>
      ) : error ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700"
        >
          <span>{error}</span>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="text-xs font-bold underline hover:text-red-900"
            >
              Retry
            </button>
          )}
        </div>
      ) : counts.total === 0 ? (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
          <div className={`px-5 py-4 text-white ${theme.groupHeaderBg}`}>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#94B4C1]">
              Fixture Schedule
            </p>
            <h4 className="mt-0.5 text-base font-extrabold">No Fixtures Published Yet</h4>
          </div>
          <div className="p-6 text-center">
            <p className="text-sm font-bold text-[#213448]">
              Matchday fixtures have not been generated for this competition yet.
            </p>
            <p className="mx-auto mt-1.5 max-w-xl text-xs leading-relaxed text-[#547792]">
              Kickoff opens on {formatCompetitionDate(tournament.startDate)}. Official matches and
              their scheduled dates will appear here once published by your campus organizer.
            </p>
          </div>
        </div>
      ) : filteredMatches.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-[#547792]">
          No fixtures match the selected filter.
        </div>
      ) : isLeague ? (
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
                        canSchedule={false}
                        myTeamId={myTeamId}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </section>
          ))}
        </div>
      ) : (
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
                          canSchedule={false}
                          myTeamId={myTeamId}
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
                          canSchedule={false}
                          myTeamId={myTeamId}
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
