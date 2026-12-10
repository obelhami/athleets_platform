import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useOutletContext, useSearchParams } from 'react-router-dom';
import { Button } from '../../components/Button';
import { PlayerAvatar } from '../../components/tournament/TournamentVisuals';
import { activateMarket, getMarketStatus, getTournaments } from '../../services/auth';
import { useToast } from '../../context/ToastContext';
import { ROLES } from '../../utils/permissions';
import { getStatusBadgeStyle } from '../../utils/tournamentTheme';

const DURATION_PRESETS = [
  { id: '15m', label: '15 Min', days: 0, hours: 0, minutes: 15 },
  { id: '1h', label: '1 Hour', days: 0, hours: 1, minutes: 0 },
  { id: '6h', label: '6 Hours', days: 0, hours: 6, minutes: 0 },
  { id: '24h', label: '24 Hours', days: 1, hours: 0, minutes: 0 },
  { id: '3d', label: '3 Days', days: 3, hours: 0, minutes: 0 },
  { id: '7d', label: '7 Days', days: 7, hours: 0, minutes: 0 },
];

const MAX_DURATION_SECONDS = 365 * 24 * 60 * 60;

function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function formatDurationLabel(totalSeconds) {
  const secs = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  if (secs === 0) return '0 seconds';
  const days = Math.floor(secs / 86400);
  const hours = Math.floor((secs % 86400) / 3600);
  const minutes = Math.floor((secs % 3600) / 60);
  const seconds = secs % 60;

  const parts = [];
  if (days > 0) parts.push(`${days} day${days === 1 ? '' : 's'}`);
  if (hours > 0) parts.push(`${hours} hour${hours === 1 ? '' : 's'}`);
  if (minutes > 0) parts.push(`${minutes} min${minutes === 1 ? '' : 's'}`);
  if (seconds > 0 && days === 0) parts.push(`${seconds} sec${seconds === 1 ? '' : 's'}`);
  return parts.join(', ');
}

function splitRemaining(remainingMs) {
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return { totalSeconds, days, hours, minutes, seconds };
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

function formatActorName(actor) {
  if (!actor) return 'Administrator';
  const full = `${actor.firstName || ''} ${actor.lastName || ''}`.trim();
  return full || (actor.intraLogin ? `@${actor.intraLogin}` : 'Administrator');
}

export function Market() {
  const { user } = useOutletContext();
  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryTournamentId = searchParams.get('tournamentId') || '';

  const [tournaments, setTournaments] = useState([]);
  const [loadingTournaments, setLoadingTournaments] = useState(true);
  const [tournamentsError, setTournamentsError] = useState('');
  const [selectedTournamentId, setSelectedTournamentId] = useState(queryTournamentId);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [canManage, setCanManage] = useState(false);
  const [market, setMarket] = useState(null);
  const [lastMarket, setLastMarket] = useState(null);
  const [history, setHistory] = useState([]);
  const [serverOffsetMs, setServerOffsetMs] = useState(0);
  const [nowTick, setNowTick] = useState(() => Date.now());

  // Duration configurator state (used only when CLOSED)
  const [daysInput, setDaysInput] = useState('0');
  const [hoursInput, setHoursInput] = useState('1');
  const [minutesInput, setMinutesInput] = useState('0');
  const [validationError, setValidationError] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [activating, setActivating] = useState(false);

  const expiredSyncTriggeredRef = useRef(false);

  // Load tournaments accessible to this SUPER_USER / BDS
  const loadTournamentsList = useCallback(async () => {
    setLoadingTournaments(true);
    setTournamentsError('');
    try {
      const data = await getTournaments();
      const all = Array.isArray(data?.tournaments) ? data.tournaments : [];
      // Prioritize tournaments the BDS actually owns/manages
      const manageable =
        user?.role === ROLES.BDS
          ? all.filter((t) => t.bdsId === user.id && t.campus === user.campus)
          : all;
      const list = manageable.length > 0 ? manageable : all;
      setTournaments(list);

      setSelectedTournamentId((prev) => {
        if (queryTournamentId && list.some((t) => t.id === queryTournamentId)) {
          return queryTournamentId;
        }
        if (prev && list.some((t) => t.id === prev)) {
          return prev;
        }
        return list[0]?.id || '';
      });
    } catch (err) {
      setTournamentsError(err.message || 'Unable to load tournaments.');
    } finally {
      setLoadingTournaments(false);
    }
  }, [user?.role, user?.id, user?.campus, queryTournamentId]);

  useEffect(() => {
    loadTournamentsList();
  }, [loadTournamentsList]);

  // Keep URL query param synced when tournament selection changes
  useEffect(() => {
    if (selectedTournamentId && selectedTournamentId !== queryTournamentId) {
      setSearchParams({ tournamentId: selectedTournamentId }, { replace: true });
    }
  }, [selectedTournamentId, queryTournamentId, setSearchParams]);

  const selectedTournament = useMemo(
    () => tournaments.find((t) => t.id === selectedTournamentId) || null,
    [tournaments, selectedTournamentId]
  );

  const applyServerSnapshot = useCallback((data) => {
    const serverMs = data?.serverNow ? Date.parse(data.serverNow) : Date.now();
    const localMs = Date.now();
    if (!Number.isNaN(serverMs)) {
      setServerOffsetMs(serverMs - localMs);
    }
    setNowTick(localMs);
    setCanManage(Boolean(data?.canManage));
    setMarket(data?.status === 'OPEN' && data?.market ? data.market : null);
    setLastMarket(data?.lastMarket || null);
    setHistory(Array.isArray(data?.history) ? data.history : []);
    expiredSyncTriggeredRef.current = false;
  }, []);

  const loadMarket = useCallback(
    async ({ silent = false } = {}) => {
      if (!selectedTournamentId) {
        setMarket(null);
        setLastMarket(null);
        setHistory([]);
        setCanManage(false);
        return;
      }

      if (!silent) {
        setLoading(true);
        setError('');
      }
      try {
        const data = await getMarketStatus(selectedTournamentId);
        applyServerSnapshot(data);
      } catch (err) {
        setMarket(null);
        setLastMarket(null);
        setHistory([]);
        setError(err.message || 'Unable to load tournament market status.');
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [selectedTournamentId, applyServerSnapshot]
  );

  useEffect(() => {
    setError('');
    setSuccess('');
    setMarket(null);
    setLastMarket(null);
    setHistory([]);
    if (selectedTournamentId) {
      loadMarket();
    }
  }, [selectedTournamentId, loadMarket]);

  // Live 1-second countdown ticker while selected tournament's market is OPEN
  useEffect(() => {
    if (!market?.closesAt) return undefined;
    const interval = window.setInterval(() => {
      setNowTick(Date.now());
    }, 1000);
    return () => window.clearInterval(interval);
  }, [market?.closesAt]);

  // Close confirmation modal on Escape
  useEffect(() => {
    if (!confirmOpen) return undefined;
    function handleKey(event) {
      if (event.key === 'Escape' && !activating) setConfirmOpen(false);
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [confirmOpen, activating]);

  // Compute remaining time using server-synchronized clock + persisted closesAt
  const remainingMs = useMemo(() => {
    if (!market?.closesAt) return 0;
    const closesAtMs = Date.parse(market.closesAt);
    if (Number.isNaN(closesAtMs)) return 0;
    const authoritativeNowMs = nowTick + serverOffsetMs;
    return Math.max(0, closesAtMs - authoritativeNowMs);
  }, [market?.closesAt, nowTick, serverOffsetMs]);

  const isOpen = Boolean(market && market.status === 'OPEN' && remainingMs > 0);
  const countdown = useMemo(() => splitRemaining(remainingMs), [remainingMs]);

  // Automatically re-sync with backend the moment the countdown hits 0 so server persists CLOSED
  useEffect(() => {
    if (market && market.status === 'OPEN' && remainingMs === 0 && !expiredSyncTriggeredRef.current) {
      expiredSyncTriggeredRef.current = true;
      setMarket(null);
      loadMarket({ silent: true });
    }
  }, [market, remainingMs, loadMarket]);

  const elapsedPct = useMemo(() => {
    if (!isOpen || !market?.durationSeconds) return 0;
    const totalMs = market.durationSeconds * 1000;
    const elapsedMs = Math.max(0, totalMs - remainingMs);
    return Math.min(100, Math.round((elapsedMs / totalMs) * 100));
  }, [isOpen, market?.durationSeconds, remainingMs]);

  // Validate configured duration
  const parsedDuration = useMemo(() => {
    const d = daysInput === '' ? 0 : Number(daysInput);
    const h = hoursInput === '' ? 0 : Number(hoursInput);
    const m = minutesInput === '' ? 0 : Number(minutesInput);
    if (
      !Number.isInteger(d) ||
      !Number.isInteger(h) ||
      !Number.isInteger(m) ||
      d < 0 ||
      h < 0 ||
      m < 0
    ) {
      return {
        valid: false,
        totalSeconds: 0,
        error: 'Days, hours, and minutes must be non-negative whole numbers.',
      };
    }
    const totalSeconds = d * 86400 + h * 3600 + m * 60;
    if (totalSeconds < 60) {
      return { valid: false, totalSeconds, error: 'Select a market duration of at least 1 minute.' };
    }
    if (totalSeconds > MAX_DURATION_SECONDS) {
      return { valid: false, totalSeconds, error: 'Market duration cannot exceed 365 days.' };
    }
    return { valid: true, totalSeconds, error: '' };
  }, [daysInput, hoursInput, minutesInput]);

  function applyPreset(preset) {
    setDaysInput(String(preset.days));
    setHoursInput(String(preset.hours));
    setMinutesInput(String(preset.minutes));
    setValidationError('');
    setError('');
  }

  function handleOpenConfirm(event) {
    event.preventDefault();
    setError('');
    setSuccess('');
    if (!selectedTournamentId) {
      setValidationError('Select a tournament first.');
      return;
    }
    if (!parsedDuration.valid) {
      setValidationError(parsedDuration.error);
      return;
    }
    setValidationError('');
    setConfirmOpen(true);
  }

  async function handleConfirmActivate() {
    if (activating || !parsedDuration.valid || !selectedTournamentId) return;
    setActivating(true);
    setError('');
    setSuccess('');
    try {
      const data = await activateMarket({
        tournamentId: selectedTournamentId,
        durationSeconds: parsedDuration.totalSeconds,
      });
      setConfirmOpen(false);
      const okMsg =
        data?.message || `Market opened for ${selectedTournament?.name || 'tournament'}.`;
      setSuccess(okMsg);
      toast.success(okMsg);
      await loadMarket({ silent: true });
    } catch (err) {
      setConfirmOpen(false);
      const errMsg = err.message || 'Failed to open tournament market.';
      setError(errMsg);
      toast.error(errMsg);
      await loadMarket({ silent: true });
    } finally {
      setActivating(false);
    }
  }

  const tournamentStatusStyle = selectedTournament
    ? getStatusBadgeStyle(selectedTournament.status)
    : null;
  const isTournamentClosedForMarket =
    selectedTournament &&
    (selectedTournament.status === 'COMPLETED' || selectedTournament.status === 'CANCELLED');

  return (
    <div className="space-y-6">
      {/* Tournament-Specific Market Control Hero */}
      <section className="relative overflow-hidden rounded-2xl border border-[#213448]/15 bg-gradient-to-br from-[#142038] via-[#213448] to-[#2c4761] px-5 py-6 text-white shadow-md sm:px-7">
        <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#94B4C1] via-[#EAE0CF] to-[#547792]" />

        <div className="relative flex flex-col gap-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-block rounded-full border border-[#94B4C1]/40 bg-white/10 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#EAE0CF]">
                  Tournament Market Control
                </span>
                {selectedTournament && (
                  <span
                    data-testid="market-page-status-badge"
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-0.5 text-[11px] font-extrabold uppercase tracking-wider ${
                      isOpen
                        ? 'border-emerald-300 bg-emerald-400 text-[#213448]'
                        : 'border-white/25 bg-white/10 text-[#EAE0CF]'
                    }`}
                  >
                    <span
                      className={`h-2 w-2 rounded-full ${
                        isOpen ? 'animate-pulse bg-emerald-900' : 'bg-[#94B4C1]'
                      }`}
                    />
                    {loading ? 'Checking...' : isOpen ? 'OPEN' : 'CLOSED'}
                  </span>
                )}
              </div>

              <h2
                data-testid="market-selected-tournament-name"
                className="break-words text-2xl font-extrabold tracking-tight text-white sm:text-3xl"
              >
                {selectedTournament ? selectedTournament.name : 'Select a Tournament'}
              </h2>
              <p className="max-w-2xl text-xs leading-relaxed text-[#94B4C1] sm:text-sm">
                Each tournament has its own independent market session. Opening a market notifies
                only that tournament&apos;s participating players and captains, plus a 15-minute
                closing reminder.
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              {selectedTournament && (
                <Link
                  to={`/dashboard/tournaments/${selectedTournament.id}`}
                  className="inline-flex min-h-[40px] items-center justify-center rounded-lg border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-bold text-[#EAE0CF] transition hover:bg-white/20"
                >
                  Open Tournament &rarr;
                </Link>
              )}
              <button
                type="button"
                onClick={() => loadMarket()}
                disabled={loading || !selectedTournamentId}
                className="inline-flex min-h-[40px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-4 py-2 text-xs font-bold text-white transition hover:bg-white/20 disabled:opacity-60"
              >
                <span>{loading ? 'Syncing...' : 'Refresh'}</span>
              </button>
            </div>
          </div>

          {/* Tournament Switcher Bar */}
          <div className="flex flex-col gap-3 rounded-xl border border-white/15 bg-white/5 p-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 flex-1 space-y-1">
              <label
                htmlFor="market-tournament-selector"
                className="block text-[10px] font-bold uppercase tracking-widest text-[#94B4C1]"
              >
                Selected Tournament
              </label>
              {loadingTournaments ? (
                <p className="text-xs text-[#EAE0CF]">Loading tournaments...</p>
              ) : tournaments.length === 0 ? (
                <p className="text-xs text-[#EAE0CF]">No tournaments available.</p>
              ) : (
                <select
                  id="market-tournament-selector"
                  data-testid="market-tournament-select"
                  value={selectedTournamentId}
                  onChange={(e) => setSelectedTournamentId(e.target.value)}
                  className="w-full max-w-md rounded-lg border border-white/25 bg-[#182736] px-3 py-2 text-sm font-bold text-[#EAE0CF] focus:border-[#EAE0CF] focus:outline-none"
                >
                  {tournaments.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.campus} · {t.format})
                    </option>
                  ))}
                </select>
              )}
            </div>

            {selectedTournament && tournamentStatusStyle && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-full border border-white/15 bg-white/10 px-2.5 py-1 font-semibold text-[#EAE0CF]">
                  {selectedTournament.campus} Campus
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-bold ${tournamentStatusStyle.classes}`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${tournamentStatusStyle.dot}`} />
                  {tournamentStatusStyle.label}
                </span>
              </div>
            )}
          </div>
        </div>
      </section>

      {tournamentsError && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
        >
          {tournamentsError}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
        >
          {error}
        </div>
      )}
      {success && (
        <div
          role="status"
          className="rounded-xl border border-[#94B4C1] bg-[#EAE0CF]/45 px-4 py-3 text-sm font-semibold text-[#213448]"
        >
          {success}
        </div>
      )}

      {/* No Tournaments Empty State */}
      {!loadingTournaments && tournaments.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <h3 className="text-base font-extrabold text-[#213448]">No Tournaments Available</h3>
          <p className="mx-auto mt-1 max-w-md text-xs text-[#547792]">
            Create a tournament first to open and manage its dedicated market session.
          </p>
          <div className="mt-4">
            <Link
              to="/dashboard/tournaments"
              className="inline-flex min-h-[40px] items-center justify-center rounded-xl bg-[#213448] px-4 py-2 text-xs font-bold text-[#EAE0CF] hover:bg-[#547792]"
            >
              Go to Tournaments &rarr;
            </Link>
          </div>
        </div>
      ) : loading ? (
        <div className="flex min-h-[220px] items-center justify-center rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
          <div className="flex items-center gap-3 text-sm font-semibold text-[#213448]">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#94B4C1] border-t-[#213448]" />
            Loading {selectedTournament?.name || 'tournament'} market...
          </div>
        </div>
      ) : isOpen ? (
        /* OPEN MARKET STATE FOR SELECTED TOURNAMENT */
        <section
          data-testid="market-open-panel"
          className="overflow-hidden rounded-2xl border-2 border-emerald-300 bg-white shadow-sm"
        >
          <div className="flex flex-col gap-3 border-b border-emerald-100 bg-emerald-50/70 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2.5">
              <span className="h-3 w-3 animate-pulse rounded-full bg-emerald-500" />
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
                  Active Tournament Market · {selectedTournament?.name}
                </p>
                <h3 className="text-lg font-extrabold text-[#213448]">
                  Market is Currently OPEN
                </h3>
              </div>
            </div>
            <span className="w-fit rounded-full border border-emerald-300 bg-white px-3 py-1 text-xs font-extrabold text-emerald-800">
              Duration: {formatDurationLabel(market.durationSeconds)}
            </span>
          </div>

          <div className="space-y-6 p-5 sm:p-7">
            {/* Live Countdown Grid */}
            <div className="rounded-2xl border border-[#213448]/15 bg-gradient-to-br from-[#213448] to-[#2c4761] p-5 text-white shadow-inner sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] font-bold uppercase tracking-widest text-[#94B4C1]">
                  Time Remaining — {selectedTournament?.name}
                </p>
                <p className="text-xs font-semibold text-[#EAE0CF]">
                  Closes {formatDateTime(market.closesAt)}
                </p>
              </div>

              <div
                data-testid="market-live-countdown"
                className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4"
              >
                {[
                  { label: 'Days', value: pad2(countdown.days) },
                  { label: 'Hours', value: pad2(countdown.hours) },
                  { label: 'Minutes', value: pad2(countdown.minutes) },
                  { label: 'Seconds', value: pad2(countdown.seconds) },
                ].map((unit) => (
                  <div
                    key={unit.label}
                    className="rounded-xl border border-white/15 bg-white/10 px-3 py-4 text-center backdrop-blur-xs"
                  >
                    <p className="font-mono text-3xl font-black tracking-tight text-[#EAE0CF] sm:text-4xl">
                      {unit.value}
                    </p>
                    <p className="mt-1 text-[10px] font-bold uppercase tracking-widest text-[#94B4C1]">
                      {unit.label}
                    </p>
                  </div>
                ))}
              </div>

              <div className="mt-5 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-semibold text-[#94B4C1]">
                  <span>Session Progress</span>
                  <span className="text-[#EAE0CF]">{elapsedPct}% elapsed</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-white/15">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#94B4C1] to-[#EAE0CF] transition-all duration-700"
                    style={{ width: `${elapsedPct}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Authoritative Timestamps & Metadata */}
            <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <dt className="text-[11px] font-bold uppercase tracking-wider text-[#547792]">
                  Market Status
                </dt>
                <dd className="mt-1 text-base font-extrabold text-emerald-700">OPEN</dd>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <dt className="text-[11px] font-bold uppercase tracking-wider text-[#547792]">
                  Opened At
                </dt>
                <dd className="mt-1 text-sm font-bold text-[#213448]">
                  {formatDateTime(market.activatedAt)}
                </dd>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <dt className="text-[11px] font-bold uppercase tracking-wider text-[#547792]">
                  Closes At
                </dt>
                <dd className="mt-1 text-sm font-bold text-[#213448]">
                  {formatDateTime(market.closesAt)}
                </dd>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <dt className="text-[11px] font-bold uppercase tracking-wider text-[#547792]">
                  Opened By
                </dt>
                <dd className="mt-1.5 flex items-center gap-2">
                  {market.activatedBy && (
                    <PlayerAvatar
                      key={market.activatedBy.id}
                      player={market.activatedBy}
                      size="xs"
                    />
                  )}
                  <span className="truncate text-sm font-bold text-[#213448]">
                    {formatActorName(market.activatedBy)}
                  </span>
                </dd>
              </div>
            </dl>
          </div>
        </section>
      ) : (
        /* CLOSED MARKET STATE FOR SELECTED TOURNAMENT */
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Status Overview Card */}
          <section className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:p-6 lg:col-span-5">
            <div className="space-y-4">
              <div className="flex items-center gap-2.5">
                <span className="h-3 w-3 rounded-full bg-slate-400" />
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#547792]">
                    Current Status · {selectedTournament?.name}
                  </p>
                  <h3 className="text-xl font-extrabold text-[#213448]">Market is CLOSED</h3>
                </div>
              </div>

              <p className="text-xs leading-relaxed text-[#547792]">
                No market session is currently active for{' '}
                <strong className="text-[#213448]">{selectedTournament?.name}</strong>.
                {canManage
                  ? ' Configure a duration and open the market to notify participating players and captains.'
                  : ' You have read-only visibility for this tournament.'}
              </p>

              {lastMarket && (
                <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 text-xs">
                  <p className="font-bold uppercase tracking-wider text-[#547792]">
                    Last Market Session
                  </p>
                  <dl className="mt-2 space-y-1.5">
                    <div className="flex justify-between gap-2">
                      <dt className="text-[#547792]">Duration</dt>
                      <dd className="font-bold text-[#213448]">
                        {formatDurationLabel(lastMarket.durationSeconds)}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-[#547792]">Opened</dt>
                      <dd className="font-semibold text-[#213448]">
                        {formatDateTime(lastMarket.activatedAt)}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-[#547792]">Closed</dt>
                      <dd className="font-semibold text-[#213448]">
                        {formatDateTime(lastMarket.closedAt || lastMarket.closesAt)}
                      </dd>
                    </div>
                  </dl>
                </div>
              )}
            </div>
          </section>

          {/* Open Market Form (ONLY shown to authorized SUPER_USER / owning BDS) */}
          <section className="rounded-2xl border-2 border-[#213448] bg-white p-5 shadow-2xs sm:p-6 lg:col-span-7">
            <div className="border-b border-slate-100 pb-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#547792]">
                {selectedTournament?.name} · Market Activation
              </p>
              <h3 className="mt-0.5 text-lg font-extrabold text-[#213448]">
                Open Tournament Market
              </h3>
              <p className="mt-0.5 text-xs text-[#547792]">
                Choose a preset or custom duration. All participating players and captains in{' '}
                <strong className="text-[#213448]">{selectedTournament?.name}</strong> receive an
                opening notification and a 15-minute closing reminder (for sessions over 15 minutes).
              </p>
            </div>

            {!canManage ? (
              <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900">
                Only SUPER_USER or the managing BDS coordinator of this tournament can open its
                market.
              </div>
            ) : isTournamentClosedForMarket ? (
              <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs font-medium text-[#547792]">
                Cannot open the market while the tournament status is{' '}
                <strong>{selectedTournament.status}</strong>.
              </div>
            ) : (
              <form onSubmit={handleOpenConfirm} className="mt-5 space-y-5">
                <div>
                  <p className="text-xs font-bold text-[#213448]">Quick Presets</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {DURATION_PRESETS.map((preset) => {
                      const active =
                        Number(daysInput) === preset.days &&
                        Number(hoursInput) === preset.hours &&
                        Number(minutesInput) === preset.minutes;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => applyPreset(preset)}
                          className={`min-h-[36px] cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                            active
                              ? 'bg-[#213448] text-[#EAE0CF] shadow-xs'
                              : 'border border-slate-200 bg-slate-50 text-[#547792] hover:border-[#94B4C1] hover:text-[#213448]'
                          }`}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="market-duration-days"
                      className="block text-xs font-bold text-[#213448]"
                    >
                      Days
                    </label>
                    <input
                      id="market-duration-days"
                      type="number"
                      min={0}
                      max={365}
                      step={1}
                      value={daysInput}
                      onChange={(e) => {
                        setDaysInput(e.target.value);
                        setValidationError('');
                      }}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm font-semibold text-[#213448] focus:border-[#213448] focus:outline-none focus:ring-2 focus:ring-[#94B4C1]/40"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="market-duration-hours"
                      className="block text-xs font-bold text-[#213448]"
                    >
                      Hours
                    </label>
                    <input
                      id="market-duration-hours"
                      type="number"
                      min={0}
                      max={23}
                      step={1}
                      value={hoursInput}
                      onChange={(e) => {
                        setHoursInput(e.target.value);
                        setValidationError('');
                      }}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm font-semibold text-[#213448] focus:border-[#213448] focus:outline-none focus:ring-2 focus:ring-[#94B4C1]/40"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="market-duration-minutes"
                      className="block text-xs font-bold text-[#213448]"
                    >
                      Minutes
                    </label>
                    <input
                      id="market-duration-minutes"
                      type="number"
                      min={0}
                      max={59}
                      step={1}
                      value={minutesInput}
                      onChange={(e) => {
                        setMinutesInput(e.target.value);
                        setValidationError('');
                      }}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm font-semibold text-[#213448] focus:border-[#213448] focus:outline-none focus:ring-2 focus:ring-[#94B4C1]/40"
                    />
                  </div>
                </div>

                {validationError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700"
                  >
                    {validationError}
                  </div>
                )}

                {parsedDuration.valid && (
                  <div className="rounded-xl border border-[#94B4C1]/60 bg-[#EAE0CF]/35 px-4 py-3 text-xs text-[#213448]">
                    <p className="font-bold">
                      Tournament: {selectedTournament?.name} · Duration:{' '}
                      {formatDurationLabel(parsedDuration.totalSeconds)}
                    </p>
                    <p className="mt-0.5 text-[#547792]">
                      Exact opening and closing timestamps will be assigned by the server when you
                      confirm.
                    </p>
                  </div>
                )}

                <Button
                  type="submit"
                  data-testid="open-market-button"
                  disabled={!parsedDuration.valid || activating}
                >
                  Open Market
                </Button>
              </form>
            )}
          </section>
        </div>
      )}

      {/* Recent Closed Market History for Selected Tournament */}
      {!loading && history.length > 0 && (
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
          <div className="border-b border-slate-100 bg-slate-50/80 px-5 py-3.5">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#547792]">
              {selectedTournament?.name} · Audit Log
            </p>
            <h3 className="mt-0.5 text-base font-extrabold text-[#213448]">
              Recent Market Sessions ({history.length})
            </h3>
          </div>

          <div className="divide-y divide-slate-100 p-4 sm:p-5">
            {history.map((session) => (
              <div
                key={session.id}
                className="flex flex-col justify-between gap-2.5 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full border border-slate-300 bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#547792]">
                      CLOSED
                    </span>
                    <span className="text-sm font-bold text-[#213448]">
                      {formatDurationLabel(session.durationSeconds)}
                    </span>
                  </div>
                  <p className="text-xs text-[#547792]">
                    Opened {formatDateTime(session.activatedAt)} &rarr; Closed{' '}
                    {formatDateTime(session.closedAt || session.closesAt)}
                  </p>
                </div>

                {session.activatedBy && (
                  <div className="flex shrink-0 items-center gap-2 text-xs text-[#547792]">
                    <PlayerAvatar
                      key={session.activatedBy.id}
                      player={session.activatedBy}
                      size="xs"
                    />
                    <span className="font-semibold text-[#213448]">
                      {formatActorName(session.activatedBy)}
                    </span>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Confirmation Dialog before Opening Market */}
      {confirmOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-market-activate-title"
          data-testid="market-confirm-dialog"
          onClick={() => {
            if (!activating) setConfirmOpen(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#213448]/60 p-3 backdrop-blur-[2px] sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
          >
            <div className="shrink-0 bg-[#213448] px-4 py-3.5 text-white sm:px-5 sm:py-4">
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#94B4C1]">
                Confirm Tournament Market Opening
              </p>
              <h3
                id="confirm-market-activate-title"
                className="mt-0.5 text-base font-extrabold sm:text-lg"
              >
                Open Market for {selectedTournament?.name}?
              </h3>
            </div>

            <div className="space-y-4 overflow-y-auto p-4 text-sm text-[#213448] sm:p-5">
              <div className="rounded-xl border border-[#94B4C1]/60 bg-[#EAE0CF]/35 p-4 text-center">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#547792]">
                  {selectedTournament?.name} · Selected Duration
                </p>
                <p className="mt-1 text-lg font-extrabold text-[#213448]">
                  {formatDurationLabel(parsedDuration.totalSeconds)}
                </p>
              </div>

              <p className="text-xs leading-relaxed text-[#547792]">
                The market for <strong>{selectedTournament?.name}</strong> will immediately switch
                to <strong>OPEN</strong>, notify participating players and captains, and begin
                counting down using the server&apos;s authoritative clock. Other tournaments will
                not be affected.
              </p>

              <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-3 sm:flex-row sm:justify-end">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={activating}
                  onClick={() => setConfirmOpen(false)}
                  className="sm:!w-auto"
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  size="sm"
                  data-testid="market-confirm-submit"
                  loading={activating}
                  onClick={handleConfirmActivate}
                  className="sm:!w-auto"
                >
                  {activating ? 'Opening...' : 'Confirm & Open Market'}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
