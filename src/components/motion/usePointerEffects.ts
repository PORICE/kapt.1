import { useEffect } from 'react'
import { springValue } from 'motion/react'

export function usePointerEffects() {
  useEffect(() => {
    const desktop = matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)')
    const events = new AbortController()
    const x = springValue<number>(0, { stiffness: 180, damping: 22, mass: .5 })
    const y = springValue<number>(0, { stiffness: 180, damping: 22, mass: .5 })
    let button: HTMLElement | null = null
    function paint() {
      if (!button) return
      button.style.setProperty('--mx', x.get() + 'px')
      button.style.setProperty('--my', y.get() + 'px')
    }
    x.on('change', paint)
    y.on('change', paint)
    let lit: HTMLElement | null = null
    function light(target: HTMLElement | null, e?: PointerEvent) {
      if (lit !== target) {
        lit?.removeAttribute('data-lit')
        lit = target
        lit?.setAttribute('data-lit','')
      }
      if (lit && e) {
        const bounds = lit.getBoundingClientRect()
        lit.style.setProperty('--spot-x', (e.clientX - bounds.left) + 'px')
        lit.style.setProperty('--spot-y', (e.clientY - bounds.top) + 'px')
      }
    }
    function clear() {
      x.jump(0)
      y.jump(0)
      button?.style.removeProperty('--mx')
      button?.style.removeProperty('--my')
      button = null
      light(null)
    }
    function move(e: PointerEvent) {
      if (!desktop.matches || e.pointerType !== 'mouse' || !(e.target instanceof Element)) return clear()
      light(e.target.closest('.kapt-card, [data-spotlight]'), e)
      const target = e.target.closest<HTMLElement>('[data-magnetic]:enabled')
      if (!target) {
        if (button) { x.set(0); y.set(0) }
        return
      }
      if (target !== button) { clear(); button = target }
      const box = target.getBoundingClientRect()
      const dx = e.clientX - box.left + x.get() - box.width / 2
      const dy = e.clientY - box.top + y.get() - box.height / 2
      const factor = Math.min(.13, 8 / Math.max(1, Math.hypot(dx, dy)))
      x.set(dx * factor)
      y.set(dy * factor)
    }
    const options = {signal: events.signal}
    document.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') clear() }, options)
    document.addEventListener('pointermove', move, options)
    document.addEventListener('pointerleave', clear, options)
    window.addEventListener('blur', clear, options)
    desktop.addEventListener('change', clear, options)
    return () => { events.abort(); clear(); x.destroy(); y.destroy() }
  }, [])
}
