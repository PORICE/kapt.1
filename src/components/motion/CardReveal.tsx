import React, { createContext, useContext, useMemo } from 'react';
import { m as motion, type Variants } from 'motion/react';
import { timing } from './timing';
import { useMotionPreference } from './useMotionPreference';

// Shared easing tuple matching timing.ease ('cubic-bezier(.22,1,.36,1)')
export const CARD_EASE = [0.22, 1, 0.36, 1] as const;

export const cardEntranceVariants: Variants = {
  hidden: { opacity: 0, y: 20, scale: 0.96 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      type: 'spring',
      stiffness: 420,
      damping: 24,
      mass: 0.85,
      opacity: {
        duration: 0.22,
        ease: CARD_EASE,
      },
    },
  },
};

export const reducedCardVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { duration: 0.14 },
  },
};

const StaggerGroupContext = createContext(false);

export function useInStaggerGroup() {
  return useContext(StaggerGroupContext);
}

/**
 * Coordinates staggered entrance transitions for nested SurfaceCard / StaggerItem
 * children. Variant propagation passes cleanly through intermediate layout divs
 * (grids, columns, .kapt-tiles) so every overview card enters in a single wave.
 */
export function StaggerGroup({
  children,
  className = '',
  stagger = 0.06,
  delay = 0.03,
}: {
  children: React.ReactNode;
  className?: string;
  stagger?: number;
  delay?: number;
}) {
  const reduce = useMotionPreference();
  const variants = useMemo<Variants>(
    () => ({
      hidden: {},
      visible: {
        transition: reduce
          ? { staggerChildren: 0, delayChildren: 0 }
          : { staggerChildren: stagger, delayChildren: delay },
      },
    }),
    [reduce, stagger, delay]
  );

  return (
    <StaggerGroupContext.Provider value={true}>
      <motion.div
        className={className}
        initial={reduce ? false : 'hidden'}
        animate="visible"
        variants={variants}
      >
        {children}
      </motion.div>
    </StaggerGroupContext.Provider>
  );
}

export function StaggerItem({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const reduce = useMotionPreference();
  return (
    <motion.div
      className={className}
      variants={reduce ? reducedCardVariants : cardEntranceVariants}
    >
      {children}
    </motion.div>
  );
}
