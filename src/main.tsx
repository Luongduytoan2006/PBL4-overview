import { tr } from './language.ts'
import { createRoot } from 'react-dom/client'
import '@fontsource/be-vietnam-pro/400.css'
import '@fontsource/be-vietnam-pro/500.css'
import '@fontsource/be-vietnam-pro/600.css'
import '@fontsource/be-vietnam-pro/700.css'
import '@fontsource-variable/jetbrains-mono'
import './theme.css'
import './shell.css'
import './stage.css'
import './reading.css'
import './responsive.css'
import { lazy, Suspense, useSyncExternalStore } from 'react'
import { Intro } from './Intro.tsx'

const Lab = lazy(() => import('./App.tsx').then(module => ({ default: module.App })))
const Scale = lazy(() => import('./ScaleMap.tsx').then(module => ({ default: module.ScaleMap })))

function onNavigate(update: () => void) {
  window.addEventListener('hashchange', update)
  return () => window.removeEventListener('hashchange', update)
}

function Site() {
  const lab = useSyncExternalStore(onNavigate, () => !!location.hash)
  if (new URLSearchParams(location.search).get('scale') === '1') return <Scale />
  return lab ? <Lab /> : <Intro />
}

createRoot(document.getElementById('root')!).render(
  <Suspense fallback={<p role="status">{tr('Đang tải mô phỏng…', 'Loading simulation…')}</p>}><Site /></Suspense>,
)
