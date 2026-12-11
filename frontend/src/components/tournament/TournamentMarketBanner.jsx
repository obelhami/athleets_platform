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
      className={`rounded-2xl border p-4 shadow-2xs sm:p-5 ${
        isOpen
          ? 'border-emerald-300 bg-gradient-to-r from-[#213448] to-[#2c4761] text-white'
          : 'border-slate-200 bg-white text-[#213448]'
      }`}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`text-[10px] font-bold uppercase tracking-widest ${
                isOpen ? 'text-[#94B4C1]' : 'text-[#547792]'
              }`}
            >
              Tournament Market · {tournament.name}
            </span>
            <span
              data-testid="tournament-market-status-pill"
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${
                isOpen
                  ? 'border-emerald-300 bg-emerald-400 text-[#213448]'
                  : 'border-slate-200 bg-slate-100 text-[#547792]'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isOpen ? 'animate-pulse bg-emerald-900' : 'bg-slate-400'
                }`}
              />
              {loading ? 'Checking...' : isOpen ? 'OPEN' : 'CLOSED'}
            </span>
          </div>

          {isOpen ? (
            <p className="text-xs text-[#EAE0CF]/90">
              Opened {formatDateTime(market.activatedAt)} · Closes {formatDateTime(market.closesAt)}
            </p>
          ) : (
            <p className="text-xs text-[#547792]">
              No market session is currently open for {tournament.name}.
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {isOpen && (
            <div className="rounded-xl border border-white/15 bg-white/10 px-3.5 py-2 text-right">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#94B4C1]">
                Time Remaining
              </p>
              <p
                data-testid="tournament-market-countdown"
                className="font-mono text-sm font-black tracking-tight text-[#EAE0CF]"
              >
                {formatRemaining(remainingMs)}
              </p>
            </div>
          )}

          {canManage && (
            <Link
              to={`/dashboard/market?tournamentId=${encodeURIComponent(tournament.id)}`}
              className={`inline-flex min-h-[38px] items-center justify-center rounded-xl px-4 py-2 text-xs font-extrabold transition ${
                isOpen
                  ? 'bg-[#EAE0CF] text-[#213448] hover:bg-white'
                  : 'bg-[#213448] text-[#EAE0CF] hover:bg-[#547792]'
              }`}
            >
              Manage Market &rarr;
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
