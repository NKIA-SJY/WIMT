import '@fontsource/bayon'
import '@fontsource/black-han-sans'
import '@fontsource/inter-tight/500.css'
import '@fontsource/inter-tight/600.css'
import 'pretendard/dist/web/static/pretendard-subset.css'
import './styles/tokens.css'
import './styles/global.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'

// iOS Chrome and in-app webviews can report 100svh taller than what is actually visible between their
// toolbars, which hides the top or bottom of full-height screens. Size those from the real visible height.
const vv = window.visualViewport
const setAppHeight = () => document.documentElement.style.setProperty(
  '--app-h', `${Math.round(vv ? vv.height * vv.scale : window.innerHeight)}px`)
setAppHeight()
;(vv ?? window).addEventListener('resize', setAppHeight)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
