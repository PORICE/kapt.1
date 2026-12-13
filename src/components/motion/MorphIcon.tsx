import type { LucideIcon } from 'lucide-react'
export function MorphIcon({active, first: First, second: Second, size = 17}:
  {active: boolean; first: LucideIcon; second: LucideIcon; size?: number}) {
  return <span aria-hidden className="kapt-morph inline-grid shrink-0" data-active={active}>
    <First size={size}/><Second size={size}/>
  </span>
}
