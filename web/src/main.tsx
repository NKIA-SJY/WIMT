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

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
