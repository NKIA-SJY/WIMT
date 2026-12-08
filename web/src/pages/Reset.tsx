import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { authMessage, landingPath } from '../lib/auth'
import { safeNext } from '../lib/redirect'
import { supabase } from '../lib/supabase'
import './pages.css'

export default function Reset() {
  const nav = useNavigate()
  const next = safeNext(useSearchParams()[0].get('next'))
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const addr = String(new FormData(e.currentTarget).get('email')).trim()
    setBusy(true); setError('')
    const { error: err } = await supabase.auth.resetPasswordForEmail(addr)
    setBusy(false)
    if (err) return setError(authMessage(err))
    setEmail(addr); setSent(true)
  }

  async function confirm(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const password = String(f.get('password'))
    if (password.length < 8) return setError('비밀번호는 8자 이상으로 입력해 주세요.')
    setBusy(true); setError('')
    const { error: e1 } = await supabase.auth.verifyOtp({ email, token: String(f.get('code')).replace(/\D/g, ''), type: 'recovery' })
    if (e1) { setBusy(false); return setError(authMessage(e1)) }
    const { error: e2 } = await supabase.auth.updateUser({ password })
    if (e2) { setBusy(false); return setError(authMessage(e2)) }
    nav(await landingPath(next), { replace: true })
  }

  return (
    <main className="auth">
      <p className="auth__brand">What's In My Tree</p>
      <h1 className="auth__title">비밀번호를<br />다시 정해요</h1>
      {!sent ? (
        <form className="form" onSubmit={send} noValidate>
          <label className="field">이메일
            <input name="email" type="email" autoComplete="email" inputMode="email" spellCheck={false} required />
          </label>
          <p className="msg" role="alert">{error}</p>
          <button className="btn" disabled={busy}>{busy ? '잠시만요…' : '코드 받기'}</button>
          <Link className="link" to={next ? `/?next=${encodeURIComponent(next)}` : '/'}>로그인으로 돌아가기</Link>
        </form>
      ) : (
        <form className="form" onSubmit={confirm} noValidate>
          <p className="auth__lead"><strong>{email}</strong>로 6자리 코드를 보냈어요.</p>
          <label className="field">인증 코드
            <span className="cells">
              <input className="code" name="code" type="text" inputMode="numeric" autoComplete="one-time-code" spellCheck={false} pattern="[0-9]*" maxLength={6} required />
            </span>
          </label>
          <label className="field">새 비밀번호
            <input name="password" type="password" autoComplete="new-password" minLength={8} required />
            <span className="hint">8자 이상</span>
          </label>
          <p className="msg" role="alert">{error}</p>
          <button className="btn" disabled={busy}>{busy ? '잠시만요…' : '비밀번호 바꾸고 계속하기'}</button>
          <button type="button" className="link" disabled={busy} onClick={() => { setSent(false); setError('') }}>코드 다시 받기</button>
        </form>
      )}
    </main>
  )
}
