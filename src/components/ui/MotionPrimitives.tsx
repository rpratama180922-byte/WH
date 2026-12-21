import React, { useEffect, useRef, useState } from 'react';
import { motion, useScroll, useSpring, type HTMLMotionProps } from 'motion/react';

/**
 * Institutional fintech motion tokens (inspired by Linear, Stripe, TradingView).
 * Fast, GPU-composited (transform & opacity only), zero bouncy overshoot.
 */
export const MOTION_EASE = [0.16, 1, 0.3, 1] as const;

export const MOTION_SPRINGS = {
  /** Sliding tab pills & active navigation indicators */
  tab: { type: 'spring' as const, stiffness: 520, damping: 38, mass: 0.8 },
  /** Crisp hover/press response for interactive controls */
  snappy: { type: 'spring' as const, stiffness: 460, damping: 32, mass: 0.7 },
  /** Modal & command palette entrances */
  modal: { type: 'spring' as const, stiffness: 420, damping: 34, mass: 0.9 },
  /** Side drawers & sheets */
  drawer: { type: 'spring' as const, stiffness: 380, damping: 36, mass: 0.95 },
} as const;

export function isReducedMotionActive(): boolean {
  if (typeof window === 'undefined') return false;
  const mediaReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  const htmlReduced = document.documentElement.dataset.motion === 'reduced';
  return Boolean(mediaReduced || htmlReduced);
}

/** Subtle container for fast staggered KPI/card reveals (35ms step). */
export function StaggerGroup({
  children,
  className = '',
  delayChildren = 0.02,
  staggerChildren = 0.035,
}: {
  children: React.ReactNode;
  className?: string;
  delayChildren?: number;
  staggerChildren?: number;
}) {
  return (
    <motion.div
      initial="hidden"
      animate="visible"
      variants={{
        hidden: {},
        visible: {
          transition: { delayChildren, staggerChildren },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({
  children,
  className = '',
  ...rest
}: HTMLMotionProps<'div'>) {
  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 8 },
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.28, ease: MOTION_EASE },
        },
      }}
      className={className}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

/** Crisp fade + 6px rise used when switching module sub-tabs or views. */
export function TabContentFade({
  transitionKey,
  children,
  className = '',
}: {
  transitionKey: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      key={transitionKey}
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -4 }}
      transition={{ duration: 0.2, ease: MOTION_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * Briefly flashes subtle emerald (up) or rose (down) background tint when a
 * numeric value changes, mimicking live institutional order-tape feedback.
 */
export function NumericFlash({
  value,
  children,
  className = '',
}: {
  value: number | null | undefined;
  children: React.ReactNode;
  className?: string;
}) {
  const prevRef = useRef<number | null | undefined>(value);
  const [flashDir, setFlashDir] = useState<'up' | 'down' | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const prev = prevRef.current;
    prevRef.current = value;
    if (
      isReducedMotionActive() ||
      prev == null ||
      value == null ||
      !Number.isFinite(prev) ||
      !Number.isFinite(value) ||
      prev === value
    ) {
      return;
    }
    setFlashDir(value > prev ? 'up' : 'down');
    setTick((n) => n + 1);
    const timer = window.setTimeout(() => setFlashDir(null), 700);
    return () => window.clearTimeout(timer);
  }, [value]);

  const flashClass =
    flashDir === 'up'
      ? 'wt-price-flash-up'
      : flashDir === 'down'
        ? 'wt-price-flash-down'
        : '';

  return (
    <span
      key={flashDir ? `flash-${tick}` : 'idle'}
      className={`rounded-[4px] transition-colors ${flashClass} ${className}`}
    >
      {children}
    </span>
  );
}

/** Minimal hairline scroll progress indicator docked at viewport top. */
export function TerminalScrollProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 260,
    damping: 32,
    restDelta: 0.001,
  });

  return (
    <motion.div
      aria-hidden="true"
      className="print:hidden fixed top-0 left-0 right-0 h-[2px] z-[80] origin-left pointer-events-none wt-scroll-progress-bar"
      style={{ scaleX }}
    />
  );
}
