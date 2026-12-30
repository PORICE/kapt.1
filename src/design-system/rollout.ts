import {useLayoutEffect, useState} from 'react'
import './dashboard.css'
import './night.css'
import './overview.css'
import './work-pages.css'
import './secondary.css'

// Presentation only. Reverting must never change the session, permissions or data.
export const dashboardDesign = new URLSearchParams(location.search).get('design') === 'classic'
  ? 'classic' : 'current'

const nightKey = 'kapt.ds2.night'

export function useDashboardNight(enabled = true) {
  const [night, setNight] = useState(() => {
    try { return localStorage.getItem(nightKey) === 'true' }
    catch { return false }
  })
  useLayoutEffect(() => {
    if (!enabled || dashboardDesign !== 'current') return
    const root = document.documentElement
    root.toggleAttribute('data-dashboard-night', night)
    return () => root.removeAttribute('data-dashboard-night')
  }, [enabled, night])
  return [night, (value: boolean) => {
    setNight(value)
    try { localStorage.setItem(nightKey, String(value)) }
    catch { /* Keep the preference in memory when storage is unavailable. */ }
  }] as const
}
