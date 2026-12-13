import {useRef, type TouchEvent} from 'react'
import {useMotionPreference} from './useMotionPreference'

// Keep native scrolling and keyboard controls. Only offset content beyond a boundary.
export function useEdgeResistance() {
  const reduced = useMotionPreference()
  const start = useRef<number | null>(null)
  function release({currentTarget}: TouchEvent<HTMLElement>) {
    start.current = null
    currentTarget.style.removeProperty('transition')
    currentTarget.style.removeProperty('translate')
  }
  return {
    onTouchStart(event: TouchEvent<HTMLElement>) {
      if (reduced || event.touches.length !== 1) return release(event)
      start.current = event.touches[0].clientY
    },
    onTouchMove(event: TouchEvent<HTMLElement>) {
      if (start.current === null) return
      if (event.touches.length !== 1 || reduced) return release(event)
      const el = event.currentTarget
      const y = event.touches[0].clientY
      const delta = y - start.current
      if (el.scrollHeight <= el.clientHeight) return
      if (delta > 0 ? el.scrollTop > 0 : el.scrollTop + el.clientHeight < el.scrollHeight - 1) {
        start.current = y
        el.style.removeProperty('translate')
        return
      }
      el.style.transition = 'none'
      el.style.translate = '0 ' + 12 * Math.tanh(delta / 80) + 'px'
    },
    onTouchCancel: release,
    onTouchEnd: release,
  }
}
