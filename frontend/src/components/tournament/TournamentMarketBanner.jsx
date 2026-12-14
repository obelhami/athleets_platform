import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { getMarketStatus } from '../../services/auth';

function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatRemaining(remainingMs) {
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (n) => String(n).padStart(2, '0');
  if (days > 0) return `${days}d ${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`;
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

/**
 * Displays the live tournament-specific MarketSession status and server-synced countdown.
 * For PLAYER/CAPTAIN participants, strictly read-only (no management buttons).
 * For authorized BDS/SUPER_USER organizers, links directly to /dashboard/market?tournamentId=...
 */
export function TournamentMarketBanner({ tournament, canManage = false, enabled = true }) {
  const [loading, setLoading] = useState(Boolean(enabled && tournament?.id));
  const [market, setMarket] = useState(null);
  const [serverOffsetMs, setServerOffsetMs] = useState(0);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const expiredSyncRef = useRef(false);

  const loadStatus = useCallback(
    async ({ silent = false } = {}) => {
      if (!enabled || !tournament?.id) return;
      if (!silent) setLoading(true);
      try {
        const data = await getMarketStatus(tournament.id);
        const serverMs = data?.serverNow ? Date.parse(data.serverNow) : Date.now();
        const localMs = Date.now();
        if (!Number.isNaN(serverMs)) {
          setServerOffsetMs(serverMs - localMs);
        }
        setNowTick(localMs);
        setMarket(data?.status === 'OPEN' && data?.market ? data.market : null);
        expiredSyncRef.current = false;
      } catch {
        setMarket(null);
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [enabled, tournament?.id]
  );

  useEffect(() => {
    setMarket(null);
    if (enabled && tournament?.id) {
      loadStatus();
    } else {
      setLoading(false);
    }
  }, [enabled, tournament?.id, loadStatus]);

  useEffect(() => {
    if (!market?.closesAt) return undefined;
    const id = window.setInterval(() => setNowTick(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [market?.closesAt]);

  const remainingMs = useMemo(() => {
    if (!market?.closesAt) return 0;
    const closesMs = Date.parse(market.closesAt);
    if (Number.isNaN(closesMs)) return 0;
    return Math.max(0, closesMs - (nowTick + serverOffsetMs));
  }, [market?.closesAt, nowTick, serverOffsetMs]);

  const isOpen = Boolean(market && market.status === 'OPEN' && remainingMs > 0);

  useEffect(() => {
    if (market && market.status === 'OPEN' && remainingMs === 0 && !expiredSyncRef.current) {
      expiredSyncRef.current = true;
      setMarket(null);
      loadStatus({ silent: true });
    }
  }, [market, remainingMs, loadStatus]);

  if (!enabled || !tournament?.id) return null;

  return (
    <section
      data-testid="tournament-market-banner"
      className={`rounded-2xl border px-5 py-3.5 ${
        isOpen
          ? 'border-emerald-200 bg-emerald-50/70 text-[#213448]'
          : 'border-slate-200/80 bg-white text-[#213448]'
      }`}
    >
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-wrap items-center gap-2.5">
          <span
            data-testid="tournament-market-status-pill"
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
              isOpen
                ? 'border-emerald-300 bg-white text-emerald-700'
                : 'border-slate-200 bg-[#F7F9FB] text-[#547792]'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                isOpen ? 'animate-pulse bg-emerald-500' : 'bg-slate-400'
              }`}
            />
            {loading ? 'Checking market...' : isOpen ? 'Market Open' : 'Market Closed'}
          </span>

          {isOpen ? (
            <p className="text-xs text-[#213448]">
              Closes {formatDateTime(market.closesAt)}
              <span className="mx-1.5 text-[#547792]">·</span>
              <span
                data-testid="tournament-market-countdown"
                className="font-mono font-semibold"
              >
                {formatRemaining(remainingMs)} left
              </span>
            </p>
          ) : (
            <p className="text-xs text-[#547792]">
              Transfer window is closed for {tournament.name}.
            </p>
          )}
        </div>

        {canManage && (
          <Link
            to={`/dashboard/market?tournamentId=${encodeURIComponent(tournament.id)}`}
            className="inline-flex w-fit shrink-0 items-center text-xs font-semibold text-[#213448] transition-colors hover:text-[#547792]"
          >
            Manage Market &rarr;
          </Link>
        )}
      </div>
    </section>
  );
}
