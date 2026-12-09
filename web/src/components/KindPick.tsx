import { Link } from 'react-router'
import Ornament from './Ornament'

export const PRESETS = [
  ['preset-01', '별'], ['preset-02', '방울'], ['preset-03', '지팡이 사탕'], ['preset-04', '양말'],
  ['preset-05', '리스'], ['preset-06', '눈사람'], ['preset-07', '선물'], ['preset-08', '종'],
] as const

const Pencil = () => (
  <svg viewBox="0 0 48 48" width="48" height="48" aria-hidden="true" fill="none" stroke="#1A1A1A" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round">
    <path d="M10 38 L12 29 L32 9 L39 16 L19 36 Z" fill="#AFD8FB" /><path d="M29 12 L36 19" /><path d="M10 38 L19 36" /><path d="M8 43 C16 40 22 45 40 42" stroke="#E33529" />
  </svg>
)
const Photo = () => (
  <svg viewBox="0 0 48 48" width="48" height="48" aria-hidden="true" fill="none" stroke="#1A1A1A" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round">
    <path d="M24 5 L29 17 L42 18 L32 27 L35 41 L24 34 L13 41 L16 27 L6 18 L19 17 Z" fill="#FDFAF5" /><circle cx="24" cy="23" r="5" fill="#AFD8FB" />
  </svg>
)

type Props = {
  kind: 'preset' | 'frame' | 'drawn'; preset: string
  onPreset: (id: string) => void; onPhoto: () => void; onDraw: () => void; onNext: () => void; cancelTo: string
}

/** Step 1: three ways to make an ornament: draw it, put a photo in a frame, or take a ready-made one. */
export default function KindPick({ kind, preset, onPreset, onPhoto, onDraw, onNext, cancelTo }: Props) {
  return (
    <div className="decorate__body kind">
      <button type="button" id="kind-draw" className="kind__way" onClick={onDraw}>
        <Pencil />
        <span><b>직접 그리기</b><small>틀도 그림도 내 손으로 그려요</small></span>
      </button>
      <button type="button" id="kind-frame" className="kind__way" onClick={onPhoto}>
        <Photo />
        <span><b>사진 넣기</b><small>틀을 고르고 사진을 넣어요</small></span>
      </button>
      <p className="kind__head"><b>완성 장식</b> <small>8가지 중에 골라요</small></p>
      <div className="shapes presets" role="radiogroup" aria-label="장식 종류">
        {PRESETS.map(([id, label]) => (
          <label key={id} className="shape">
            <input type="radio" name="preset" value={id} checked={kind === 'preset' && preset === id} onChange={() => onPreset(id)} />
            <Ornament imageKey={id} />
            {label}
          </label>
        ))}
      </div>
      <div className="decorate__actions">
        <Link className="btn btn--ghost" to={cancelTo}>취소</Link>
        <button className="btn" disabled={kind !== 'preset' || !preset} onClick={onNext}>다음</button>
      </div>
    </div>
  )
}
