import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router'
import Ornament from '../components/Ornament'
import TreeView from '../components/TreeView'
import { ApiError, getMyTree, getTreeByKey, sendDecoration, type TreeView as TreeData } from '../lib/api'
import { validateName } from '../lib/auth'
import { messageFor } from '../lib/errors'
import { isValidShareKey } from '../lib/keys'
import { charCount } from '../lib/text'
import TreeError from './TreeError'
import './pages.css'
import './mytree.css'
import './decorate.css'

const PRESETS = [
  ['preset-01', '별'], ['preset-02', '방울'], ['preset-03', '지팡이 사탕'], ['preset-04', '양말'],
  ['preset-05', '리스'], ['preset-06', '눈사람'], ['preset-07', '선물'], ['preset-08', '종'],
] as const
const MAX_BODY = 1000
const NOTICE = "편지는 12월 25일부터 트리 주인만 볼 수 있으며, 운영자는 열람하지 않습니다. 보낸 편지는 '내가 보낸 편지'에서 본인도 볼 수 있습니다."
type Step = 'pick' | 'letter' | 'place'
type Draft = { preset: string; name: string; body: string }
const draftKey = (k: string) => `decorate-draft:${k}`

function loadDraft(k: string): Draft {
  try {
    const d = JSON.parse(sessionStorage.getItem(draftKey(k)) ?? '{}') as Partial<Draft>
    return { preset: typeof d.preset === 'string' ? d.preset : '', name: typeof d.name === 'string' ? d.name : '', body: typeof d.body === 'string' ? d.body : '' }
  } catch { return { preset: '', name: '', body: '' } }
}

export default function Decorate() {
  const { key = '' } = useParams()
  return <DecorateFor key={key} />
}

function DecorateFor() {
  const nav = useNavigate()
  const loc = useLocation()
  const { key = '' } = useParams()
  const valid = isValidShareKey(key)
  const [tree, setTree] = useState<TreeData | null>(null)
  const [code, setCode] = useState('')
  const [draft, setDraft] = useState<Draft>(() => loadDraft(key))
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [sent, setSent] = useState<{ x: number; y: number } | null>(null)
  const sendingRef = useRef(false)
  const { preset, name, body } = draft

  const load = useCallback(() => {
    if (!valid) return
    setCode(''); setTree(null)
    getTreeByKey(key).then(setTree, (e) => setCode(e instanceof ApiError ? e.code : 'unknown'))
  }, [key, valid])
  useEffect(load, [load])

  // Default sender name: the user's own display name from get_my_tree (null when they have no tree yet: they type it).
  useEffect(() => {
    getMyTree().then((t) => { if (t?.owner_name) setDraft((d) => (d.name ? d : { ...d, name: t.owner_name })) }, () => {})
  }, [])

  useEffect(() => { if (!sent) try { sessionStorage.setItem(draftKey(key), JSON.stringify(draft)) } catch { /* storage disabled or full: the draft just is not kept */ } }, [draft, key, sent])

  const wanted = (loc.state as { step?: Step } | null)?.step
  const nameCheck = validateName(name)
  const len = charCount(body)
  const over = len > MAX_BODY
  // The DB accepts whitespace-only bodies (char_length only); the client blocks them on purpose: a blank letter is never intended.
  const bodyOk = len >= 1 && !over && body.trim() !== ''
  const letterOk = !nameCheck.error && bodyOk
  // A reload keeps the history state but not the position: never land on a step whose input is missing.
  const step: Step = !preset ? 'pick' : wanted === 'place' && letterOk ? 'place' : wanted ? 'letter' : 'pick'
  const go = (s: Step) => nav(loc.pathname, { state: { step: s } })
  const back = () => (loc.key !== 'default' ? nav(-1) : nav(loc.pathname, { state: { step: step === 'place' ? 'letter' : 'pick' }, replace: true }))

  const stale = !preset && !!wanted
  useEffect(() => { if (stale) nav(loc.pathname, { state: null, replace: true }) }, [stale, nav, loc.pathname])

  async function send() {
    if (sendingRef.current || !pos || !tree) return
    sendingRef.current = true
    setSending(true); setError('')
    try {
      await sendDecoration({ key, kind: 'preset', imageKey: preset, x: pos.x, y: pos.y, displayName: nameCheck.name, body })
      try { sessionStorage.removeItem(draftKey(key)) } catch { /* the decoration is already sent; never report an error for it */ }
      setSent(pos)
    } catch (e) {
      setError(messageFor(e instanceof ApiError ? e.code : 'unknown'))
    } finally {
      sendingRef.current = false
      setSending(false)
    }
  }

  if (!valid) return <TreeError code="not_found" onRetry={load} />
  if (code) return <TreeError code={code} onRetry={load} />
  if (!tree) return <main className="mytree mytree--msg"><p className="msg" role="status">트리를 불러오고 있어요…</p></main>
  if (tree.is_mine) return <Navigate to="/me" replace />
  if (!sent && (tree.closed || tree.my_sent_count >= 2)) return <Navigate to={`/t/${key}`} replace />

  const brand = <p className="auth__brand" translate="no">What's In My Tree</p>

  if (sent) {
    return (
      <main className="mytree">
        {brand}
        <h1 className="auth__title visit__title">장식을 달았어요!</h1>
        <p className="decorate__lead" role="status">12월 25일에 {tree.owner_name}님이 읽을 수 있어요</p>
        <div className="mytree__tree">
          <TreeView shape={tree.shape} color={tree.color}
            decorations={[...tree.decorations, { id: 'mine', image_key: preset, x: sent.x, y: sent.y }]} />
        </div>
        <div className="decorate__actions decorate__actions--stack">
          <Link className="btn" to="/me">내 트리 만들기/보기</Link>
          <Link className="btn btn--ghost" to={`/t/${key}`}>트리로 돌아가기</Link>
        </div>
      </main>
    )
  }

  if (step === 'place') {
    return (
      <main className="mytree">
        {brand}
        <h1 className="auth__title visit__title">어디에 달까요?</h1>
        <p className="decorate__lead">트리를 눌러 장식을 놓고, 끌어서 옮겨 보세요.</p>
        <div className="mytree__tree">
          <TreeView shape={tree.shape} color={tree.color} decorations={tree.decorations}
            placing={{ image_key: preset, onPlace: (x, y) => setPos({ x, y }) }} />
        </div>
        {error && <p className="msg" role="alert">{error}</p>}
        <div className="decorate__actions">
          <button className="btn btn--ghost" onClick={back} disabled={sending}>이전</button>
          <button className="btn" onClick={send} disabled={!pos || sending}>{sending ? '다는 중…' : '여기에 달기'}</button>
        </div>
      </main>
    )
  }

  if (step === 'letter') {
    return (
      <main className="mytree mytree--msg">
        {brand}
        <h1 className="auth__title visit__title">편지를 써 주세요</h1>
        <form className="form decorate__body" onSubmit={(e) => { e.preventDefault(); if (letterOk) { setPos(null); go('place') } }}>
          <label className="field">이름
            <input name="displayName" value={name} onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))} autoComplete="nickname"
              aria-invalid={!!name && !!nameCheck.error} aria-describedby="name-msg" />
          </label>
          <p id="name-msg" className="msg" role="alert">{name && nameCheck.error ? nameCheck.error : ''}</p>
          <label className={`field${over ? ' field--over' : ''}`}>편지
            <textarea name="body" autoComplete="off" value={body} onChange={(e) => setDraft((d) => ({ ...d, body: e.target.value }))} aria-describedby="body-count" />
          </label>
          <p id="body-count" className={`decorate__count${over ? ' decorate__count--over' : ''}`}>
            {over ? `${len - MAX_BODY}자 넘었어요 · ` : ''}{len}/{MAX_BODY}자
          </p>
          <p className="sr" role="status">{over ? `${MAX_BODY}자를 넘었어요` : ''}</p>
          <p className="decorate__notice">{NOTICE}</p>
          <div className="decorate__actions">
            <button type="button" className="btn btn--ghost" onClick={back}>이전</button>
            <button type="submit" className="btn" disabled={!letterOk}>다음</button>
          </div>
        </form>
      </main>
    )
  }

  return (
    <main className="mytree mytree--msg">
      {brand}
      <h1 className="auth__title visit__title">어떤 장식을 달까요?</h1>
      <div className="decorate__body">
        <div className="shapes presets" role="radiogroup" aria-label="장식 종류">
          {PRESETS.map(([id, label]) => (
            <label key={id} className="shape">
              <input type="radio" name="preset" value={id} checked={preset === id} onChange={() => setDraft((d) => ({ ...d, preset: id }))} />
              <Ornament imageKey={id} />
              {label}
            </label>
          ))}
        </div>
        <div className="decorate__actions">
          <Link className="btn btn--ghost" to={`/t/${key}`}>취소</Link>
          <button className="btn" disabled={!preset} onClick={() => go('letter')}>다음</button>
        </div>
      </div>
    </main>
  )
}
