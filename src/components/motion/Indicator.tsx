import { useMotionPreference } from './useMotionPreference'
import { m as motion } from 'motion/react'

export function Indicator({ group, className }: {group: string; className: string}) {
  const reduce = useMotionPreference()
  return <motion.span aria-hidden layoutId={reduce ? undefined : group}
    className={'pointer-events-none absolute inset-0 -z-10 rounded-[inherit] ' + className}
    transition={{type:'spring',stiffness:420,damping:34,mass:0.8}} />
}
