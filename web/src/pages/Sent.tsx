import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import Ornament from '../components/Ornament'
import { fmtDate } from '../components/LetterCard'
import { getSentLetters, type SentLetter } from '../lib/api'
import { messageFor } from '../lib/errors'
import './pages.css'
import '../components/letter.css'

function Item({ l }: { l: SentLetter }) {
  const [more, setMore] = useState(false)
  const [long, setLong] = useState(false)
  // Measure after render: is the clamped text actually cut off?
  const ref = useCallback((el: HTMLParagraphElement | null) => { if (el && !more) setLong(el.scrollHeight > el.clientHeight + 1) }, [more])
  const id = `sent-${l.decoration_id}`
  return (
    <li className="sent__item">
      <Ornament imageKey={l.image_key} />
      <div className="sent__meta">
        <b className="sent__to">{l.recipient_name}님의 트리</b>
        <span className="sent__date">{fmtDate(l.created_at)}</span>
      </div>
      <p id={id} ref={ref} className={`sent__text${more ? '' : ' sent__text--clamp'}`}>{l.body}</p>
      {(long || more) && (
        <button className="link sent__more" aria-expanded={more} aria-controls={id} onClick={() => setMore(!more)}>{more ? '접기' : '펼치기'}</button>
      )}
    </li>
  )
}

export default function Sent() {
  const [list, setList] = useState<SentLetter[] | null>(null)
  const [err, setErr] = useState('')
  const load = useCallback(() => {
    setErr('')
    getSentLetters().then(setList, (e) => setErr(messageFor(e?.code ?? '')))
  }, [])
  useEffect(load, [load])
  return (
    <main className="sent">
      <p className="auth__brand" translate="no">What's In My Tree</p>
      <Link to="/me" className="link">← 내 트리로</Link>
      <h1 className="auth__title sent__title">내가 보낸 편지</h1>
      {err ? <><p className="msg" role="alert">{err}</p><button className="btn" onClick={load}>다시 시도</button></>
        : !list ? <p className="msg" role="status">편지를 불러오고 있어요…</p>
        : !list.length ? (
          <div className="sent__empty">
            <p>아직 보낸 편지가 없어요. 친구가 보낸 트리 링크로 들어가 장식을 달아 보세요.</p>
            <Link to="/me" className="btn visit__cta">내 트리로 가기</Link>
          </div>)
        : <ul className="sent__list">{list.map((l) => <Item key={l.decoration_id} l={l} />)}</ul>}
    </main>
  )
}
