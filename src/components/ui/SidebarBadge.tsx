import { useEffect, useRef } from 'react';
import { AnimatePresence, m as motion, useAnimationControls } from 'motion/react';
import { useMotionPreference } from '@/components/motion/useMotionPreference';
import { cn } from '@/lib/utils';

export interface SidebarBadgeProps {
  /** Number of unseen items or unresolved actions for this destination. */
  count: number;
  /** Compact sidebar renders the badge over the icon's top-right corner. */
  compact?: boolean;
  /** Accessible description, e.g. "3 unread leads". */
  label?: string;
  /** Urgent activity uses a stronger ring while keeping the same placement. */
  urgent?: boolean;
  className?: string;
}

/** Shared numerical badge for sidebar destinations across every KAPT dashboard. */
export function SidebarBadge({ count, compact = false, label, urgent = false, className }: SidebarBadgeProps) {
  const reducedMotion = useMotionPreference();
  const controls = useAnimationControls();
  const previous = useRef(count);

  useEffect(() => {
    if (count > previous.current && !reducedMotion) {
      void controls.start({
        scale: [1, 1.22, 0.94, 1],
        transition: { duration: 0.24, ease: 'easeOut' },
      });
    }
    previous.current = count;
  }, [count, controls, reducedMotion]);

  const text = count > 99 ? '99+' : String(count);
  const accessibleLabel = label ?? `${count} unread`;

  if (count <= 0) return null;

  return (
    <AnimatePresence initial={false}>
      <motion.span
        key={text}
        aria-label={accessibleLabel}
        initial={reducedMotion ? { opacity: 1 } : { scale: 0.7, opacity: 0 }}
        animate={reducedMotion ? { opacity: 1 } : { scale: 1, opacity: 1 }}
        exit={reducedMotion ? { opacity: 0 } : { scale: 0.7, opacity: 0 }}
        transition={reducedMotion ? { duration: 0 } : { duration: 0.18, ease: 'easeOut' }}
        className={cn(
          'inline-flex shrink-0 items-center justify-center rounded-full bg-[#ef4444] px-1 font-bold leading-none text-white tabular-nums',
          urgent ? 'ring-2 ring-warning' : compact ? 'ring-2 ring-card' : '',
          compact ? 'absolute -top-1 -right-1 h-4 min-w-4 text-[10px]' : 'h-5 min-w-5 text-xs',
          className
        )}
      >
        <motion.span animate={controls} className="leading-none">
          {text}
        </motion.span>
      </motion.span>
    </AnimatePresence>
  );
}

export default SidebarBadge;
