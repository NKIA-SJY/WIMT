import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { RESEND_SECONDS, authMessage, landingPath } from '../lib/auth'
import { safeNext } from '../lib/redirect'
import { supabase } from '../lib/supabase'
import './pages.css'

export default function Verify() {
  const nav = useNavigate()
  const [q] = useSearchParams()
  const email = q.get('email') ?? ''
  const next = safeNext(q.get('next'))
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [busy, setBusy] = useState(false)
  const [wait, setWait] = useState(RESEND_SECONDS)
  const started = useRef(false)

  useEffect(() => {
    if (wait <= 0) return
    const t = setTimeout(() => setWait((w) => w - 1), 1000)
    return () => clearTimeout(t)
  }, [wait])

  async function resend() {
    setError(''); setInfo('')
    const { error: err } = await supabase.auth.resend({ type: 'signup', email })
    if (err) return setError(authMessage(err))
    setWait(RESEND_SECONDS)
    setInfo('코드를 다시 보냈어요.')
  }

  useEffect(() => { // came from an unconfirmed login: send a fresh code once
    if (q.get('resend') && !started.current) { started.current = true; resend() }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  async function verify(token: string) {
    if (busy) return
    setBusy(true); setError('')
    const { error: err } = await supabase.auth.verifyOtp({ email, token, type: 'signup' })
    if (err) { setBusy(false); return setError(authMessage(err)) }
    nav(await landingPath(next), { replace: true })
  }

  if (!email) return <main className="auth"><p>이메일 정보가 없어요. <Link to="/">처음으로</Link></p></main>
  return (
    <main className="auth">
      <p className="auth__brand">What's In My Tree</p>
      <h1 className="auth__title">메일로 온<br />코드를 넣어요</h1>
      <p className="auth__lead"><strong>{email}</strong>로 6자리 코드를 보냈어요. 메일이 안 보이면 스팸함도 확인해 주세요.</p>
      <form className="form" onSubmit={(e) => e.preventDefault()}>
        <label className="field">인증 코드
          <span className="cells">
            <input className="code" name="code" type="text" inputMode="numeric" autoComplete="one-time-code" spellCheck={false} pattern="[0-9]*" maxLength={6} autoFocus
              onChange={(e) => { const v = e.target.value.replace(/\D/g, '').slice(0, 6); e.target.value = v; if (v.length === 6) verify(v) }} />
          </span>
        </label>
        <p className="msg" role={error ? 'alert' : 'status'}>{error || info}</p>
        <button type="button" className="btn btn--ghost" disabled={wait > 0} onClick={resend}>
          {wait > 0 ? `코드 다시 받기 (${wait}초)` : '코드 다시 받기'}
        </button>
        <Link className="link" to={next ? `/?next=${encodeURIComponent(next)}` : '/'}>이메일 다시 입력하기</Link>
      </form>
    </main>
  )
}
