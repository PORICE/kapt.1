import { useMotionPreference } from './useMotionPreference'
import { useLayoutEffect, useRef } from 'react'


export function useSlide<T extends HTMLElement>(index: number, direction?: {current: number}) {
  const element = useRef<T>(null)
  const active = useRef<Animation | null>(null)
  const last = useRef(index)
  const reduce = useMotionPreference()
  useLayoutEffect(() => {
    const node = element.current
    const delta = index - last.current
    last.current = index
    const previous = active.current
    const ongoing = previous?.playState === 'running' && (previous.effect as KeyframeEffect)?.target === node
    const from = ongoing && node ? {transform: getComputedStyle(node).transform, opacity: getComputedStyle(node).opacity} : null
    previous?.cancel()
    if (!node || !delta || reduce) return
    const sign = direction?.current || Math.sign(delta)
    active.current = node.animate([
      from ?? {transform: 'translateX(' + sign * 24 + 'px)', opacity: .4},
      {transform: 'translateX(0)', opacity: 1}
    ], {duration: 240, easing: 'cubic-bezier(.22,1,.36,1)'})
  }, [index, reduce, direction])
  useLayoutEffect(() => () => active.current?.cancel(), [])
  return element
}
