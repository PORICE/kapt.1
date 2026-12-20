import {timing} from './timing'
import { useMotionPreference } from './useMotionPreference'
import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { useInView } from 'motion/react'

export function CountUp({children}: {children: ReactNode}) {
  const output = useRef<HTMLSpanElement>(null)
  const previous = useRef<number | undefined>(undefined)
  const visible = useInView(output, { once: true, amount: .3 })
  const reduce = useMotionPreference()
  const label = typeof children === 'number' || typeof children === 'string' ? String(children) : ''
  // Only one formatted number is eligible. Keep ranges and identifiers literal.
  const parts = /^([^0-9]*?)(-?\d[\d,]*(?:\.\d+)?)([^0-9]*)$/.exec(label)
  useLayoutEffect(() => {
    const el = output.current
    if (!el || !visible || !parts) return
    const [, prefix, digits, suffix] = parts
    const target = Number(digits.replaceAll(',', ''))
    const start = previous.current
    if (reduce || start === undefined || target === start || !Number.isFinite(target)) {
      el.textContent = label
      previous.current = target
      return
    }
    const decimals = digits.split('.')[1]?.length ?? 0
    const formatter = new Intl.NumberFormat('en-US', {
      minimumFractionDigits: decimals, maximumFractionDigits: decimals, useGrouping: digits.includes(',')
    })
    let cancelled = false
    let stop: (() => void) | undefined
    el.textContent = prefix + formatter.format(start) + suffix
    import('./tween').then(({tween}) => {
      if (cancelled) return
      const control = tween(start, target, {
        duration: start === 0 ? timing.reveal / 1000 : timing.panel / 1000, ease: [.22,1,.36,1],
        onUpdate(value) {
          previous.current = value
          el.textContent = prefix + formatter.format(value) + suffix
        },
        onComplete() { el.textContent = label; previous.current = target }
      })
      stop = () => control.stop()
    }).catch(() => { if (!cancelled) el.textContent = label })
    return () => { cancelled = true; stop?.() }
  }, [visible, label, reduce])
  if (!parts) return <>{children}</>
  return <span className="relative tabular-nums">
    <span className="opacity-0">{label}</span>
    <span ref={output} aria-hidden="true" className="absolute inset-0 whitespace-nowrap">{label}</span>
  </span>
}
