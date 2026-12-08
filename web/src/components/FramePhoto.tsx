import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { ApiError } from '../lib/api'
import { composeFrame, drawFrame, encodeUnderLimit } from '../lib/compose'
import { messageFor } from '../lib/errors'
import { FRAME_KEYS, FRAME_LABELS, type FrameKey } from '../lib/frames'
import { loadPhoto } from '../lib/photo'
import { clampFit, nudgeZoom, pinchFit, START_FIT, type Fit } from '../lib/photoFit'

type Props = {
  frame: FrameKey; onFrame: (k: FrameKey) => void
  photo: ImageBitmap | null; onPhoto: (b: ImageBitmap) => void
  fit: Fit; onFit: (f: Fit) => void
  ready: boolean; onReady: (b: Blob) => void
  onNext: () => void; onBack: () => void
}
type Pt = { x: number; y: number }
const PREVIEW = 384
const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y)
const mid = (a: Pt, b: Pt) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })

function Thumb({ k }: { k: FrameKey }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => { if (ref.current) drawFrame(ref.current, null, START_FIT, k) }, [k])
  return <canvas ref={ref} width={96} height={96} aria-hidden="true" />
}

/** Frame choice + photo fitting: drag, pinch or +/- so the photo always covers the frame. Returns the encoded image through onReady. */
export default function FramePhoto({ frame, onFrame, photo, onPhoto, fit, onFit, ready, onReady, onNext, onBack }: Props) {
  const cv = useRef<HTMLCanvasElement>(null)
  const [busy, setBusy] = useState<'' | 'open' | 'make'>('')
  const [error, setError] = useState('')
  const ptrs = useRef(new Map<number, Pt>())
  const pinch = useRef({ z0: 1, d0: 1, c: { x: 0, y: 0 } })
  const fitRef = useRef(fit)
  const making = useRef(false)
  useEffect(() => { fitRef.current = fit }, [fit])

  useEffect(() => { if (cv.current) drawFrame(cv.current, photo, fit, frame) }, [photo, fit, frame])

  const set = (f: Fit) => { if (!photo) return; const c = clampFit(f, photo.width, photo.height); fitRef.current = c; onFit(c) }
  const zoom = (factor: number) => { if (photo) { const f = nudgeZoom(fitRef.current, photo.width, photo.height, factor); fitRef.current = f; onFit(f) } }

  async function pick(file: File | undefined) {
    if (!file) return
    setError(''); setBusy('open')
    try { onPhoto(await loadPhoto(file)); onFit(START_FIT) } catch (e) { setError(messageFor(e instanceof ApiError ? e.code : 'bad_photo')) } finally { setBusy('') }
  }

  async function next() {
    if (!photo || busy || making.current) return
    if (ready) return onNext()
    making.current = true
    setError(''); setBusy('make')
    try { onReady(await encodeUnderLimit(composeFrame(photo, fitRef.current, frame))); onNext() } catch (e) { setError(messageFor(e instanceof ApiError ? e.code : 'bad_image')) } finally { making.current = false; setBusy('') }
  }

  function down(e: PointerEvent<HTMLCanvasElement>) {
    ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    e.currentTarget.setPointerCapture(e.pointerId)
    if (ptrs.current.size === 2) {
      const [a, b] = [...ptrs.current.values()]
      pinch.current = { z0: fitRef.current.z, d0: Math.max(1, dist(a, b)), c: mid(a, b) }
    }
  }
  function move(e: PointerEvent<HTMLCanvasElement>) {
    const prev = ptrs.current.get(e.pointerId)
    if (!prev || !photo) return
    const p = { x: e.clientX, y: e.clientY }
    ptrs.current.set(e.pointerId, p)
    const w = e.currentTarget.getBoundingClientRect().width || 1, f = fitRef.current
    if (ptrs.current.size === 1) return set({ ...f, ox: f.ox + (p.x - prev.x) / w, oy: f.oy + (p.y - prev.y) / w })
    if (ptrs.current.size === 2) {
      const [a, b] = [...ptrs.current.values()], c = mid(a, b), s = pinch.current
      const z = pinchFit(f, photo.width, photo.height, s.z0, s.d0, dist(a, b))
      const dx = (c.x - s.c.x) / w, dy = (c.y - s.c.y) / w
      s.c = c
      set({ ...z, ox: z.ox + dx, oy: z.oy + dy })
    }
  }
  // Up, cancel and lost capture all end a pointer; a stale entry would turn the next single touch into a pinch.
  const up = (e: PointerEvent<HTMLCanvasElement>) => { ptrs.current.delete(e.pointerId) }
  function key(e: KeyboardEvent) {
    const f = fitRef.current
    if (e.key === '+' || e.key === '=') return zoom(1.25)
    if (e.key === '-') return zoom(1 / 1.25)
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
    if (!d) return
    e.preventDefault()
    set({ ...f, ox: f.ox + d[0] * 0.04, oy: f.oy + d[1] * 0.04 })
  }

  return (
    <div className="decorate__body frame">
      <div className="shapes frame__choices" role="radiogroup" aria-label="틀 모양">
        {FRAME_KEYS.map((k) => (
          <label key={k} className="shape">
            <input type="radio" name="frame" value={k} checked={frame === k} onChange={() => onFrame(k)} />
            <Thumb k={k} />
            {FRAME_LABELS[k]}
          </label>
        ))}
      </div>
      <canvas ref={cv} className="frame__stage" width={PREVIEW} height={PREVIEW} tabIndex={photo ? 0 : -1}
        role={photo ? 'group' : 'img'} aria-label={photo ? '사진 위치 조정. 끌어서 옮기고 두 손가락이나 더하기, 빼기 키로 크기를 바꿔요' : `${FRAME_LABELS[frame]} 틀`}
        onKeyDown={key} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onLostPointerCapture={up} />
      <div className="frame__tools">
        <button type="button" className="btn btn--ghost frame__zoom" aria-label="사진 줄이기" disabled={!photo} onClick={() => zoom(1 / 1.25)}>−</button>
        <label className="btn btn--ghost frame__file">
          {busy === 'open' ? '사진을 여는 중…' : photo ? '다른 사진 고르기' : '사진 고르기'}
          <input type="file" name="photo" accept="image/*" disabled={busy !== ''} onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = '' }} />
        </label>
        <button type="button" className="btn btn--ghost frame__zoom" aria-label="사진 키우기" disabled={!photo} onClick={() => zoom(1.25)}>+</button>
      </div>
      <p className="msg" role="alert">{error}</p>
      <div className="decorate__actions">
        <button type="button" className="btn btn--ghost" onClick={onBack}>이전</button>
        <button type="button" className="btn" disabled={!photo || busy !== ''} onClick={next}>{busy === 'make' ? '만드는 중…' : '다음'}</button>
      </div>
    </div>
  )
}
