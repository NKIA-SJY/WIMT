import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { ApiError } from '../lib/api'
import { composeArt, drawArt, encodeUnderLimit } from '../lib/compose'
import { addStroke, closePath, FILLS, PEN_COLORS, simplify, SPACE, undoStroke, WIDTHS, type Art, type Pt, type Stroke } from '../lib/draw'
import { messageFor } from '../lib/errors'
import { FRAME_KEYS, FRAME_LABELS } from '../lib/frames'
import FrameThumb from './FrameThumb'

type Props = {
  art: Art; onArt: (a: Art) => void
  ready: boolean; onReady: (b: Blob) => void
  onNext: () => void; onBack: () => void
}
const TOO_SMALL = '조금 더 크게 그려 주세요'
const DPR = () => Math.min(2, Math.max(1, window.devicePixelRatio || 1))

/** Draw an ornament: pick or draw the frame outline, paint inside it with a pen. Encodes the result through onReady. */
export default function DrawPad({ art, onArt, ready, onReady, onNext, onBack }: Props) {
  const cv = useRef<HTMLCanvasElement>(null)
  const [mode, setMode] = useState<'paint' | 'shape'>('paint')
  const [tracing, setTracing] = useState(false) // the next drag draws a new outline
  const [color, setColor] = useState<string>(PEN_COLORS[0].hex)
  const [w, setW] = useState<number>(WIDTHS[1].w)
  const [erase, setErase] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const artRef = useRef(art)
  const active = useRef<number | null>(null) // the one pointer that is drawing; a second finger is ignored
  const pts = useRef<Pt[]>([])
  const making = useRef(false)
  const dpr = useRef(DPR())
  useEffect(() => { artRef.current = art }, [art])

  const live = (): Stroke | undefined => (mode === 'paint' && pts.current.length ? { pts: pts.current, color, w, erase } : undefined)
  function redraw() {
    const ctx = cv.current?.getContext('2d')
    if (!ctx) return
    ctx.setTransform(dpr.current, 0, 0, dpr.current, 0, 0)
    drawArt(ctx, artRef.current, SPACE, live())
    if (mode === 'shape' && pts.current.length > 1) { // the outline being traced
      ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.lineWidth = 4; ctx.strokeStyle = '#E33529'
      ctx.beginPath(); pts.current.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.stroke()
    }
  }
  useEffect(redraw) // cheap at 256px: replay everything after every change

  const at = (e: PointerEvent<HTMLCanvasElement>): Pt => {
    const r = e.currentTarget.getBoundingClientRect()
    return { x: ((e.clientX - r.left) / (r.width || 1)) * SPACE, y: ((e.clientY - r.top) / (r.height || 1)) * SPACE }
  }
  const drawable = mode === 'paint' || tracing

  function down(e: PointerEvent<HTMLCanvasElement>) {
    if (!drawable || busy || active.current !== null) return
    active.current = e.pointerId
    e.currentTarget.setPointerCapture(e.pointerId)
    pts.current = [at(e)]
    setError('')
    redraw()
  }
  function move(e: PointerEvent<HTMLCanvasElement>) {
    if (e.pointerId !== active.current) return
    const p = at(e), last = pts.current[pts.current.length - 1]
    if (Math.hypot(p.x - last.x, p.y - last.y) < 1) return
    pts.current = [...pts.current, p]
    redraw()
  }
  // Up, cancel and lost capture all end the stroke; whichever comes first finishes it, the rest find no active pointer.
  function end(e: PointerEvent<HTMLCanvasElement>) {
    if (e.pointerId !== active.current) return
    active.current = null
    const done = pts.current
    pts.current = []
    if (mode === 'paint') onArt(addStroke(art, { pts: done, color, w, erase }))
    else {
      const closed = closePath(done)
      if (!closed) { setError(TOO_SMALL); redraw(); return }
      setTracing(false)
      onArt({ ...art, shape: 'custom', outline: simplify(closed) })
    }
  }

  async function next() {
    if (busy || making.current) return
    if (ready) return onNext()
    making.current = true
    setError(''); setBusy(true)
    try { onReady(await encodeUnderLimit(composeArt(art))); onNext() } catch (e) { setError(messageFor(e instanceof ApiError ? e.code : 'bad_image')) } finally { making.current = false; setBusy(false) }
  }

  const custom = art.shape === 'custom'
  return (
    <div className="decorate__body draw">
      <div className="draw__modes" role="group" aria-label="그리기 단계">
        <button type="button" disabled={busy} className="btn btn--ghost" aria-pressed={mode === 'paint'} onClick={() => { setMode('paint'); setTracing(false); setError('') }}>그림 그리기</button>
        <button type="button" disabled={busy} className="btn btn--ghost" aria-pressed={mode === 'shape'} onClick={() => { setMode('shape'); setError('') }}>틀 모양</button>
      </div>
      <canvas ref={cv} className="draw__stage" width={SPACE * dpr.current} height={SPACE * dpr.current} role="img"
        aria-label={mode === 'paint' ? `${custom ? '직접 그린' : FRAME_LABELS[art.shape as keyof typeof FRAME_LABELS]} 틀 안에 그림을 그려요` : '틀 모양 그리기'}
        style={{ touchAction: drawable ? 'none' : 'auto' }}
        onPointerDown={down} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end} />
      <p className="sr">그림은 손가락이나 마우스로 그려요. 그리기 어렵다면 틀 모양과 바탕색만 골라서도 장식을 만들 수 있어요.</p>
      {mode === 'shape' ? (
        <>
          <div className="shapes draw__shapes" role="radiogroup" aria-label="틀 모양">
            {FRAME_KEYS.map((k) => (
              <label key={k} className="shape">
                <input type="radio" name="drawframe" disabled={busy} value={k} checked={!tracing && art.shape === k} onChange={() => { setTracing(false); setError(''); onArt({ ...art, shape: k }) }} />
                <FrameThumb k={k} />
                {FRAME_LABELS[k]}
              </label>
            ))}
            <label className="shape">
              <input type="radio" name="drawframe" disabled={busy} value="custom" checked={tracing || custom} onChange={() => { setTracing(true); setError('') }} />
              <span className="draw__pen" aria-hidden="true">✎</span>
              내가 그리기
            </label>
          </div>
          <p className="draw__hint">{tracing ? '손가락으로 닫힌 모양을 한 번에 그려 주세요' : custom ? '내가 그린 틀이에요' : '틀을 고르거나 직접 그려 보세요'}</p>
          {custom && !tracing && <button type="button" disabled={busy} className="btn btn--ghost" onClick={() => { setTracing(true); setError('') }}>다시 그리기</button>}
        </>
      ) : (
        <>
          <div className="draw__row" role="group" aria-label="펜 색">
            {PEN_COLORS.map((c) => (
              <button key={c.hex} type="button" disabled={busy} className="draw__tool draw__swatch" aria-label={`${c.label} 펜`} aria-pressed={!erase && color === c.hex}
                onClick={() => { setColor(c.hex); setErase(false) }}><span style={{ background: c.hex }} /></button>
            ))}
            <button type="button" disabled={busy} className="draw__tool" aria-pressed={erase} onClick={() => setErase((v) => !v)}>지우개</button>
          </div>
          <div className="draw__row" role="group" aria-label="굵기">
            {WIDTHS.map((x) => (
              <button key={x.w} type="button" disabled={busy} className="draw__tool" aria-label={x.label} aria-pressed={w === x.w} onClick={() => setW(x.w)}>
                <i style={{ width: x.w + 4, height: x.w + 4 }} />
              </button>
            ))}
            <button type="button" className="draw__tool" disabled={busy || art.strokes.length <= art.baked} onClick={() => onArt(undoStroke(art))}>되돌리기</button>
          </div>
          <div className="draw__row" role="group" aria-label="바탕색">
            <span className="draw__label">바탕</span>
            {FILLS.map((c) => (
              <button key={c.hex} type="button" disabled={busy} className="draw__tool draw__swatch" aria-label={`바탕 ${c.label}`} aria-pressed={art.bg === c.hex}
                onClick={() => onArt({ ...art, bg: c.hex })}><span style={{ background: c.hex }} /></button>
            ))}
          </div>
        </>
      )}
      <p className="msg" role="alert">{error}</p>
      <div className="decorate__actions">
        <button type="button" className="btn btn--ghost" onClick={onBack}>이전</button>
        <button type="button" className="btn" disabled={busy} onClick={next}>{busy ? '만드는 중…' : '다음'}</button>
      </div>
    </div>
  )
}
