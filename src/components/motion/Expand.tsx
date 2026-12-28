import { AnimatePresence, m as motion } from 'motion/react'
import type { ReactNode } from 'react'
import { useMotionPreference } from './useMotionPreference'
import { timing } from './timing'

export function Expand({ show, children }: { show: boolean; children: ReactNode }) {
  const reduced = useMotionPreference()
  return (
    <AnimatePresence initial={false}>
      {show && (
        <motion.div
          initial={reduced ? false : { opacity: 0, y: -2 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduced ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, transition: { duration: timing.feedback / 1000 } }}
          transition={{ duration: reduced ? 0 : timing.feedback / 1000, ease: [0.22, 1, 0.36, 1] }}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  )
}
