import {localRole,salesRole} from './localCare'
import {createRoot} from 'react-dom/client';
import './index.css';

if(import.meta.env.DEV && location.hostname==='localhost'){
  void import('./preview/QuickLogin').then(({default:QuickLogin})=>{
    createRoot(document.body.appendChild(document.createElement('div'))).render(<QuickLogin/>)
  })
}

const launch = document.getElementById('launch')
const boot = launch ? import('./Launch').then(({prepare})=>prepare(launch)) : null
const stand = location.pathname==='/' && new URLSearchParams(location.search).has('ws') && !location.hash.startsWith('#sales') && !location.hash.startsWith('#care')
const entry = stand && !localRole && !salesRole
  ? import('./pages/visitor/Stand')
  : import.meta.env.DEV && (localRole || salesRole)
  ? import('./preview/LocalCare').then(module=>module.start().catch(()=>({default:module.Offline})))
  : /^\/design-system\/corbel\/?$/.test(location.pathname)
  ? import('./preview/Corbel')
  : /^\/design-system\/?$/.test(location.pathname)
  ? import('./preview/DesignSystem')
  : import('./App.tsx')

entry.then(({ default: Page }) => {
  createRoot(document.getElementById('root')!).render(<Page />)
  return boot
}).catch(()=>{
  if (!launch) return
  document.getElementById('launch-copy')!.textContent='Could not load KAPT. Check your connection.'
  document.getElementById('launch-retry')!.hidden=false
})
