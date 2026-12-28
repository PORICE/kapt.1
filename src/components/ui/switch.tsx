"use client"

import { useLayoutEffect, useRef, useState, type ComponentProps } from "react"
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from "motion/react"
import { Switch as Primitive } from "radix-ui"
import { cn } from "@/lib/utils"

// The supplied glass switch uses a 51 × 31 track, 27 × 21 thumb and 2px margins.
// Radix owns keyboard activation, form participation and accessible state.
const sizes = {
  default: { width: 51, height: 31, knob: 27, inner: 21 },
  sm: { width: 44, height: 26, knob: 24, inner: 18 },
}

type Props = ComponentProps<typeof Primitive.Root> & { size?: keyof typeof sizes }

function Switch({ size = "default", className, checked, defaultChecked, onCheckedChange, ...props }: Props) {
  const [local, setLocal] = useState(defaultChecked ?? false)
  const active = checked ?? local
  const reduce = useReducedMotion()
  const { width, height, knob, inner } = sizes[size]
  const travel = width - knob - 4
  const drag = useRef<{ id: number; start: number; moved: boolean } | null>(null)
  const offset = useMotionValue(active ? travel : 0)
  const spring = useSpring(offset, { stiffness: 750, damping: 38, mass: 0.6 })
  const stretch = useTransform(spring, x => 1 + .4 * Math.sin(Math.PI * Math.min(1, Math.max(0, x/travel))))
  const skipClick = useRef(false)

  useLayoutEffect(() => {
    offset.set(active ? travel : 0)
  }, [active, offset, travel])

  function change(value: boolean) {
    if (checked === undefined) setLocal(value)
    onCheckedChange?.(value)
  }

  function reset() {
    drag.current = null
    offset.set(active ? travel : 0)
  }

  return (
    <Primitive.Root
      {...props}
      data-slot="switch"
      data-size={size}
      checked={active}
      onCheckedChange={change}
      className={cn("peer inline-flex h-11 shrink-0 touch-pan-y cursor-pointer items-center rounded-full disabled:cursor-not-allowed disabled:opacity-40", className)}
      onPointerDown={e => {
        if (e.button !== 0 || !e.isPrimary || props.disabled) return
        skipClick.current = false
        drag.current = { id: e.pointerId, start: e.clientX, moved: false }
        e.currentTarget.setPointerCapture(e.pointerId)
      }}
      onPointerMove={e => {
        const state = drag.current
        if (!state || state.id !== e.pointerId) return
        const dx = e.clientX - state.start
        if (Math.abs(dx) < 4 && !state.moved) return
        state.moved = true
        offset.set(Math.min(travel, Math.max(0, dx + (active ? travel : 0))))
      }}
      onPointerUp={e => {
        const state = drag.current
        if (!state || state.id !== e.pointerId) return
        if (state.moved) {
          skipClick.current = true
          const next = offset.get() >= travel / 2
          if (next !== active) change(next)
        }
        reset()
      }}
      onPointerCancel={reset}
      onLostPointerCapture={reset}
      onClick={e => {
        if (skipClick.current && e.detail) e.preventDefault()
        skipClick.current = false
        if (!e.defaultPrevented) props.onClick?.(e)
      }}
    >
      <span aria-hidden="true" className="glass-switch-track" style={{ width, height }}>
        <Primitive.Thumb asChild>
          <motion.span data-slot="switch-thumb" className="glass-switch-knob"
            style={{ x: reduce ? offset : spring, '--thumb-stretch': reduce ? 1 : stretch } as import('motion/react').MotionStyle}>
            <motion.span className="glass-switch-lens" style={{ width: knob, height: inner }}>
              <motion.span className="glass-switch-sweep" initial={false}
                animate={{ x: active ? "100%" : "-100%" }} transition={{ duration: reduce ? 0 : 0.15 }}/>
            </motion.span>
          </motion.span>
        </Primitive.Thumb>
      </span>
    </Primitive.Root>
  )
}

export { Switch }
