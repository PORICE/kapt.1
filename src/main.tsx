import {localRole,salesRole} from './localCare'
import {loadTenantProfile} from './tenant/loadTenantProfile'
import {getTenantProfile} from './tenant/tenantProfile'
import {createRoot} from 'react-dom/client';
import './index.css';
import './design-system/entry.css'
import {dashboardDesign} from './design-system/rollout'

const designSystem2 = /^\/design-system-2\/?$/.test(location.pathname)
if (!location.pathname.startsWith('/design-system')) {
  document.documentElement.dataset.presentation = dashboardDesign
}
if(import.meta.env.DEV && location.hostname==='localhost' && window.self===window.top){
  void fetch('/__kapt_dev',{method:'POST'}).then(async response=>{
    if(!response.ok || !(await response.json()).allowed)return
    const {default:QuickLogin}=await import('./preview/QuickLogin')
    createRoot(document.body.appendChild(document.createElement('div'))).render(<QuickLogin/>)
  }).catch(()=>{/* Developer tooling must never block the application. */})
}

const launch = document.getElementById('launch')
const boot = launch ? import('./Launch').then(({prepare})=>prepare(launch)) : null
const stand = location.pathname==='/' && new URLSearchParams(location.search).has('ws') && !location.hash.startsWith('#sales') && !location.hash.startsWith('#care')
const entry = designSystem2 ? import('./preview/DesignSystem2')
  : stand && !localRole && !salesRole
  ? import('./pages/visitor/Stand')
  : import.meta.env.DEV && (localRole || salesRole)
  ? import('./preview/LocalCare').then(module=>module.start().catch(error=>{
    console.warn('Local preview startup failed',error?.code || error?.name)
    return {default:module.Offline}
  }))
  : /^\/design-system\/corbel\/?$/.test(location.pathname)
  ? import('./preview/Corbel')
  : /^\/design-system\/?$/.test(location.pathname)
  ? import('./preview/DesignSystem')
  : import('./App.tsx')

entry.then(async ({ default: Page }) => {
  if (!designSystem2) await loadTenantProfile()
  createRoot(document.getElementById('root')!).render(<Page />)
  return boot
}).catch(()=>{
  if (!launch) return
  document.getElementById('launch-copy')!.textContent='Could not load '+getTenantProfile().name+'. Check your connection.'
  document.getElementById('launch-retry')!.hidden=false
})
