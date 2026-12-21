import { useEffect, useRef, useState } from 'react';
import { isReducedMotionActive } from './MotionPrimitives.tsx';

export interface AnimatedNumberProps {
  value: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  /** Animation duration in ms (Aurum range: 450-900). */
  duration?: number;
  locale?: string;
  format?: (value: number) => string;
  className?: string;
  /** Briefly flashes emerald/rose when value updates after initial mount. */
  flashOnChange?: boolean;
}

/**
 * Aurum KPI number counter: animates between values with an ease-out curve,
 * supports subtle directional delta flash, respects reduced-motion settings,
 * and always renders tabular numerals.
 */
export function AnimatedNumber({
  value,
  decimals = 0,
  prefix = '',
  suffix = '',
  duration = 680,
  locale = 'id-ID',
  format,
  className,
  flashOnChange = false,
}: AnimatedNumberProps) {
  const [display, setDisplay] = useState(() => (isReducedMotionActive() ? value : 0));
  const currentRef = useRef(isReducedMotionActive() ? value : 0);
  const initializedRef = useRef(false);
  const prevTargetRef = useRef(value);
  const [flashDir, setFlashDir] = useState<'up' | 'down' | null>(null);
  const [flashTick, setFlashTick] = useState(0);

  useEffect(() => {
    const from = currentRef.current;
    const to = value;
    const prevTarget = prevTargetRef.current;
    prevTargetRef.current = to;

    let flashTimer: number | undefined;
    if (
      flashOnChange &&
      initializedRef.current &&
      !isReducedMotionActive() &&
      Number.isFinite(prevTarget) &&
      Number.isFinite(to) &&
      prevTarget !== to
    ) {
      setFlashDir(to > prevTarget ? 'up' : 'down');
      setFlashTick((t) => t + 1);
      flashTimer = window.setTimeout(() => setFlashDir(null), 700);
    }
    initializedRef.current = true;

    if (isReducedMotionActive() || from === to || !Number.isFinite(to)) {
      currentRef.current = to;
      setDisplay(to);
      return () => {
        if (flashTimer) window.clearTimeout(flashTimer);
      };
    }

    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const next = from + (to - from) * eased;
      currentRef.current = next;
      setDisplay(next);
      if (t < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        currentRef.current = to;
      }
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      if (flashTimer) window.clearTimeout(flashTimer);
    };
  }, [value, duration, flashOnChange]);

  const text = format
    ? format(display)
    : new Intl.NumberFormat(locale, {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      }).format(display);

  const flashClass =
    flashDir === 'up'
      ? 'wt-price-flash-up rounded-[4px]'
      : flashDir === 'down'
        ? 'wt-price-flash-down rounded-[4px]'
        : '';

  return (
    <span
      data-flash-tick={flashDir ? flashTick : undefined}
      className={`tabular-nums ${flashClass} ${className ?? ''}`}
    >
      {prefix}
      {text}
      {suffix}
    </span>
  );
}
