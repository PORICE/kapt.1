import { createContext, useContext, type ComponentProps } from 'react'
import { GlassLayer } from '../../vendor/liquid-glass/glass-layer'
import { setGlassTempo } from '../../vendor/liquid-glass/engine'
import { useMotionPreference } from '../components/motion/useMotionPreference'

setGlassTempo('quick')
export const DenseGlassRegion = createContext(false)
// The WebGL kit remains available in the design lab. Corbel surfaces use CSS.
const limited = typeof window === 'undefined' || !/^\/design-system\/?$/.test(location.pathname) || !window.WebGL2RenderingContext ||
  navigator.hardwareConcurrency <= 2 ||
  matchMedia('(prefers-reduced-transparency: reduce), (forced-colors: active)').matches

// A single capability probe, released before the shared renderer starts.
// The constructor alone also exists when acceleration has been blocked.
let compact = false
let accelerated: boolean | undefined
function supportsGlass() {
  if (accelerated !== undefined) return accelerated
  try {
    const gl = document.createElement('canvas').getContext('webgl2', {failIfMajorPerformanceCaveat:true})
    const ext = gl?.getExtension('WEBGL_debug_renderer_info')
    const renderer = ext && gl ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : ''
    // Older integrated graphics can stall first interaction even on a small pane.
    // Old dashboard bookmarks must not bypass the GPU budget.
    const full = /^\/design-system\/?$/.test(location.pathname) && new URLSearchParams(location.search).get('glass') === 'full'
    const legacy = /Intel.*\bHD Graphics (?:[1-6]\d{2}|[23456]\d{3})\b/i.test(renderer)
    compact = !full && navigator.hardwareConcurrency <= 4
    accelerated = !!gl && (!legacy || full) && !/swiftshader|llvmpipe|software rasterizer|basic render driver/i.test(renderer)
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
  } catch { accelerated = false }
  return accelerated
}

export function useGlass(priority = false) {
  const reduced = useMotionPreference()
  const dense = useContext(DenseGlassRegion)
  return !limited && !dense && !reduced && supportsGlass() && (priority || !compact)
}

export function Pane({children, ...props}: ComponentProps<'div'>) {
  // Large, stationary panels only need a translucent surface. Avoid sampling
  // and repainting an entire dashboard canvas for every card and chart.
  return <div {...props} data-glass-panel="">{children}</div>
}

export function ChromeGlass({popup=false}:{popup?:boolean}={}) {
  const enabled = useGlass(true)
  return enabled ? <GlassLayer swell={false} tint={popup ? 0.96 : 0.72} blur={popup ? 8 : 4} /> : null
}
