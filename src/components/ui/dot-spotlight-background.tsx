"use client"

import { useEffect, useRef, type ReactNode } from "react"
import { cn } from "@/lib/utils"

type Props = {
  children?: ReactNode
  /** Spotlight radius in CSS pixels. */
  spotlight?: number
  className?: string
  /** Render behind the whole viewport without wrapping the application. */
  fixed?: boolean
}

export function DotSpotlightBackground({ children, spotlight = 260, className, fixed = false }: Props) {
  const host = useRef<HTMLDivElement>(null)
  const light = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const container = host.current!
    const layer = light.current!
    const target: EventTarget = fixed ? window : container
    const enabled = matchMedia("(any-hover: hover) and (any-pointer: fine) and (prefers-reduced-motion: no-preference) and (forced-colors: none)")
    let frame = 0
    let x = 0
    let y = 0

    function hide() {
      cancelAnimationFrame(frame)
      frame = 0
      layer.style.opacity = "0"
    }

    function paint() {
      frame = 0
      const bounds = fixed ? null : container.getBoundingClientRect()
      const left = x - (bounds?.left ?? 0) - spotlight
      const top = y - (bounds?.top ?? 0) - spotlight
      // Move only the masked patch. Counter-scroll its grid to keep dots in register.
      layer.style.transform = `translate3d(${left}px,${top}px,0)`
      layer.style.backgroundPosition = `${-left}px ${-top}px`
      layer.style.opacity = "1"
    }

    function move(event: Event) {
      const pointer = event as PointerEvent
      if (pointer.pointerType !== "mouse") return hide()
      x = pointer.clientX
      y = pointer.clientY
      if (!frame) frame = requestAnimationFrame(paint)
    }

    function sync() {
      hide()
      if (enabled.matches) target.addEventListener("pointermove", move, { passive: true })
      else target.removeEventListener("pointermove", move)
    }

    const edge = fixed ? document.documentElement : container
    sync()
    enabled.addEventListener("change", sync)
    edge.addEventListener("pointerleave", hide)
    window.addEventListener("blur", hide)
    return () => {
      hide()
      target.removeEventListener("pointermove", move)
      enabled.removeEventListener("change", sync)
      edge.removeEventListener("pointerleave", hide)
      window.removeEventListener("blur", hide)
    }
  }, [fixed, spotlight])

  const mask = "radial-gradient(circle closest-side, black, transparent)"
  return (
    <div ref={host} aria-hidden={fixed || undefined} className={cn(
      "isolate overflow-hidden bg-background",
      fixed ? "pointer-events-none fixed inset-0 -z-10" : "relative flex min-h-[420px] w-full items-center justify-center",
      className
    )}>
      <div aria-hidden="true" className="dot-grid pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div ref={light} className="dot-spotlight absolute left-0 top-0 opacity-0 transition-opacity duration-200 motion-reduce:transition-none"
          style={{ width: spotlight * 2, height: spotlight * 2, maskImage: mask, WebkitMaskImage: mask }} />
      </div>
      {children}
    </div>
  )
}

export default DotSpotlightBackground
