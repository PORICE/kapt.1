import {createRoot} from 'react-dom/client';
import './index.css';

const entry = /^\/design-system\/?$/.test(location.pathname)
  ? import('./preview/DesignSystem')
  : import('./App.tsx')

entry.then(({ default: Page }) => {
  createRoot(document.getElementById('root')!).render(<Page />)
})
