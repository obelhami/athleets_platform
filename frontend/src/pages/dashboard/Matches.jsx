import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { TeamCrest } from '../../components/tournament/TournamentVisuals';
import { getMatches } from '../../services/auth';
import { formatMatchKickoff } from '../../utils/matchSchedule';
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
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [tournamentFilter, setTournamentFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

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

  return (
    <div className="space-y-6">
      {/* Matchday Hero Header */}
      <section className="relative overflow-hidden rounded-2xl border border-slate-200 bg-gradient-to-br from-[#213448] via-[#2b4560] to-[#213448] px-5 py-6 text-white shadow-sm sm:px-7">
        <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#94B4C1] via-[#EAE0CF] to-[#547792]" />
        <div className="relative flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 space-y-1.5">
            <span className="inline-block rounded-full border border-[#94B4C1]/40 bg-white/10 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#EAE0CF]">
              Athleets Match Center
            </span>
            <h2 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              Tournament Matches
            </h2>
            <p className="max-w-2xl text-xs leading-relaxed text-[#94B4C1] sm:text-sm">
              {canManageAny
                ? 'Select any match to open its live Match Control Center, record goals, assists, yellow and red cards, and finalize results.'
                : 'Follow live match scores, kickoff schedules, timelines, goals, and official tournament results.'}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-2.5">
            <div className="min-w-0 rounded-xl border border-white/15 bg-white/5 px-2.5 py-2 text-center sm:px-3.5">
              <p className="truncate text-[9px] font-bold uppercase tracking-wider text-[#94B4C1] sm:text-[10px]">
                Live
              </p>
              <p className="text-base font-extrabold text-emerald-300">{counts.live}</p>
            </div>
            <div className="min-w-0 rounded-xl border border-white/15 bg-white/5 px-2.5 py-2 text-center sm:px-3.5">
              <p className="truncate text-[9px] font-bold uppercase tracking-wider text-[#94B4C1] sm:text-[10px]">
                Scheduled
              </p>
              <p className="text-base font-extrabold text-[#EAE0CF]">{counts.scheduled}</p>
            </div>
            <div className="min-w-0 rounded-xl border border-white/15 bg-white/5 px-2.5 py-2 text-center sm:px-3.5">
              <p className="truncate text-[9px] font-bold uppercase tracking-wider text-[#94B4C1] sm:text-[10px]">
                Finished
              </p>
              <p className="text-base font-extrabold text-white">{counts.finished}</p>
            </div>
            <button
              type="button"
              onClick={loadMatches}
              disabled={loading}
              className="col-span-3 inline-flex min-h-[40px] items-center justify-center rounded-lg border border-white/25 bg-white/10 px-4 py-2 text-xs font-bold text-white transition hover:bg-white/20 disabled:opacity-60 sm:col-span-1"
            >
              {loading ? 'Syncing...' : 'Refresh'}
            </button>
          </div>
        </div>
      </section>

      {/* Filters */}
      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'ALL', label: `All (${counts.total})` },
              { id: 'LIVE', label: `LIVE (${counts.live})` },
              { id: 'SCHEDULED', label: `SCHEDULED (${counts.scheduled})` },
              { id: 'FINISHED', label: `FINISHED (${counts.finished})` },
            ].map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setStatusFilter(pill.id)}
                className={`min-h-[36px] rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                  statusFilter === pill.id
                    ? 'bg-[#213448] text-[#EAE0CF]'
                    : 'border border-slate-200 bg-slate-50 text-[#547792] hover:border-[#94B4C1] hover:text-[#213448]'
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
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-[#213448] placeholder:text-slate-400 focus:border-[#213448] focus:outline-none sm:w-52"
            />
            {tournamentOptions.length > 0 && (
              <select
                value={tournamentFilter}
                onChange={(e) => setTournamentFilter(e.target.value)}
                aria-label="Filter by tournament"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-[#213448] focus:border-[#213448] focus:outline-none sm:w-52"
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
        <div className="flex min-h-[200px] items-center justify-center rounded-2xl border border-slate-200 bg-white p-8 shadow-2xs">
          <div className="flex items-center gap-3 text-sm font-semibold text-[#547792]">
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
            className="text-xs font-bold underline hover:text-red-900"
          >
            Retry
          </button>
        </div>
      ) : filteredMatches.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <p className="text-sm font-bold text-[#213448]">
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

            return (
              <Link
                key={match.id}
                to={`/dashboard/matches/${match.id}`}
                className={`group flex min-w-0 flex-col justify-between overflow-hidden rounded-2xl border bg-white shadow-2xs transition hover:shadow-md ${
                  match.status === 'LIVE'
                    ? 'border-emerald-400 ring-2 ring-emerald-200/70'
                    : 'border-slate-200 hover:border-[#547792]'
                }`}
              >
                {/* Top Competition Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 bg-[#213448] px-3.5 py-2.5 text-white sm:px-4">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-extrabold text-[#EAE0CF]">
                      {match.tournament?.name || 'Tournament'}
                      {match.group?.name ? ` · ${match.group.name}` : ''}
                    </p>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#94B4C1]">
                      {(match.stage || 'MATCH').replace(/_/g, ' ')} · Round {match.roundNumber}
                      {match.legNumber ? ` · Leg ${match.legNumber}` : ''}
                    </p>
                  </div>

                  <span
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${statusMeta.classes}`}
                  >
                    {match.status === 'LIVE' && (
                      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-600" />
                    )}
                    {statusMeta.label}
                  </span>
                </div>

                {/* Teams & Scoreboard */}
                <div className="space-y-3.5 p-3.5 sm:space-y-4 sm:p-5">
                  {/* Mobile (<sm): stacked club rows with crisp right-aligned scores */}
                  <div className="space-y-2 sm:hidden">
                    <div className="flex items-center justify-between gap-2.5 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <TeamCrest team={match.homeTeam} size="sm" />
                        <div className="min-w-0">
                          <p className="line-clamp-2 break-words text-sm font-extrabold leading-tight text-[#213448]">
                            {match.homeTeam?.name || 'Home'}
                          </p>
                          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#547792]">
                            Home
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 rounded-lg bg-[#213448] px-2.5 py-1 text-base font-extrabold text-[#EAE0CF]">
                        {match.homeScore ?? 0}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2.5 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <TeamCrest team={match.awayTeam} size="sm" />
                        <div className="min-w-0">
                          <p className="line-clamp-2 break-words text-sm font-extrabold leading-tight text-[#213448]">
                            {match.awayTeam?.name || 'Away'}
                          </p>
                          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#547792]">
                            Away
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 rounded-lg bg-[#213448] px-2.5 py-1 text-base font-extrabold text-[#EAE0CF]">
                        {match.awayScore ?? 0}
                      </span>
                    </div>
                  </div>

                  {/* Tablet & Desktop (sm+): broadcast 3-column scoreboard */}
                  <div className="hidden items-center gap-3 sm:grid sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <TeamCrest team={match.homeTeam} size="md" />
                      <div className="min-w-0">
                        <p className="line-clamp-2 break-words text-sm font-extrabold leading-snug text-[#213448]">
                          {match.homeTeam?.name || 'Home'}
                        </p>
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-[#547792]">
                          Home
                        </p>
                      </div>
                    </div>

                    <div className="shrink-0 justify-self-center rounded-xl bg-[#213448] px-4 py-2 text-center shadow-xs">
                      <span className="text-lg font-extrabold tracking-wider text-[#EAE0CF]">
                        {match.homeScore ?? 0} – {match.awayScore ?? 0}
                      </span>
                    </div>

                    <div className="flex min-w-0 flex-row-reverse items-center justify-start gap-2.5">
                      <TeamCrest team={match.awayTeam} size="md" />
                      <div className="min-w-0 text-right">
                        <p className="line-clamp-2 break-words text-sm font-extrabold leading-snug text-[#213448]">
                          {match.awayTeam?.name || 'Away'}
                        </p>
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-[#547792]">
                          Away
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs">
                    <span className="font-semibold text-[#547792]">
                      {kickoff ? kickoff.full : 'Not scheduled yet'}
                      {eventCount > 0 ? ` · ${eventCount} event${eventCount === 1 ? '' : 's'}` : ''}
                    </span>

                    <span className="font-extrabold text-[#213448] transition group-hover:translate-x-0.5">
                      {match.canManage && match.status !== 'FINISHED'
                        ? 'Manage Match →'
                        : 'Open Match Center →'}
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
