import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { authMessage, landingPath, validateName, verifyPath } from '../lib/auth'
import { rememberNext, safeNext } from '../lib/redirect'
import { supabase } from '../lib/supabase'
import './pages.css'

export default function Auth() {
  const nav = useNavigate()
  const next = safeNext(useSearchParams()[0].get('next'))
  const [mode, setMode] = useState<'signup' | 'login'>('signup')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [agree, setAgree] = useState({ age: false, privacy: false })

  useEffect(() => {
    if (next) rememberNext(next)
    supabase.auth.getSession().then(async ({ data }) => {
      if (data.session) nav(await landingPath(next), { replace: true })
    })
  }, [nav, next])

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const email = String(f.get('email')).trim()
    const password = String(f.get('password'))
    setError('')
    if (mode === 'signup') {
      if (password.length < 8) return setError('비밀번호는 8자 이상으로 입력해 주세요.')
      const v = validateName(String(f.get('name')))
      if (v.error) return setError(v.error)
      if (!agree.age || !agree.privacy) return setError('두 항목에 모두 동의해 주세요.')
      setBusy(true)
      const { data, error: err } = await supabase.auth.signUp({ email, password, options: { data: { display_name: v.name } } })
      setBusy(false)
      if (err) return setError(authMessage(err))
      // Already-registered confirmed email: Supabase returns a fake user with no identities and sends no mail.
      if (data.user && data.user.identities?.length === 0) return setError('이미 가입된 이메일이에요. 로그인해 주세요.')
      if (data.session) return nav(await landingPath(next), { replace: true })
      return nav(verifyPath(email, next))
    }
    setBusy(true)
    const { error: err } = await supabase.auth.signInWithPassword({ email, password })
    if (err) {
      setBusy(false)
      if (err.code === 'email_not_confirmed') return nav(verifyPath(email, next, true))
      return setError(authMessage(err))
    }
    nav(await landingPath(next), { replace: true })
  }

  const signup = mode === 'signup'
  return (
    <main className="auth">
      <p className="auth__brand">What's In My Tree</p>
      <h1 className="auth__title">내 트리에<br />편지를 걸어요</h1>
      <div className="tabs" role="group" aria-label="가입 또는 로그인">
        <button type="button" className="tab" aria-pressed={signup} onClick={() => { setMode('signup'); setError('') }}>가입</button>
        <button type="button" className="tab" aria-pressed={!signup} onClick={() => { setMode('login'); setError('') }}>로그인</button>
      </div>
      <form className="form" onSubmit={submit} noValidate>
        {signup && (
          <label className="field">이름
            <input name="name" type="text" autoComplete="nickname" maxLength={40} required />
            <span className="hint">편지에 보이는 이름이에요 (1~20자)</span>
          </label>
        )}
        <label className="field">이메일
          <input name="email" type="email" autoComplete="email" inputMode="email" spellCheck={false} required />
        </label>
        <label className="field">비밀번호
          <input name="password" type="password" autoComplete={signup ? 'new-password' : 'current-password'} minLength={signup ? 8 : undefined} required />
          {signup && <span className="hint">8자 이상</span>}
        </label>
        {signup && (
          <>
            <label className="check">
              <input type="checkbox" checked={agree.age} onChange={(e) => setAgree({ ...agree, age: e.target.checked })} />
              만 14세 이상입니다
            </label>
            <label className="check">
              <input type="checkbox" checked={agree.privacy} onChange={(e) => setAgree({ ...agree, privacy: e.target.checked })} />
              <span>개인정보 수집·이용에 동의합니다 — 이메일·이름, 로그인과 편지 작성자 확인용, 2027년 1월 31일 삭제 <Link to="/privacy" style={{ whiteSpace: "nowrap" }}>처리방침</Link></span>
            </label>
          </>
        )}
        <p className="msg" role="alert">{error}</p>
        <button className="btn" disabled={busy}>{busy ? '잠시만요…' : signup ? '인증 메일 받기' : '로그인'}</button>
        <Link className="link" to={`/reset${next ? `?next=${encodeURIComponent(next)}` : ''}`}>비밀번호를 잊으셨나요?</Link>
      </form>
    </main>
  )
}
