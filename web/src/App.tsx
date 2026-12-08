import { useEffect, useState, type ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router'
import Background from './components/Background'
import SnowCanvas from './components/SnowCanvas'
import Decorate from './pages/Decorate'
import Admin from './pages/Admin'
import Auth from './pages/Auth'
import MyTree from './pages/MyTree'
import Privacy from './pages/Privacy'
import Reset from './pages/Reset'
import Sent from './pages/Sent'
import Setup from './pages/Setup'
import Verify from './pages/Verify'
import VisitTree from './pages/VisitTree'
import { leaving, loginRedirect, rememberNext } from './lib/redirect'
import { supabase } from './lib/supabase'

export function RequireAuth({ children }: { children: ReactNode }) {
  const [signedIn, setSignedIn] = useState<boolean | null>(null)
  const { pathname, search } = useLocation()

  useEffect(() => {
    leaving.on = false // a freshly mounted guard is a new visit, not the page being left
    supabase.auth.getSession().then(({ data }) => setSignedIn(!!data.session))
    const { data } = supabase.auth.onAuthStateChange((_e, session) => {
      if (session) leaving.on = false
      setSignedIn(!!session)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  if (signedIn === null) return null
  if (!signedIn) {
    if (leaving.on) return <Navigate to="/" replace />
    rememberNext(pathname + search)
    return <Navigate to={loginRedirect(pathname + search)} replace />
  }
  return children
}

export default function App() {
  return (
    <BrowserRouter>
      <Background />
      <SnowCanvas />
      <Routes>
        <Route path="/" element={<Auth />} />
        <Route path="/verify" element={<Verify />} />
        <Route path="/reset" element={<Reset />} />
        <Route path="/setup" element={<RequireAuth><Setup /></RequireAuth>} />
        <Route path="/me" element={<RequireAuth><MyTree /></RequireAuth>} />
        <Route path="/t/:key" element={<VisitTree />} />
        <Route path="/t/:key/decorate" element={<RequireAuth><Decorate /></RequireAuth>} />
        <Route path="/sent" element={<RequireAuth><Sent /></RequireAuth>} />
        <Route path="/admin" element={<RequireAuth><Admin /></RequireAuth>} />
        <Route path="/privacy" element={<Privacy />} />
      </Routes>
    </BrowserRouter>
  )
}
