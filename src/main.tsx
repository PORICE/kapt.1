import {createRoot} from 'react-dom/client';
import './index.css';

const launch = document.getElementById('launch')
const boot = launch ? import('./Launch').then(({prepare})=>prepare(launch)) : null
const entry = /^\/design-system\/corbel\/?$/.test(location.pathname)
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
