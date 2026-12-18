import { useEffect, useRef, useState } from 'react';

export interface AnimatedNumberProps {
  value: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  /** Animation duration in ms (Aurum range: 600-1000). */
  duration?: number;
  locale?: string;
  format?: (value: number) => string;
  className?: string;
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return true;
  const mediaReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  const htmlReduced = document.documentElement.dataset.motion === 'reduced';
  return Boolean(mediaReduced || htmlReduced);
}

/**
 * Aurum KPI number counter: animates between values with an ease-out curve,
 * respects reduced-motion settings, and always renders tabular numerals.
 */
export function AnimatedNumber({
  value,
  decimals = 0,
  prefix = '',
  suffix = '',
  duration = 800,
  locale = 'id-ID',
  format,
  className,
}: AnimatedNumberProps) {
  const [display, setDisplay] = useState(0);
  const prevRef = useRef(0);

  useEffect(() => {
    const from = prevRef.current;
    const to = value;
    if (prefersReducedMotion() || from === to || !Number.isFinite(to)) {
      setDisplay(to);
      prevRef.current = to;
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(from + (to - from) * eased);
      if (t < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        prevRef.current = to;
      }
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      prevRef.current = to;
    };
  }, [value, duration]);

  const text = format
    ? format(display)
    : new Intl.NumberFormat(locale, {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      }).format(display);

  return (
    <span className={`tabular-nums ${className ?? ''}`}>
      {prefix}
      {text}
      {suffix}
    </span>
  );
}
