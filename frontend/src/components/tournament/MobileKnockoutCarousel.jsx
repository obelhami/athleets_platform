import { useEffect, useLayoutEffect, useRef, useState } from 'react';

/**
 * Swipeable round-by-round knockout carousel for mobile viewports (<md).
 * Keeps tablet (md..lg) and desktop (lg+) bracket layouts untouched.
 */
export function MobileKnockoutCarousel({
  rounds = [],
  selectedStage = '',
  onSelectStage,
  renderMatchCard,
  FinalTrophyIcon,
  ThirdPlaceMedalIcon,
}) {
  const safeRounds = Array.isArray(rounds) ? rounds : [];
  const resolvedIndex = Math.max(
    0,
    safeRounds.findIndex((r) => r.stage === selectedStage)
  );
  const activeIndex = Math.min(resolvedIndex, Math.max(0, safeRounds.length - 1));

  const viewportRef = useRef(null);
  const slideRefs = useRef([]);
  const tabRefs = useRef([]);
  const touchStateRef = useRef(null);
  const lastHorizontalSwipeAtRef = useRef(0);

  const [dragOffsetPx, setDragOffsetPx] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [viewportHeight, setViewportHeight] = useState(null);

  // Measure active slide height so shorter rounds (e.g. Final) collapse extra whitespace cleanly
  useLayoutEffect(() => {
    const el = slideRefs.current[activeIndex];
    if (!el) return undefined;

    const measure = () => {
      const h = el.offsetHeight;
      if (h > 0) setViewportHeight(h);
    };

    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;

    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [activeIndex, safeRounds]);

  // Keep active round pill scrolled into view when navigating via swipe
  useEffect(() => {
    const activeTabEl = tabRefs.current[activeIndex];
    if (activeTabEl && typeof activeTabEl.scrollIntoView === 'function') {
      activeTabEl.scrollIntoView({
        behavior: 'smooth',
        inline: 'center',
        block: 'nearest',
      });
    }
  }, [activeIndex]);

  if (safeRounds.length === 0) return null;

  const activeRound = safeRounds[activeIndex];
  const hasMultipleRounds = safeRounds.length > 1;
  const canGoPrev = activeIndex > 0;
  const canGoNext = activeIndex < safeRounds.length - 1;

  function goToIndex(nextIdx) {
    const clamped = Math.max(0, Math.min(safeRounds.length - 1, nextIdx));
    const target = safeRounds[clamped];
    if (target && onSelectStage) {
      onSelectStage(target.stage);
    }
  }

  function handleTouchStart(e) {
    if (!hasMultipleRounds || !e.touches || e.touches.length !== 1) return;
    const touch = e.touches[0];
    touchStateRef.current = {
      startX: touch.clientX,
      startY: touch.clientY,
      lastX: touch.clientX,
      startTime: Date.now(),
      axis: null,
    };
    setDragOffsetPx(0);
  }

  function handleTouchMove(e) {
    const st = touchStateRef.current;
    if (!st || !e.touches || e.touches.length !== 1) return;

    const touch = e.touches[0];
    const dx = touch.clientX - st.startX;
    const dy = touch.clientY - st.startY;
    st.lastX = touch.clientX;

    if (st.axis === null) {
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
      if (Math.abs(dy) >= Math.abs(dx)) {
        st.axis = 'v';
        setIsDragging(false);
        setDragOffsetPx(0);
        return;
      }
      st.axis = 'h';
      setIsDragging(true);
    }

    if (st.axis !== 'h') return;

    // Rubber-band damping at first/last edges
    const isAtStartEdge = activeIndex === 0 && dx > 0;
    const isAtEndEdge = activeIndex === safeRounds.length - 1 && dx < 0;
    const clampedDx = isAtStartEdge || isAtEndEdge ? dx * 0.28 : dx;
    setDragOffsetPx(clampedDx);
  }

  function finishTouchGesture() {
    const st = touchStateRef.current;
    touchStateRef.current = null;
    if (!st) return;

    if (st.axis === 'h') {
      const dx = st.lastX - st.startX;
      const elapsed = Math.max(1, Date.now() - st.startTime);
      const viewportWidth = viewportRef.current?.offsetWidth || 320;
      const distanceThreshold = Math.min(56, Math.max(36, viewportWidth * 0.16));
      const isQuickFlick = elapsed < 280 && Math.abs(dx) > 24;

      if (Math.abs(dx) > 16) {
        lastHorizontalSwipeAtRef.current = Date.now();
      }

      if (dx < 0 && (Math.abs(dx) >= distanceThreshold || isQuickFlick) && canGoNext) {
        goToIndex(activeIndex + 1);
      } else if (dx > 0 && (Math.abs(dx) >= distanceThreshold || isQuickFlick) && canGoPrev) {
        goToIndex(activeIndex - 1);
      }
    }

    setIsDragging(false);
    setDragOffsetPx(0);
  }

  function handleClickCapture(e) {
    // Only suppress accidental click right after a real horizontal swipe drag
    if (Date.now() - lastHorizontalSwipeAtRef.current < 180) {
      e.preventDefault();
      e.stopPropagation();
    }
  }

  return (
    <div className="space-y-3 md:hidden" data-testid="knockout-mobile-view">
      {/* Mobile Round Counter & Prev/Next Controls */}
      <div className="rounded-2xl border border-slate-200 bg-white p-2.5 shadow-2xs space-y-2.5">
        <div className="flex items-center justify-between gap-2 px-1">
          <div className="flex min-w-0 items-center gap-2">
            <span
              data-testid="mobile-round-counter"
              className="inline-flex shrink-0 items-center rounded-lg bg-[#213448] px-2.5 py-1 text-[11px] font-extrabold tracking-wide text-[#EAE0CF]"
            >
              Round {activeIndex + 1}/{safeRounds.length}
            </span>
            <span className="truncate text-xs font-extrabold text-[#213448]">
              {activeRound.label}
            </span>
          </div>

          {hasMultipleRounds && (
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                aria-label="Previous round"
                data-testid="mobile-round-prev-btn"
                disabled={!canGoPrev}
                onClick={() => goToIndex(activeIndex - 1)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-[#213448] transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-35"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
                </svg>
              </button>
              <button
                type="button"
                aria-label="Next round"
                data-testid="mobile-round-next-btn"
                disabled={!canGoNext}
                onClick={() => goToIndex(activeIndex + 1)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-[#213448] transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-35"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                </svg>
              </button>
            </div>
          )}
        </div>

        {/* Direct Jump Round Selectors */}
        <div
          role="tablist"
          aria-label="Knockout rounds"
          className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {safeRounds.map((round, idx) => {
            const active = idx === activeIndex;
            return (
              <button
                key={round.stage}
                ref={(el) => {
                  tabRefs.current[idx] = el;
                }}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`mobile-round-tab-${round.stage}`}
                onClick={() => goToIndex(idx)}
                className={`inline-flex min-h-[34px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-1 text-xs font-bold transition ${
                  active
                    ? round.isFinal
                      ? 'bg-gradient-to-r from-[#182636] to-[#5a461c] text-[#f6dfa8] shadow-2xs ring-1 ring-[#d4af6a]/60'
                      : round.isThirdPlace
                        ? 'bg-gradient-to-r from-[#5a3216] to-[#8f5b34] text-[#f5e3d3] shadow-2xs ring-1 ring-[#c48f65]/60'
                        : 'bg-[#213448] text-[#EAE0CF] shadow-2xs'
                    : 'bg-slate-50 text-[#547792] hover:bg-slate-100 hover:text-[#213448]'
                }`}
              >
                {round.hasLive && (
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                )}
                <span>{round.shortLabel}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${
                    active ? 'bg-white/15 text-current' : 'bg-white text-[#213448]'
                  }`}
                >
                  {round.matches.length}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Swipeable One-Round-At-A-Time Track */}
      <div
        ref={viewportRef}
        data-testid="mobile-knockout-swipe-viewport"
        data-active-stage={activeRound.stage}
        data-active-index={activeIndex}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={finishTouchGesture}
        onTouchCancel={finishTouchGesture}
        onClickCapture={handleClickCapture}
        style={{
          touchAction: 'pan-y',
          ...(viewportHeight ? { height: `${viewportHeight}px`, transition: 'height 240ms ease' } : {}),
        }}
        className="overflow-hidden rounded-2xl"
      >
        <div
          data-testid="mobile-knockout-swipe-track"
          style={{
            transform: `translate3d(calc(-${activeIndex * 100}% + ${dragOffsetPx}px), 0, 0)`,
            transition: isDragging
              ? 'none'
              : 'transform 320ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
          className="flex items-start will-change-transform"
        >
          {safeRounds.map((round, roundIdx) => {
            const isActiveSlide = roundIdx === activeIndex;
            return (
              <div
                key={round.stage}
                ref={(el) => {
                  slideRefs.current[roundIdx] = el;
                }}
                data-testid={`mobile-round-section-${round.stage}`}
                aria-hidden={!isActiveSlide}
                className={`w-full shrink-0 space-y-3 ${
                  !isActiveSlide ? 'pointer-events-none select-none' : ''
                }`}
              >
                <div
                  className={`flex items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-white shadow-2xs ${
                    round.isFinal
                      ? 'bg-gradient-to-r from-[#182636] via-[#2b3f54] to-[#6a5221]'
                      : round.isThirdPlace
                        ? 'bg-gradient-to-r from-[#5a3216] via-[#7c471e] to-[#a66b3f]'
                        : `bg-gradient-to-r ${round.accent}`
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    {round.isFinal && FinalTrophyIcon && (
                      <FinalTrophyIcon className="h-3.5 w-3.5 shrink-0 text-[#f6dfa8]" />
                    )}
                    {round.isThirdPlace && ThirdPlaceMedalIcon && (
                      <ThirdPlaceMedalIcon className="h-3.5 w-3.5 shrink-0 text-[#f5e3d3]" />
                    )}
                    <span
                      className={`truncate text-xs font-extrabold uppercase tracking-wider ${
                        round.isFinal
                          ? 'text-[#f6dfa8]'
                          : round.isThirdPlace
                            ? 'text-[#f5e3d3]'
                            : 'text-[#EAE0CF]'
                      }`}
                    >
                      {round.label}
                    </span>
                    {round.hasLive && (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-400 px-2 py-0.5 text-[9px] font-extrabold uppercase text-[#213448]">
                        Live
                      </span>
                    )}
                  </div>
                  <span className="shrink-0 text-[11px] font-semibold text-[#EAE0CF]/90">
                    {round.matches.length}{' '}
                    {round.matches.length === 1 ? 'Match' : 'Matches'}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-3">
                  {round.matches.map((match, idx) =>
                    renderMatchCard(match, round, idx)
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Pagination Dots & Gesture Hint */}
      {hasMultipleRounds && (
        <div className="flex flex-col items-center gap-1.5 pt-0.5">
          <div className="flex items-center gap-1.5" role="group" aria-label="Round indicators">
            {safeRounds.map((round, idx) => {
              const active = idx === activeIndex;
              return (
                <button
                  key={round.stage}
                  type="button"
                  aria-label={`Go to ${round.label}`}
                  data-testid={`mobile-round-dot-${round.stage}`}
                  onClick={() => goToIndex(idx)}
                  className={`h-2 rounded-full transition-all duration-200 ${
                    active
                      ? 'w-6 bg-[#213448]'
                      : 'w-2 bg-[#94B4C1]/60 hover:bg-[#547792]'
                  }`}
                />
              );
            })}
          </div>
          <p className="text-[11px] font-medium text-[#547792]">
            Swipe left or right to switch rounds
          </p>
        </div>
      )}
    </div>
  );
}
