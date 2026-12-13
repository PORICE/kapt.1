import {flushSync} from 'react-dom'
import {Check, type LucideIcon} from 'lucide-react'
import {MorphIcon} from './MorphIcon'

export function Confirmation({done, icon, children, success}: {
  done: boolean; icon: LucideIcon; children: string; success: string
}) {
  return <span className="inline-flex items-center gap-2" role="status" data-confirmed={done}>
    <MorphIcon active={done} first={icon} second={Check} size={16} />
    {done ? success : children}
  </span>
}

// Commit immediately on browsers without view transitions or when motion is reduced.
let current: ViewTransition | undefined
export function sharedDetail(change: () => void) {
  current?.skipTransition()
  if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    change()
    return
  }
  const next = document.startViewTransition(() => flushSync(change))
  current = next
  next.ready.catch(() => {}) // An interrupted capture skips the animation.
  next.finished.finally(() => { if (current === next) current = undefined })
}

export const sharedCard = (id: string) => ({
  viewTransitionName: 'event-' + encodeURIComponent(id).replace(/[^a-zA-Z0-9_-]/g, '_')
})
