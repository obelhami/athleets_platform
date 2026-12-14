import { useEffect, useMemo, useState } from 'react';
import { Button } from '../Button';
import {
  calculateExpectedFixtures,
  getMatchDisplayStatus,
} from '../../utils/matchSchedule';
import { OrganizedMatchesList } from './OrganizedMatchesList';

export function MatchesTab({
  tournament,
  theme,
  teams = [],
  groups = [],
  matches = [],
  myTeamId = '',
  loadingMatches = false,
  matchesError = '',
  onRetryMatches,
  canManageMatches = false,
  generatingFixtures = false,
  generateError = '',
  generateSuccess = '',
  onGenerateFixtures,
  onSaveMatchSchedule,
  onRequestDeleteMatch,
}) {
  const isLeague = tournament.format === 'LIGA';
  const [selectedLegs, setSelectedLegs] = useState(tournament.leagueLegs === 2 ? 2 : 1);
  const [confirmRegenerate, setConfirmRegenerate] = useState(false);

  useEffect(() => {
    setSelectedLegs(tournament.leagueLegs === 2 ? 2 : 1);
    setConfirmRegenerate(false);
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

  const expectedPreview = useMemo(
    () => calculateExpectedFixtures(tournament, teams, groups, selectedLegs),
    [tournament, teams, groups, selectedLegs]
  );

  async function handleGenerateClick(regenerate = false) {
    if (!onGenerateFixtures || generatingFixtures) return;
    await onGenerateFixtures({ leagueLegs: selectedLegs, regenerate });
    setConfirmRegenerate(false);
  }

  return (
    <div className="min-w-0 space-y-6">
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

      {/* Organized Fixtures Display */}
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
      ) : (
        <OrganizedMatchesList
          tournament={tournament}
          theme={theme}
          teams={teams}
          groups={groups}
          matches={matches}
          myTeamId={myTeamId}
          canSchedule={canManageMatches}
          onSaveMatchSchedule={onSaveMatchSchedule}
          onRequestDeleteMatch={onRequestDeleteMatch}
          filterResetKey={tournament.leagueLegs}
          emptyTitle="No fixtures generated yet"
          emptyDescription={
            canManageMatches
              ? `Use the Generate Fixtures button above once your ${isLeague ? 'league clubs' : 'group assignments'} are ready. Every generated match will appear here ready for individual scheduling.`
              : 'Official fixtures will appear here once the tournament organizer generates the match list.'
          }
        />
      )}
    </div>
  );
}
