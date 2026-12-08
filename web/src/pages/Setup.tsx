import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import TreeView from '../components/TreeView'
import { ApiError, createTree, getMyTree, updateTree, type Color, type MyTree, type Shape } from '../lib/api'
import { messageFor } from '../lib/errors'
import { consumeNext, safeNext } from '../lib/redirect'
import { ASPECT, COLORS, SHAPES } from '../lib/treeMath'
import './pages.css'

export default function Setup() {
  const nav = useNavigate()
  const next = safeNext(useSearchParams()[0].get('next'))
  const [existing, setExisting] = useState<NonNullable<MyTree> | null>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [shape, setShape] = useState<Shape>('classic')
  const [color, setColor] = useState<Color>('red')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  // Always look for an existing tree first: Auth may land here after a failed lookup, and a second tree must never be offered.
  const load = useCallback(() => {
    getMyTree().then((t) => {
      if (t) { setExisting(t); setShape(t.shape); setColor(t.color) }
      setState('ready')
    }, () => setState('failed'))
  }, [])
  useEffect(load, [load])

  async function save() {
    setBusy(true); setError('')
    try {
      if (existing) await updateTree(shape, color)
      else await createTree(shape, color)
    } catch (e) {
      setBusy(false)
      return setError(messageFor(e instanceof ApiError ? e.code : 'unknown'))
    }
    nav(consumeNext(next), { replace: true })
  }

  const locked = !!existing && (existing.shape_locked || existing.decorations.length > 0)
  if (state !== 'ready') {
    return (
      <main className="setup">
        <p className="auth__brand">What's In My Tree</p>
        {state === 'loading'
          ? <p className="msg" role="status">트리를 확인하고 있어요…</p>
          : <><p className="msg" role="alert">트리 정보를 불러오지 못했어요. 연결을 확인하고 다시 시도해 주세요.</p>
              <button className="btn" onClick={() => { setState('loading'); load() }}>다시 시도</button></>}
      </main>
    )
  }
  return (
    <main className="setup">
      <p className="auth__brand">What's In My Tree</p>
      <h1 className="auth__title setup__title">{existing ? '트리를 바꿔요' : '트리를 골라요'}</h1>
      <div className="setup__pick">
        <fieldset className="setup__set" disabled={locked || busy}>
          <legend>모양</legend>
          <div className="shapes">
            {SHAPES.map((s) => (
              <label key={s.id} className="shape">
                <input type="radio" name="shape" value={s.id} checked={shape === s.id} onChange={() => setShape(s.id)} />
                <img src={`/trees/${s.id}-ink.webp`} alt="" width={ASPECT[s.id] * 72} height={72} draggable={false} />
                <span>{s.label}</span>
              </label>
            ))}
          </div>
          {locked && <p className="hint">장식이 달려서 모양은 바꿀 수 없어요</p>}
        </fieldset>
        <fieldset className="setup__set" disabled={busy}>
          <legend>색</legend>
          <div className="swatches">
            {COLORS.map((c) => (
              <label key={c.id} className="swatch">
                <input type="radio" name="color" value={c.id} checked={color === c.id} onChange={() => setColor(c.id)} />
                <span className="swatch__dot" style={{ background: c.hex }} />
                <span className="sr">{c.label}</span>
              </label>
            ))}
          </div>
          <p className="swatch__name" aria-hidden="true">{COLORS.find((c) => c.id === color)!.label}</p>
        </fieldset>
      </div>
      <div className="setup__preview"><TreeView shape={shape} color={color} decorations={existing?.decorations ?? []} /></div>
      <p className="msg" role="alert">{error}</p>
      <button className="btn" onClick={save} disabled={busy}>{busy ? '잠시만요…' : '이 트리로 할게요'}</button>
    </main>
  )
}
