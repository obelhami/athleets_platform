import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { ConfirmDeleteMatchModal } from '../../components/tournament/ConfirmDeleteMatchModal';
import { TeamCrest } from '../../components/tournament/TournamentVisuals';
import { useToast } from '../../context/ToastContext';
import { deleteMatch, getMatches } from '../../services/auth';
import { formatMatchKickoff, getFinishedMatchWeightClasses } from '../../utils/matchSchedule';
import { ROLES } from '../../utils/permissions';

const STATUS_BADGE_MAP = {
  SCHEDULED: {
    label: 'SCHEDULED',
    sublabel: 'Scheduled',
    classes: 'border-[#94B4C1]/60 bg-[#EAE0CF]/60 text-[#213448]',
  },
  LIVE: {
    label: 'LIVE',
    sublabel: 'Live Now',
    classes: 'border-emerald-300 bg-emerald-100 text-emerald-900',
  },
  FINISHED: {
    label: 'FINISHED',
    sublabel: 'Full Time',
    classes: 'border-slate-300 bg-slate-100 text-[#213448]',
  },
  CANCELLED: {
    label: 'CANCELLED',
    sublabel: 'Cancelled',
    classes: 'border-red-200 bg-red-50 text-red-700',
  },
};

export function Matches() {
  const { user } = useOutletContext();
  const { toast } = useToast();
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [tournamentFilter, setTournamentFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deletingMatch, setDeletingMatch] = useState(false);
  const [deleteMatchError, setDeleteMatchError] = useState('');

  const loadMatches = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await getMatches();
      setMatches(data?.matches || []);
    } catch (err) {
      setError(err.message || 'Failed to load matches.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMatches();
  }, [loadMatches]);

  const tournamentOptions = useMemo(() => {
    const map = new Map();
    for (const m of matches) {
      if (m.tournament?.id && !map.has(m.tournament.id)) {
        map.set(m.tournament.id, m.tournament.name || 'Tournament');
      }
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [matches]);

  const counts = useMemo(() => {
    let live = 0;
    let scheduled = 0;
    let finished = 0;
    for (const m of matches) {
      if (m.status === 'LIVE') live += 1;
      else if (m.status === 'SCHEDULED') scheduled += 1;
      else if (m.status === 'FINISHED') finished += 1;
    }
    return { total: matches.length, live, scheduled, finished };
  }, [matches]);

  const filteredMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return matches.filter((m) => {
      if (statusFilter !== 'ALL' && m.status !== statusFilter) return false;
      if (tournamentFilter !== 'ALL' && m.tournamentId !== tournamentFilter) return false;
      if (!q) return true;
      const home = (m.homeTeam?.name || '').toLowerCase();
      const away = (m.awayTeam?.name || '').toLowerCase();
      const tName = (m.tournament?.name || '').toLowerCase();
      const gName = (m.group?.name || '').toLowerCase();
      return home.includes(q) || away.includes(q) || tName.includes(q) || gName.includes(q);
    });
  }, [matches, statusFilter, tournamentFilter, searchQuery]);

  const canManageAny = user?.role === ROLES.SUPER_USER || user?.role === ROLES.BDS;

  async function handleConfirmDeleteMatch(confirmCascade = false) {
    if (!deleteTarget || deletingMatch) return;
    setDeleteMatchError('');
    setDeletingMatch(true);
    try {
      const res = await deleteMatch(deleteTarget.id, { confirmCascade });
      const removedIds = new Set([
        deleteTarget.id,
        ...(Array.isArray(res?.deletedDownstreamIds) ? res.deletedDownstreamIds : []),
      ]);
      setMatches((prev) => prev.filter((m) => !removedIds.has(m.id)));
      setDeleteTarget(null);
      toast.success(res?.message || 'Match deleted successfully.');
      await loadMatches();
    } catch (err) {
      const msg = err.message || 'Failed to delete match.';
      setDeleteMatchError(msg);
      toast.error(msg);
    } finally {
      setDeletingMatch(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Clean Page Header */}
      <section className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 lg:flex-row lg:items-center lg:justify-between sm:p-6">
        <div className="min-w-0 space-y-1">
          <h2 className="text-xl font-bold tracking-tight text-[#213448] sm:text-2xl">
            Tournament Matches
          </h2>
          <p className="max-w-2xl text-sm text-[#547792]">
            {canManageAny
              ? 'Open any match to manage kick-off, live goals, assists, cards, and final results.'
              : 'Follow live scores, scheduled kickoffs, timelines, and final results.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center divide-x divide-slate-200 rounded-xl border border-slate-200 bg-[#F7F9FB] text-xs">
            <div className="px-3 py-2 text-center">
              <span className="text-[#547792]">Live</span>
              <span className="ml-1.5 font-bold text-emerald-600">{counts.live}</span>
            </div>
            <div className="px-3 py-2 text-center">
              <span className="text-[#547792]">Scheduled</span>
              <span className="ml-1.5 font-bold text-[#213448]">{counts.scheduled}</span>
            </div>
            <div className="px-3 py-2 text-center">
              <span className="text-[#547792]">Finished</span>
              <span className="ml-1.5 font-bold text-[#213448]">{counts.finished}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={loadMatches}
            disabled={loading}
            className="inline-flex min-h-[36px] cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#213448] transition hover:border-[#94B4C1] hover:bg-slate-50 disabled:opacity-60"
          >
            {loading ? 'Syncing...' : 'Refresh'}
          </button>
        </div>
      </section>

      {/* Filters */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'ALL', label: `All (${counts.total})` },
              { id: 'LIVE', label: `Live (${counts.live})` },
              { id: 'SCHEDULED', label: `Scheduled (${counts.scheduled})` },
              { id: 'FINISHED', label: `Finished (${counts.finished})` },
            ].map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setStatusFilter(pill.id)}
                className={`min-h-[34px] cursor-pointer rounded-full px-3.5 py-1 text-xs font-semibold transition ${
                  statusFilter === pill.id
                    ? 'bg-[#213448] text-white'
                    : 'border border-slate-200 bg-[#F7F9FB] text-[#547792] hover:border-[#94B4C1] hover:text-[#213448]'
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>

          <div className="grid w-full gap-2.5 sm:w-auto sm:grid-cols-2">
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search team or tournament..."
              aria-label="Search matches"
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-[#213448] placeholder:text-slate-400 focus:border-[#547792] focus:outline-none focus:ring-3 focus:ring-[#94B4C1]/30 sm:w-52"
            />
            {tournamentOptions.length > 0 && (
              <select
                value={tournamentFilter}
                onChange={(e) => setTournamentFilter(e.target.value)}
                aria-label="Filter by tournament"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-[#213448] focus:border-[#547792] focus:outline-none focus:ring-3 focus:ring-[#94B4C1]/30 sm:w-52"
              >
                <option value="ALL">All Tournaments</option>
                {tournamentOptions.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>
      </section>

      {/* Matches Grid */}
      {loading ? (
        <div className="flex min-h-[200px] items-center justify-center rounded-2xl border border-slate-200/80 bg-white p-8">
          <div className="flex items-center gap-3 text-sm font-medium text-[#547792]">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#94B4C1] border-t-[#213448]" />
            Loading matches...
          </div>
        </div>
      ) : error ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={loadMatches}
            className="cursor-pointer text-xs font-semibold underline hover:text-red-900"
          >
            Retry
          </button>
        </div>
      ) : filteredMatches.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <p className="text-sm font-semibold text-[#213448]">
            {matches.length === 0 ? 'No matches available yet' : 'No matches match your filters'}
          </p>
          <p className="mx-auto mt-1.5 max-w-lg text-xs leading-relaxed text-[#547792]">
            {matches.length === 0
              ? 'Matches created or scheduled inside your tournaments will appear here automatically.'
              : 'Try clearing the search query or selecting a different status filter.'}
          </p>
        </div>
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          {filteredMatches.map((match) => {
            const statusMeta = STATUS_BADGE_MAP[match.status] || STATUS_BADGE_MAP.SCHEDULED;
            const kickoff = formatMatchKickoff(match.scheduledAt);
            const eventCount = match._count?.events ?? 0;
            const { homeNameClass, awayNameClass, homeScoreClass, awayScoreClass } =
              getFinishedMatchWeightClasses(match);

            return (
              <article
                key={match.id}
                className={`group flex min-w-0 flex-col justify-between overflow-hidden rounded-2xl border bg-white p-4 transition hover:border-[#94B4C1] hover:shadow-sm sm:p-5 ${
                  match.status === 'LIVE'
                    ? 'border-emerald-400 ring-2 ring-emerald-200/70'
                    : 'border-slate-200/80'
                }`}
              >
                <Link to={`/dashboard/matches/${match.id}`} className="block focus:outline-none">
                  {/* Clean Meta Row */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-[#213448]">
                        {match.tournament?.name || 'Tournament'}
                        {match.group?.name ? ` · ${match.group.name}` : ''}
                      </p>
                      <p className="text-[11px] text-[#547792]">
                        {(match.stage || 'MATCH').replace(/_/g, ' ')} · Round {match.roundNumber}
                        {match.legNumber ? ` · Leg ${match.legNumber}` : ''}
                      </p>
                    </div>

                    <span
                      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${statusMeta.classes}`}
                    >
                      {match.status === 'LIVE' && (
                        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-600" />
                      )}
                      {statusMeta.label}
                    </span>
                  </div>

                  {/* Teams & Scoreboard */}
                  <div className="py-4">
                    {/* Mobile (<sm): stacked rows */}
                    <div className="space-y-2 sm:hidden">
                      <div className="flex items-center justify-between gap-2.5 rounded-xl bg-[#F7F9FB] px-3 py-2">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <TeamCrest team={match.homeTeam} size="sm" />
                          <p className={`line-clamp-2 break-words text-sm text-[#213448] ${homeNameClass}`}>
                            {match.homeTeam?.name || 'Home'}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 rounded-lg bg-[#213448] px-2.5 py-1 text-sm text-[#EAE0CF] tabular-nums ${homeScoreClass}`}
                        >
                          {match.homeScore ?? 0}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2.5 rounded-xl bg-[#F7F9FB] px-3 py-2">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <TeamCrest team={match.awayTeam} size="sm" />
                          <p className={`line-clamp-2 break-words text-sm text-[#213448] ${awayNameClass}`}>
                            {match.awayTeam?.name || 'Away'}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 rounded-lg bg-[#213448] px-2.5 py-1 text-sm text-[#EAE0CF] tabular-nums ${awayScoreClass}`}
                        >
                          {match.awayScore ?? 0}
                        </span>
                      </div>
                    </div>

                    {/* Tablet & Desktop (sm+): clean 3-column scoreboard */}
                    <div className="hidden items-center gap-3 sm:grid sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
                      <div className="flex min-w-0 items-center justify-end gap-2.5 text-right">
                        <p
                          className={`line-clamp-2 break-words text-sm leading-snug text-[#213448] ${homeNameClass}`}
                        >
                          {match.homeTeam?.name || 'Home'}
                        </p>
                        <TeamCrest team={match.homeTeam} size="sm" />
                      </div>

                      <div className="shrink-0 justify-self-center rounded-xl bg-[#213448] px-3.5 py-1.5 text-center">
                        <span className="inline-flex items-center gap-1 text-sm tracking-wider text-[#EAE0CF] tabular-nums">
                          <span className={homeScoreClass}>{match.homeScore ?? 0}</span>
                          <span className="font-normal opacity-80">–</span>
                          <span className={awayScoreClass}>{match.awayScore ?? 0}</span>
                        </span>
                      </div>

                      <div className="flex min-w-0 items-center justify-start gap-2.5 text-left">
                        <TeamCrest team={match.awayTeam} size="sm" />
                        <p
                          className={`line-clamp-2 break-words text-sm leading-snug text-[#213448] ${awayNameClass}`}
                        >
                          {match.awayTeam?.name || 'Away'}
                        </p>
                      </div>
                    </div>
                  </div>
                </Link>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs">
                  <span className="text-[#547792]">
                    {kickoff ? kickoff.full : 'Not scheduled yet'}
                    {eventCount > 0 ? ` · ${eventCount} event${eventCount === 1 ? '' : 's'}` : ''}
                  </span>

                  <div className="flex items-center gap-2.5">
                    <Link
                      to={`/dashboard/matches/${match.id}`}
                      className="font-semibold text-[#213448] transition-transform group-hover:translate-x-0.5"
                    >
                      {match.canManage && match.status !== 'FINISHED'
                        ? 'Manage match →'
                        : 'Open match →'}
                    </Link>

                    {canManageAny && match.canManage && (
                      <button
                        type="button"
                        data-testid={`matches-page-delete-${match.id}`}
                        onClick={() => {
                          setDeleteMatchError('');
                          setDeleteTarget(match);
                        }}
                        className="cursor-pointer rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-bold text-red-700 transition hover:border-red-300 hover:bg-red-100"
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <ConfirmDeleteMatchModal
        open={Boolean(deleteTarget)}
        match={deleteTarget}
        deleting={deletingMatch}
        error={deleteMatchError}
        onConfirm={handleConfirmDeleteMatch}
        onCancel={() => {
          if (!deletingMatch) {
            setDeleteMatchError('');
            setDeleteTarget(null);
          }
        }}
      />
    </div>
  );
}
