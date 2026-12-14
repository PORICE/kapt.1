import {timing} from './timing'
import { usePointerEffects } from './usePointerEffects'
import { useEffect, type PropsWithChildren } from 'react'
import { LazyMotion, MotionConfig } from 'motion/react'

const loadFeatures = () => import('./features').then(module => module.default)

export function MotionProvider({ children }: PropsWithChildren) {
  usePointerEffects()
  useEffect(() => {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)')
    const events = new AbortController()
    let held: HTMLElement | null = null
    function release() {
      held?.removeAttribute('data-press')
      held = null
    }
    function press(event: PointerEvent | KeyboardEvent) {
      if (reduce.matches || !(event.target instanceof Element)) return
      if ('key' in event ? event.repeat || !['Enter', ' '].includes(event.key) : event.button !== 0 || !event.isPrimary) return
      const button = event.target.closest<HTMLElement>('button, [data-slot="button"]')
      if (!button || button.matches(':disabled,[aria-disabled=true],[aria-busy=true]')) return
      release()
      held = button
      button.setAttribute('data-press', '')
    }
    const options = { capture: true, signal: events.signal }
    window.addEventListener('pointerdown', press, options)
    window.addEventListener('keydown', press, options)
    window.addEventListener('keyup', e => { if (['Enter',' '].includes(e.key)) release() }, options)
    for (const type of ['pointerup','pointercancel']) window.addEventListener(type, release, options)
    window.addEventListener('blur', release, { signal: events.signal })
    reduce.addEventListener('change', release, options)
    return () => { events.abort(); release() }
  }, [])
  return <MotionConfig reducedMotion="user"><LazyMotion features={loadFeatures}>{children}</LazyMotion></MotionConfig>
}
