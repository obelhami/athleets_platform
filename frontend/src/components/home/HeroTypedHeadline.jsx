import { useEffect, useMemo, useState } from 'react';

const DEFAULT_PHRASES = [
  'Where Competition Begins.',
  'Built for Champions.',
  'Every Match. Every Moment.',
  'Your Game. Your Legacy.',
];

function getPrefersReducedMotion() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Editorial kinetic headline phrase switcher:
 * - Shows the opening phrase immediately so visitors understand the platform on first paint
 * - Uses natural typing/deleting cadence with clean timer cleanup
 * - Reserves exact multi-line height of the longest phrase via CSS Grid overlap (zero CLS)
 * - Exposes static full text to screen readers and disables motion under prefers-reduced-motion
 */
export function HeroTypedHeadline({
  phrases = DEFAULT_PHRASES,
  staticPrefix = 'Football, Organized.',
  className = '',
}) {
  const safePhrases = phrases.length > 0 ? phrases : DEFAULT_PHRASES;
  const longestPhrase = useMemo(
    () =>
      safePhrases.reduce(
        (longest, current) => (current.length > longest.length ? current : longest),
        safePhrases[0]
      ),
    [safePhrases]
  );

  const [reducedMotion, setReducedMotion] = useState(getPrefersReducedMotion);
  const [phraseIndex, setPhraseIndex] = useState(0);
  const [displayedCount, setDisplayedCount] = useState(safePhrases[0].length);
  const [phase, setPhase] = useState('holding'); // 'holding' | 'deleting' | 'pausing' | 'typing'

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (event) => {
      setReducedMotion(event.matches);
    };
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', onChange);
      return () => mq.removeEventListener('change', onChange);
    }
    mq.addListener(onChange);
    return () => mq.removeListener(onChange);
  }, []);

  useEffect(() => {
    if (reducedMotion || safePhrases.length <= 1) {
      setPhraseIndex(0);
      setDisplayedCount(safePhrases[0].length);
      setPhase('holding');
      return undefined;
    }

    const activePhrase = safePhrases[phraseIndex] || safePhrases[0];
    let timerId = null;

    if (phase === 'holding') {
      timerId = window.setTimeout(() => {
        setPhase('deleting');
      }, 1750);
    } else if (phase === 'deleting') {
      if (displayedCount > 0) {
        const delay = displayedCount <= 4 ? 36 : 26;
        timerId = window.setTimeout(() => {
          setDisplayedCount((count) => Math.max(0, count - 1));
        }, delay);
      } else {
        timerId = window.setTimeout(() => {
          setPhase('pausing');
        }, 120);
      }
    } else if (phase === 'pausing') {
      timerId = window.setTimeout(() => {
        setPhraseIndex((idx) => (idx + 1) % safePhrases.length);
        setPhase('typing');
      }, 240);
    } else if (phase === 'typing') {
      if (displayedCount < activePhrase.length) {
        const nextChar = activePhrase[displayedCount];
        // Slight cadence pause after punctuation for organic rhythm
        const delay =
          nextChar === '.' ? 110 : nextChar === ' ' ? 44 : 48 + ((displayedCount * 11) % 20);
        timerId = window.setTimeout(() => {
          setDisplayedCount((count) => Math.min(activePhrase.length, count + 1));
        }, delay);
      } else {
        setPhase('holding');
      }
    }

    return () => {
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, [reducedMotion, safePhrases, phraseIndex, displayedCount, phase]);

  const currentPhrase = safePhrases[phraseIndex] || safePhrases[0];
  const visibleText = reducedMotion
    ? safePhrases[0]
    : currentPhrase.slice(0, displayedCount);
  const isIdle = phase === 'holding' || phase === 'pausing';

  return (
    <h1
      data-testid="hero-headline"
      className={`font-display text-[clamp(2rem,4.5vw,3.85rem)] font-bold leading-[1.06] tracking-[-0.03em] text-white ${className}`}
    >
      <span className="sr-only">
        {staticPrefix} {safePhrases[0]}
      </span>

      <span aria-hidden="true" className="block text-white">
        {staticPrefix}
      </span>

      {/* CSS Grid single-cell reservation eliminates layout shift across varying phrase lengths */}
      <span aria-hidden="true" className="mt-1 grid sm:mt-1.5">
        <span className="invisible col-start-1 row-start-1 select-none pointer-events-none">
          {longestPhrase}
          <span className="athleets-typed-cursor" />
        </span>
        <span
          data-testid="hero-typed-phrase"
          className="col-start-1 row-start-1 text-[#EAE0CF]"
        >
          {visibleText}
          {!reducedMotion && (
            <span
              data-testid="hero-typed-cursor"
              data-idle={isIdle ? 'true' : 'false'}
              className="athleets-typed-cursor"
            />
          )}
        </span>
      </span>
    </h1>
  );
}
