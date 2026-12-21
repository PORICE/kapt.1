import { useEffect, useRef, type ReactNode } from 'react';
import { AnimatePresence, m as motion, useInView } from 'motion/react';
import { useMotionPreference } from './useMotionPreference';

const DIGIT_SPRING = {
  type: 'spring' as const,
  stiffness: 460,
  damping: 24,
  mass: 0.72,
};

const ENTRANCE_SPRING = {
  type: 'spring' as const,
  stiffness: 380,
  damping: 26,
  mass: 0.85,
};

function parseNumericValue(label: string): number | null {
  const match = /^([^0-9]*?)(-?\d[\d,]*(?:\.\d+)?)([^0-9]*)$/.exec(label);
  if (!match) return null;
  const num = Number(match[2].replaceAll(',', ''));
  return Number.isFinite(num) ? num : null;
}

/**
 * Renders formatted KPI values with springy per-digit odometer roll transitions
 * whenever the value changes and a smooth spring entrance when entering view.
 */
export function CountUp({ children }: { children: ReactNode }) {
  const containerRef = useRef<HTMLSpanElement>(null);
  const inView = useInView(containerRef, { once: true, amount: 0.25 });
  const reduce = useMotionPreference();

  const label =
    typeof children === 'number' || typeof children === 'string'
      ? String(children)
      : '';
  const numericValue = parseNumericValue(label);

  const prevNumericRef = useRef<number | null>(numericValue);
  const directionRef = useRef<1 | -1>(1);

  if (
    numericValue !== null &&
    prevNumericRef.current !== null &&
    numericValue !== prevNumericRef.current
  ) {
    directionRef.current = numericValue >= prevNumericRef.current ? 1 : -1;
  }

  useEffect(() => {
    prevNumericRef.current = numericValue;
  }, [numericValue]);

  // Keep non-numeric or reduced-motion values literal and instant.
  if (numericValue === null || reduce) {
    return <span ref={containerRef} className="tabular-nums">{children}</span>;
  }

  const direction = directionRef.current;
  const chars = Array.from(label);

  return (
    <motion.span
      ref={containerRef}
      initial={{ opacity: 0, y: 12 }}
      animate={inView ? { opacity: 1, y: 0 } : { opacity: 0, y: 12 }}
      transition={ENTRANCE_SPRING}
      className="inline-flex items-baseline tabular-nums whitespace-nowrap"
    >
      <span className="sr-only">{label}</span>
      <span aria-hidden="true" className="inline-flex items-baseline">
        {chars.map((char, index) => {
          // Key digits from the right so growing numbers (e.g. 9 -> 10) keep place values stable.
          const slotKey = chars.length - index;
          const isDigit = char >= '0' && char <= '9';

          if (!isDigit) {
            return (
              <span key={`sep-${slotKey}-${char}`} className="inline-block">
                {char}
              </span>
            );
          }

          return (
            <span
              key={`slot-${slotKey}`}
              className="relative inline-flex h-[1.15em] overflow-hidden align-bottom leading-[1.15em]"
            >
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span
                  key={char}
                  initial={{
                    y: direction > 0 ? '95%' : '-95%',
                    opacity: 0,
                  }}
                  animate={{ y: '0%', opacity: 1 }}
                  exit={{
                    y: direction > 0 ? '-95%' : '95%',
                    opacity: 0,
                  }}
                  transition={DIGIT_SPRING}
                  className="inline-block"
                >
                  {char}
                </motion.span>
              </AnimatePresence>
            </span>
          );
        })}
      </span>
    </motion.span>
  );
}
