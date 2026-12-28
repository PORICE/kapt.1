"use client"

import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

type Props = {
  children?: ReactNode
  /** Spotlight radius in CSS pixels. Kept for compatibility. */
  spotlight?: number
  className?: string
  /** Render behind the whole viewport without wrapping the application. */
  fixed?: boolean
}

/** Static dot grid; no pointer tracking or moving highlight. */
export function DotSpotlightBackground({ children, className, fixed = false }: Props) {
  return (
    <div aria-hidden={fixed || undefined} className={cn(
      "isolate overflow-hidden bg-background",
      fixed ? "pointer-events-none fixed inset-0 -z-10" : "relative flex min-h-[420px] w-full items-center justify-center",
      className
    )}>
      <div aria-hidden="true" className="dot-grid pointer-events-none absolute inset-0 -z-10 overflow-hidden" />
      {children}
    </div>
  )
}

export default DotSpotlightBackground
