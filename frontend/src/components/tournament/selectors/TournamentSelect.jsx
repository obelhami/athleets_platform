import { useEffect, useMemo, useRef, useState } from 'react';
import { getTournaments } from '../../../services/auth';

/**
 * Reusable tournament selector backed by GET /api/tournaments.
 * Displays human-readable tournament names, campuses, formats, and status
 * instead of UUIDs.
 */
export function TournamentSelect({
  id = 'tournament-select',
  label = 'Switch Competition',
  tournaments: externalTournaments = null,
  value = '',
  onChange,
  compact = false,
  disabled = false,
}) {
  const [fetchedTournaments, setFetchedTournaments] = useState([]);
  const [loading, setLoading] = useState(!Array.isArray(externalTournaments));
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    function handleOutside(event) {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false);
      }
    }
    function handleKey(event) {
      if (event.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const items = Array.isArray(externalTournaments) ? externalTournaments : fetchedTournaments;

  useEffect(() => {
    if (Array.isArray(externalTournaments)) {
      setLoading(false);
      return undefined;
    }

    let isMounted = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const data = await getTournaments();
        if (isMounted) {
          setFetchedTournaments(data?.tournaments || []);
        }
      } catch (err) {
        if (isMounted) {
          setError(err.message || 'Unable to load competitions.');
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }
    load();
    return () => {
      isMounted = false;
    };
  }, [externalTournaments]);

  const selected = useMemo(() => items.find((t) => t.id === value) || null, [items, value]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) => {
      const name = (item.name || '').toLowerCase();
      const campus = (item.campus || '').toLowerCase();
      const format = (item.format || '').toLowerCase();
      return name.includes(q) || campus.includes(q) || format.includes(q);
    });
  }, [items, query]);

  if (compact) {
    if (loading || error || items.length <= 1) return null;

    return (
      <div ref={containerRef} className="relative max-w-full">
        <button
          id={id}
          type="button"
          disabled={disabled}
          aria-haspopup="listbox"
          aria-expanded={open}
          onClick={() => setOpen((prev) => !prev)}
          className="inline-flex min-h-[34px] max-w-[190px] items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-[#EAE0CF] transition hover:bg-white/20 sm:max-w-[220px] sm:px-3"
        >
          <span className="truncate">{selected?.name || label}</span>
          <svg
            aria-hidden="true"
            className={`h-3.5 w-3.5 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 9l6 6 6-6" />
          </svg>
        </button>

        {open && (
          <div className="absolute left-0 z-40 mt-1.5 w-[min(16rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-slate-200 bg-white text-[#213448] shadow-xl sm:left-auto sm:right-0">
            {items.length > 4 && (
              <div className="border-b border-slate-100 p-2">
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search competitions..."
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-[#213448] focus:border-[#213448] focus:bg-white focus:outline-none"
                />
              </div>
            )}
            <div role="listbox" aria-label={label} className="max-h-60 divide-y divide-slate-100 overflow-y-auto">
              {filtered.length === 0 ? (
                <p className="px-3 py-4 text-center text-xs text-[#547792]">No matching competitions.</p>
              ) : (
                filtered.map((item) => {
                  const isCurrent = item.id === value;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="option"
                      aria-selected={isCurrent}
                      onClick={() => {
                        setOpen(false);
                        setQuery('');
                        if (typeof onChange === 'function') {
                          onChange(item.id, item);
                        }
                      }}
                      className={`flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left transition ${
                        isCurrent ? 'bg-[#EAE0CF]/50' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-[#213448]">{item.name}</p>
                        <p className="truncate text-[11px] text-[#547792]">
                          {item.campus} · {item.format} · {item.status}
                        </p>
                      </div>
                      {isCurrent && (
                        <span className="shrink-0 text-xs font-bold text-[#213448]">&#10003;</span>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="min-w-0 space-y-1.5">
      <label htmlFor={id} className="block text-xs font-semibold tracking-wide text-[#213448]">
        {label}
      </label>

      {loading ? (
        <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-[#547792]">
          Loading competitions...
        </div>
      ) : error ? (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          {error}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3.5 py-2.5 text-xs text-[#547792]">
          No competitions available.
        </div>
      ) : (
        <select
          id={id}
          value={value}
          disabled={disabled}
          onChange={(e) => {
            const match = items.find((item) => item.id === e.target.value) || null;
            if (typeof onChange === 'function') {
              onChange(e.target.value, match);
            }
          }}
          className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#213448] focus:border-[#213448] focus:outline-none focus:ring-3 focus:ring-[#94B4C1]/35"
        >
          <option value="">Select a competition...</option>
          {items.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name} ({item.campus} · {item.format})
            </option>
          ))}
        </select>
      )}
    </div>
  );
}
