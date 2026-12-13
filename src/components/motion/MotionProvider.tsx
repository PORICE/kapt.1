import {timing} from './timing'
import { usePointerEffects } from './usePointerEffects'
import { useEffect, type PropsWithChildren } from 'react'
import { LazyMotion, MotionConfig, springValue, type MotionValue } from 'motion/react'

const loadFeatures = () => import('./features').then(module => module.default)

export function MotionProvider({ children }: PropsWithChildren) {
  usePointerEffects()
  useEffect(() => {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)')
    const events = new AbortController()
    const running = new Map<HTMLElement, MotionValue<number>>()
    let held: HTMLElement | null = null
    function spring(button: HTMLElement, target: number) {
      let control = running.get(button)
      if (!control) {
        const scale = springValue<number>(1, {...timing.spring, duration: timing.spring.duration / 1000})
        scale.on('change', value => { button.style.scale = String(value) })
        scale.on('animationComplete', () => {
          if (held === button) return
          button.style.removeProperty('scale')
          running.delete(button)
          scale.destroy()
        })
        control = scale
        running.set(button, scale)
      }
      control.set(target)
    }
    function release() {
      if (held) spring(held, 1)
      held = null
    }
    function reset() {
      held = null
      running.forEach((animation, button) => {
        animation.destroy()
        button.style.removeProperty('scale')
      })
      running.clear()
    }
    function press(event: PointerEvent | KeyboardEvent) {
      if (reduce.matches || !(event.target instanceof Element)) return
      if ('key' in event ? event.repeat || !['Enter', ' '].includes(event.key) : event.button !== 0 || !event.isPrimary) return
      const button = event.target.closest<HTMLElement>('button, [data-slot="button"]')
      if (!button || button.matches(':disabled,[aria-disabled=true],[aria-busy=true]')) return
      release()
      held = button
      spring(button, 0.96)
    }
    const options = { capture: true, signal: events.signal }
    window.addEventListener('pointerdown', press, options)
    window.addEventListener('keydown', press, options)
    window.addEventListener('keyup', e => { if (['Enter',' '].includes(e.key)) release() }, options)
    for (const type of ['pointerup','pointercancel']) window.addEventListener(type, release, options)
    window.addEventListener('blur', release, { signal: events.signal })
    reduce.addEventListener('change', reset, options)
    return () => { events.abort(); reset() }
  }, [])
  return <MotionConfig reducedMotion="user"><LazyMotion features={loadFeatures}>{children}</LazyMotion></MotionConfig>
}
