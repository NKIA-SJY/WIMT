import { useCallback, useEffect, useRef, useState } from 'react'
import Modal from './Modal'
import { deleteDecoration, getMyLetters, reportDecoration, type ReceivedLetter } from '../lib/api'
import { messageFor } from '../lib/errors'
import { charCount } from '../lib/text'
import './letter.css'

export const fmtDate = (iso: string) =>
  new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', year: 'numeric', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(iso))

type Props = {
  /** Letters readable (server time past letters_open_at). */
  isOpen: boolean
  remaining: string
  /** 'list' = mailbox, otherwise a decoration id. */
  target: string | null
  onTarget: (t: string | null) => void
  onRemoved: (id: string) => void
}
type Confirm = { kind: 'delete' | 'report'; id: string } | null

/** Letter list/card + delete/report confirmations. Letter text is rendered only as text nodes. */
export default function LetterCard({ isOpen, remaining, target, onTarget, onRemoved }: Props) {
  const [letters, setLetters] = useState<ReceivedLetter[] | null>(null)
  const [loadErr, setLoadErr] = useState('')
  const loading = useRef(false)
  const [confirm, setConfirm] = useState<Confirm>(null)
  const [reason, setReason] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const busyRef = useRef(false)
  const [done, setDone] = useState('')

  const fetchLetters = useCallback(() => {
    if (loading.current) return
    loading.current = true
    setLoadErr('')
    getMyLetters().then(setLetters, (e) => setLoadErr(messageFor(e?.code ?? ''))).finally(() => { loading.current = false })
  }, [])
  // Never before open; cached after the first success, failures are not cached.
  useEffect(() => { if (target && isOpen && !letters && !loadErr) fetchLetters() }, [target, isOpen, letters, loadErr, fetchLetters])

  const letter = letters?.find((l) => l.decoration_id === target)
  const close = () => onTarget(null)
  const ask = (kind: 'delete' | 'report') => { setReason(''); setErr(''); setConfirm({ kind, id: target! }) }
  const cancel = () => { if (!busyRef.current) setConfirm(null) }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!confirm || busyRef.current) return
    const n = charCount(reason.trim())
    if (confirm.kind === 'report' && (n < 1 || n > 200)) return setErr('신고 사유를 1~200자로 적어 주세요.')
    busyRef.current = true; setBusy(true); setErr('')
    try {
      if (confirm.kind === 'delete') await deleteDecoration(confirm.id)
      else await reportDecoration(confirm.id, reason.trim())
      setLetters((ls) => ls && ls.filter((l) => l.decoration_id !== confirm.id))
      onRemoved(confirm.id)
      setDone(confirm.kind === 'delete' ? '장식을 지웠어요.' : '신고했어요. 이 장식은 내 트리에서 가려졌어요.')
      setConfirm(null); onTarget(null)
    } catch (x) { setErr(messageFor((x as { code?: string }).code ?? '')) }
    finally { busyRef.current = false; setBusy(false) }
  }

  const actions = (
    <div className="letter__actions">
      <button className="btn btn--ghost" onClick={() => ask('report')}>신고</button>
      <button className="btn btn--ghost" onClick={() => ask('delete')}>지우기</button>
    </div>
  )
  let main: React.ReactNode, title = ''
  if (target === 'list' || !target) {
    title = isOpen ? '받은 편지' : '12월 25일에 열려요'
    main = !isOpen ? <p>그때까지 남은 시간은 {remaining}이에요. 편지는 크리스마스에 한꺼번에 열려요.</p>
      : loadErr ? <><p className="msg" role="alert">{loadErr}</p><button className="btn" onClick={fetchLetters}>다시 시도</button></>
      : !letters ? <p className="msg" role="status">편지를 불러오고 있어요…</p>
      : !letters.length ? <p>아직 읽을 편지가 없어요.</p>
      : <ul className="letter__list">{letters.map((l) => (
          <li key={l.decoration_id}><button className="letter__row" onClick={() => onTarget(l.decoration_id)}>
            <b>{l.sender_display_name}</b><span>{l.body.split('\n')[0]}</span></button></li>))}</ul>
  } else if (!isOpen) {
    title = '12월 25일에 열려요'
    main = <><p>그때까지 남은 시간은 {remaining}이에요. 편지는 크리스마스에 열려요. 그 전에도 이 장식을 지우거나 신고할 수 있어요.</p>{actions}</>
  } else if (loadErr) {
    title = '편지'
    main = <><p className="msg" role="alert">{loadErr}</p><button className="btn" onClick={fetchLetters}>다시 시도</button></>
  } else if (!letters) {
    title = '편지'
    main = <p className="msg" role="status">편지를 불러오고 있어요…</p>
  } else if (!letter) {
    title = '편지'
    main = <p>이 장식의 편지를 찾을 수 없어요.</p>
  } else {
    title = `${letter.sender_display_name}님의 편지`
    main = <>
      <p className="letter__body" tabIndex={0}>{letter.body}</p>
      <p className="letter__date">{fmtDate(letter.created_at)}</p>
      {actions}
    </>
  }

  return (
    <>
      <Modal open={!!target} onClose={close} title={title}>{main}</Modal>
      <Modal open={!!confirm} onClose={cancel} title={confirm?.kind === 'report' ? '이 장식을 신고할까요?' : '이 장식을 지울까요?'}>
        <form className="form" onSubmit={submit}>
          {confirm?.kind === 'report' ? (
            <label className="field">신고 사유 (1~200자)
              <textarea value={reason} onChange={(e) => { setReason(e.target.value); setErr('') }} rows={4} name="reason" autoComplete="off" placeholder="어떤 점이 문제인지 적어 주세요…" />
              <span className={`letter__count${charCount(reason) > 200 ? ' letter__count--over' : ''}`}>{charCount(reason)}/200</span>
            </label>
          ) : <p>지운 장식과 편지는 되돌릴 수 없어요.</p>}
          {err && <p className="msg" role="alert">{err}</p>}
          <button className="btn" type="submit" disabled={busy}>{confirm?.kind === 'report' ? '신고하기' : '지우기'}</button>
        </form>
      </Modal>
      <Modal open={!!done && !target && !confirm} onClose={() => setDone('')} title="완료"><p>{done}</p></Modal>
    </>
  )
}
