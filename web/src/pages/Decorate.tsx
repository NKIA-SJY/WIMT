import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router'
import DrawPad from '../components/DrawPad'
import FramePhoto from '../components/FramePhoto'
import KindPick from '../components/KindPick'
import TreeView from '../components/TreeView'
import { ApiError, getMyTree, getTreeByKey, sendDecoration, uploadImage, type TreeView as TreeData } from '../lib/api'
import { validateName } from '../lib/auth'
import { START_ART, type Art } from '../lib/draw'
import { messageFor } from '../lib/errors'
import { FRAME_KEYS, type FrameKey } from '../lib/frames'
import { START_FIT, type Fit } from '../lib/photoFit'
import { isValidShareKey } from '../lib/keys'
import { charCount } from '../lib/text'
import TreeError from './TreeError'
import './pages.css'
import './mytree.css'
import './decorate.css'

const MAX_BODY = 1000
const NOTICE = "편지는 12월 25일부터 트리 주인만 볼 수 있으며, 운영자는 열람하지 않습니다. 보낸 편지는 '내가 보낸 편지'에서 본인도 볼 수 있습니다."
type Step = 'pick' | 'frame' | 'draw' | 'letter' | 'place'
// uploadKey: the Worker key of this frame's or drawing's image once uploaded, kept so a failed send never uploads (and spends the daily quota) twice.
type Draft = { kind: 'preset' | 'frame' | 'drawn'; preset: string; frame: FrameKey; uploadKey: string; name: string; body: string }
const draftKey = (k: string) => `decorate-draft:${k}`
const UPLOAD_KEY = /^u_[A-Za-z0-9_-]{22}$/

function loadDraft(k: string): Draft {
  try {
    const d = JSON.parse(sessionStorage.getItem(draftKey(k)) ?? '{}') as Partial<Draft>
    return {
      kind: d.kind === 'frame' || d.kind === 'drawn' ? d.kind : 'preset', preset: typeof d.preset === 'string' ? d.preset : '',
      frame: FRAME_KEYS.includes(d.frame as FrameKey) ? (d.frame as FrameKey) : 'circle',
      uploadKey: typeof d.uploadKey === 'string' && UPLOAD_KEY.test(d.uploadKey) ? d.uploadKey : '',
      name: typeof d.name === 'string' ? d.name : '', body: typeof d.body === 'string' ? d.body : '',
    }
  } catch { return { kind: 'preset', preset: '', frame: 'circle', uploadKey: '', name: '', body: '' } }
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
  const [sent, setSent] = useState<{ x: number; y: number; imageKey: string } | null>(null)
  const sendingRef = useRef(false)
  const { kind, preset, frame, name, body } = draft
  // Frame photo: the decoded photo, how it sits in the frame, and the encoded result. None survive a reload (the draft keeps text only).
  const [photo, setPhoto] = useState<ImageBitmap | null>(null)
  const [fit, setFit] = useState<Fit>(START_FIT)
  const [art, setArt] = useState<Art>(START_ART) // the drawing, same: gone after a reload
  const [blob, setBlob] = useState<Blob | null>(null)
  const [previewUrl, setPreviewUrl] = useState('')
  const photoRef = useRef<ImageBitmap | null>(null)
  useEffect(() => () => photoRef.current?.close(), [])
  useEffect(() => {
    if (!blob) { setPreviewUrl(''); return }
    const u = URL.createObjectURL(blob)
    setPreviewUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [blob])
  // Any change to frame, photo or fit makes the encoded image (and its upload) stale.
  const stale0 = () => { setBlob(null); setDraft((d) => (d.uploadKey ? { ...d, uploadKey: '' } : d)) }
  const uploaded = kind !== 'preset' // frame photos and drawings are made here, then uploaded at send time
  const own: Step = kind === 'drawn' ? 'draw' : 'frame'
  // A newly composed image is a different image: the stored upload key no longer belongs to it. (Retrying the same blob never composes again.)
  const newBlob = (b: Blob) => { stale0(); setBlob(b) }
  const chosen = uploaded ? !!blob : !!preset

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
  const step: Step =
    uploaded && (wanted === own || (!!wanted && !blob)) ? own
      : !chosen ? 'pick' : wanted === 'place' && letterOk ? 'place' : wanted ? 'letter' : 'pick'
  const go = (s: Step) => nav(loc.pathname, { state: { step: s } })
  const back = () => {
    if (loc.key !== 'default') return nav(-1)
    const prev: Step = step === 'place' ? 'letter' : step === 'letter' && uploaded ? own : 'pick'
    nav(loc.pathname, { state: prev === 'pick' ? null : { step: prev }, replace: true })
  }

  // A history step without the input it needs (after a reload) is dropped: preset kind only; frame and drawn kinds land on their own step.
  const stale = !chosen && !!wanted && !uploaded
  useEffect(() => { if (stale) nav(loc.pathname, { state: null, replace: true }) }, [stale, nav, loc.pathname])

  async function send() {
    if (sendingRef.current || !pos || !tree) return
    sendingRef.current = true
    setSending(true); setError('')
    const reused = uploaded && !!draft.uploadKey // this key went through an earlier send call
    try {
      let imageKey = preset
      if (uploaded) {
        imageKey = draft.uploadKey
        if (!imageKey) {
          if (!blob) throw new ApiError('bad_image')
          imageKey = await uploadImage(blob)
          setDraft((d) => ({ ...d, uploadKey: imageKey })) // a failed send below retries with this key, not a new upload
        }
      }
      await sendDecoration({ key, kind, imageKey, x: pos.x, y: pos.y, displayName: nameCheck.name, body })
      try { sessionStorage.removeItem(draftKey(key)) } catch { /* the decoration is already sent; never report an error for it */ }
      setSent({ ...pos, imageKey })
    } catch (e) {
      const code = e instanceof ApiError ? e.code : 'unknown'
      // A reused key rejected as bad_input is either a send whose response was lost (it did go through) or a key that is no longer usable.
      // ponytail: judged by my_sent_count rising since load; a send from another tab in between would read as success.
      if (reused && code === 'bad_input') {
        const fresh = await getTreeByKey(key).catch(() => null)
        if (fresh && fresh.my_sent_count > tree.my_sent_count) {
          try { sessionStorage.removeItem(draftKey(key)) } catch { /* already sent */ }
          setSent({ ...pos, imageKey: draft.uploadKey })
          return
        }
        if (fresh) setDraft((d) => ({ ...d, uploadKey: '' })) // next try uploads again
      }
      setError(messageFor(code))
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
            decorations={[...tree.decorations, { id: 'mine', image_key: sent.imageKey, x: sent.x, y: sent.y }]} />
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
            placing={{ image_key: uploaded ? draft.uploadKey || 'frame-preview' : preset, src: uploaded ? previewUrl : undefined, onPlace: (x, y) => setPos({ x, y }) }} />
        </div>
        {error && <p className="msg" role="alert">{error}</p>}
        <div className="decorate__actions">
          <button className="btn btn--ghost" onClick={back} disabled={sending}>이전</button>
          <button className="btn" onClick={send} disabled={!pos || sending}>{sending ? '다는 중…' : '여기에 달기'}</button>
        </div>
      </main>
    )
  }

  if (step === 'frame') {
    return (
      <main className="mytree mytree--msg">
        {brand}
        <h1 className="auth__title visit__title">틀에 사진을 넣어요</h1>
        <FramePhoto frame={frame} onFrame={(k) => { stale0(); setDraft((d) => ({ ...d, frame: k })) }}
          photo={photo} onPhoto={(b) => { photoRef.current?.close(); photoRef.current = b; stale0(); setPhoto(b) }}
          fit={fit} onFit={(f) => { stale0(); setFit(f) }}
          ready={!!blob} onReady={newBlob} onNext={() => go('letter')} onBack={back} />
      </main>
    )
  }

  if (step === 'draw') {
    return (
      <main className="mytree mytree--msg">
        {brand}
        <h1 className="auth__title visit__title">직접 그려요</h1>
        <DrawPad art={art} onArt={(a) => { stale0(); setArt(a) }} ready={!!blob} onReady={newBlob} onNext={() => go('letter')} onBack={back} />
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
      <KindPick kind={kind} preset={preset} cancelTo={`/t/${key}`}
        onPreset={(id) => { if (kind !== 'preset') stale0(); setDraft((d) => ({ ...d, kind: 'preset', preset: id })) }}
        onPhoto={() => { if (kind !== 'frame') stale0(); setDraft((d) => ({ ...d, kind: 'frame' })); go('frame') }}
        onDraw={() => { if (kind !== 'drawn') stale0(); setDraft((d) => ({ ...d, kind: 'drawn' })); go('draw') }}
        onNext={() => go('letter')} />
    </main>
  )
}
