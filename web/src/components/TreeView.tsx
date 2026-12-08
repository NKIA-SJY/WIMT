import { type CSSProperties, type KeyboardEvent as RKeyboardEvent, useEffect, useLayoutEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react'
import type { Color, Shape } from '../lib/api'
import { stageScale, treeStage } from '../lib/stage'
import { ASPECT, clampPan, COLORS, loadMask, pinchZoom, toTreeCoords } from '../lib/treeMath'
import Ornament from './Ornament'
import './tree.css'

type Props = {
  shape: Shape
  color: Color
  decorations: { id: string; image_key: string; x: number; y: number }[]
  onOrnamentTap?: (id: string) => void
  placing?: { image_key: string; src?: string; onPlace: (x: number, y: number) => void }
}
type Pt = { x: number; y: number }
const TAP_SLOP = 6 // px a finger may drift and still count as a tap
const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y)

export default function TreeView({ shape, color, decorations, onOrnamentTap, placing }: Props) {
  const stage = treeStage(decorations.length)
  const vp = useRef<HTMLDivElement>(null)
  const zoomEl = useRef<HTMLDivElement>(null)
  const boxEl = useRef<HTMLDivElement>(null)
  // Pan/zoom live in refs and are written straight to one CSS transform: no React render per frame.
  const view = useRef({ x: 0, y: 0, z: 1 })
  const ptrs = useRef(new Map<number, Pt>())
  const g = useRef({ moved: false, multi: false, start: { x: 0, y: 0 }, last: { x: 0, y: 0 }, d0: 1, z0: 1, c: { x: 0, y: 0 } })
  // undefined = mask still loading (reject everything), null = unavailable (accept), fn = sampler
  const alpha = useRef<((x: number, y: number) => number) | null | undefined>(undefined)
  const [pend, setPend] = useState<Pt | null>(null)
  const isPlacing = !!placing

  const apply = () => {
    const v = view.current, vpe = vp.current, bx = boxEl.current
    if (!vpe || !bx || !zoomEl.current) return
    v.x = clampPan(v.x, bx.offsetWidth * v.z, vpe.clientWidth)
    v.y = clampPan(v.y, bx.offsetHeight * v.z, vpe.clientHeight)
    zoomEl.current.style.transform = `translate(${v.x}px, ${v.y}px) scale(${v.z})`
  }
  useLayoutEffect(apply, [stage, shape])
  useEffect(() => {
    if (!isPlacing) return
    let live = true
    alpha.current = undefined
    loadMask(shape).then((f) => { if (live) alpha.current = f })
    return () => { live = false; alpha.current = undefined; setPend(null) }
  }, [isPlacing, shape])

  // Mask alpha < .5 is outside the tree. Not loaded yet: reject. Failed/no canvas: accept.
  // ponytail: cosmetic rule only (server does not enforce it); a broken mask must not block sending letters.
  const allowed = (x: number, y: number) => alpha.current === null || (!!alpha.current && alpha.current(x, y) >= 0.5)

  function place(cx: number, cy: number) {
    if (!placing || !boxEl.current) return
    const { x, y } = toTreeCoords(cx, cy, boxEl.current.getBoundingClientRect())
    if (!allowed(x, y)) return
    setPend({ x, y })
    placing.onPlace(x, y)
  }

  function down(e: RPointerEvent) {
    const p = { x: e.clientX, y: e.clientY }
    ptrs.current.set(e.pointerId, p)
    const s = g.current
    if (ptrs.current.size === 1) Object.assign(s, { moved: false, multi: false, start: p, last: p })
    if (ptrs.current.size === 2) {
      const [a, b] = [...ptrs.current.values()]
      Object.assign(s, { multi: true, moved: true, d0: Math.max(1, dist(a, b)), z0: view.current.z, c: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } })
    }
  }
  function move(e: RPointerEvent) {
    if (!ptrs.current.has(e.pointerId)) return
    const p = { x: e.clientX, y: e.clientY }
    ptrs.current.set(e.pointerId, p)
    const s = g.current, v = view.current
    if (s.multi) {
      if (ptrs.current.size < 2) return
      const [a, b] = [...ptrs.current.values()]
      const c = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
      v.z = pinchZoom(s.z0, s.d0, dist(a, b))
      v.x += c.x - s.c.x; v.y += c.y - s.c.y
      s.c = c
      vp.current?.setPointerCapture(e.pointerId)
      return apply()
    }
    if (!s.moved && dist(p, s.start) < TAP_SLOP) return
    s.moved = true
    vp.current?.setPointerCapture(e.pointerId) // only once it is a drag, so a tap still clicks the ornament
    if (placing) place(p.x, p.y)
    else { v.x += p.x - s.last.x; v.y += p.y - s.last.y; apply() }
    s.last = p
  }
  function up(e: RPointerEvent) {
    if (!ptrs.current.delete(e.pointerId)) return
    const s = g.current
    if (ptrs.current.size === 0 && !s.moved && !s.multi && e.type === 'pointerup') place(e.clientX, e.clientY)
  }

  // Keyboard alternative to drag/pinch: +/- zoom, arrows pan (or nudge the pending ornament while placing).
  function key(e: RKeyboardEvent) {
    const v = view.current
    if (e.key === '+' || e.key === '=' || e.key === '-') {
      v.z = Math.min(3, Math.max(1, v.z * (e.key === '-' ? 1 / 1.25 : 1.25)))
      return apply()
    }
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
    if (!d) return
    e.preventDefault()
    if (!placing || !boxEl.current) { v.x -= d[0] * 40; v.y -= d[1] * 40; return apply() }
    const cur = pend ?? { x: 0.5, y: 0.5 }
    const { x, y } = { x: Math.min(1, Math.max(0, cur.x + d[0] * 0.03)), y: Math.min(1, Math.max(0, cur.y + d[1] * 0.03)) }
    if (!allowed(x, y)) return
    setPend({ x, y })
    placing.onPlace(x, y)
  }

  const fill = COLORS.find((c) => c.id === color)!.hex
  return (
    <div ref={vp} className="tv" data-stage={stage} role="group" aria-label="트리" tabIndex={0} onKeyDown={key}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      <div ref={zoomEl} className="tv__zoom">
        <div ref={boxEl} className="tv__box" style={{ '--ar': ASPECT[shape], ...(stage === 1 ? {} : { height: `${stageScale(stage) * 100}%` }), aspectRatio: ASPECT[shape] } as CSSProperties}>
          <div className="tv__fill" style={{ background: fill, maskImage: `url(/trees/${shape}-mask.webp)`, WebkitMaskImage: `url(/trees/${shape}-mask.webp)` }} />
          <img className="tv__ink" src={`/trees/${shape}-ink.webp`} alt="" draggable={false} />
          {decorations.map((d) => {
            const pos = { left: `${d.x * 100}%`, top: `${d.y * 100}%` }
            const img = <Ornament imageKey={d.image_key} />
            return onOrnamentTap ? (
              <button key={d.id} type="button" data-id={d.id} className="orn" style={pos} aria-label="장식 보기"
                onClick={() => { if (!g.current.moved && !placing) onOrnamentTap(d.id) }}>{img}</button>
            ) : (
              <div key={d.id} data-id={d.id} className="orn" style={pos}>{img}</div>
            )
          })}
          {placing && pend && (
            <div className="orn orn--pending" style={{ left: `${pend.x * 100}%`, top: `${pend.y * 100}%` }}>
              <Ornament imageKey={placing.image_key} src={placing.src} />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
