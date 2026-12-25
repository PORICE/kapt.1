import {timing} from './timing'
import { useMotionPreference } from './useMotionPreference'
import { m as motion, useIsPresent } from 'motion/react'
import { useRef, type ReactElement } from 'react'
import { Button } from '../ui/button'
import { TableRow } from '../ui/table'
import { SurfaceCard } from '@/design-system/components/Primitives'

const rows = {
  div: motion.div, li: motion.li, tr: motion.tr, article: motion.article,
  UiButton: motion.create(Button), TableRow: motion.create(TableRow), SurfaceCard: motion.create(SurfaceCard)
}

// Render the original element directly so table, grid and focus semantics survive.
export function MovingRow({as, children, staggerDelay}: {as: keyof typeof rows; children: ReactElement; staggerDelay?: number}) {
  const ref = useRef<HTMLElement>(null)
  const present = useIsPresent()
  const reduced = useMotionPreference()
  const Row = rows[as]
  const flash = useRef<Animation | undefined>(undefined)
  const hasStagger = staggerDelay !== undefined
  function highlight() {
    const node = ref.current
    if (!node || reduced) return
    const box = node.getBoundingClientRect()
    if (box.bottom < 0 || box.top > innerHeight) return
    flash.current?.cancel()
    flash.current = node.animate([{opacity: .72}, {opacity: 1}], {duration: timing.feedback, easing: timing.ease})
  }
  return <Row {...(children.props as object)} ref={(node: HTMLElement | null) => { ref.current = node }}
    {...(!present ? { inert: true } : {})}
    initial={
      reduced
        ? false
        : hasStagger
        ? { opacity: 0, y: 12, scale: 0.99 }
        : !['TableRow','tr','div'].includes(as)
        ? false
        : { opacity: 0 }
    }
    animate={hasStagger ? { opacity: 1, y: 0, scale: 1, scaleY: 1 } : { opacity: 1, scaleY: 1 }}
    exit={{opacity: 0, scaleY: reduced ? 1 : .05}}
    layout={reduced ? false : as === 'article' ? true : 'position'}
    transition={{
      duration: reduced ? 0 : hasStagger ? 0.26 : 0.2,
      delay: reduced || !hasStagger ? 0 : staggerDelay,
      ease: [0.22, 1, 0.36, 1],
      layout: { duration: 0.24, ease: [0.22, 1, 0.36, 1] },
    }}
    onLayoutAnimationStart={highlight} />
}
