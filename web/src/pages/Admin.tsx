import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import Modal from '../components/Modal'
import Ornament from '../components/Ornament'
import { adminBan, adminListReports, adminRemove, adminRestore, type Report } from '../lib/api'
import { messageFor } from '../lib/errors'
import { fmtDate } from '../lib/text'
import './pages.css'
import './admin.css'

type Confirm = { kind: 'remove' | 'ban'; report: Report }

const isRemoved = (r: Report) => r.image_key === null || r.image_key === 'removed'
const who = (r: Report) => r.sender_email ?? '탈퇴한 사용자'
const statusOf = (r: Report) => (isRemoved(r) ? '이미지 삭제됨' : r.resolved ? '처리됨' : '대기 중')

export default function Admin() {
  const [list, setList] = useState<Report[] | null>(null)
  const [err, setErr] = useState('')
  const [denied, setDenied] = useState(false)
  const [confirm, setConfirm] = useState<Confirm | null>(null)
  const [busy, setBusy] = useState(false)
  const busyRef = useRef(false)
  const [actionErr, setActionErr] = useState('')

  const load = useCallback(() => {
    setErr('')
    return adminListReports().then(setList, (e) => {
      if (e?.code === 'forbidden') setDenied(true)
      else setErr(messageFor(e?.code ?? ''))
    })
  }, [])
  useEffect(() => { void load() }, [load])

  async function run(action: () => Promise<void>) {
    if (busyRef.current) return
    busyRef.current = true; setBusy(true); setActionErr('')
    try {
      await action()
    } catch (e) {
      const code = (e as { code?: string })?.code ?? ''
      setActionErr(code === 'not_found' && confirm?.kind === 'ban' ? '이미 탈퇴한 사용자예요' : messageFor(code))
      busyRef.current = false; setBusy(false)
      return
    }
    setConfirm(null)
    await load() // its own failure shows the list error/retry, never "the action failed"
    busyRef.current = false; setBusy(false)
  }
  const restore = (r: Report) => run(() => adminRestore(r.decoration_id))
  const doConfirm = () => confirm && run(() => (confirm.kind === 'remove' ? adminRemove(confirm.report.decoration_id) : adminBan(confirm.report.sender_id!)))
  const ask = (c: Confirm) => { setActionErr(''); setConfirm(c) }

  if (denied) {
    return (
      <main className="admin admin--msg">
        <p className="auth__brand" translate="no">What's In My Tree</p>
        <h1 className="admin__title">접근할 수 없어요</h1>
        <Link to="/me" className="btn admin__home">내 트리로 가기</Link>
      </main>
    )
  }
  return (
    <main className="admin">
      <p className="auth__brand" translate="no">What's In My Tree</p>
      <h1 className="admin__title">신고 목록</h1>
      {actionErr && !confirm && <p className="msg" role="alert">{actionErr}</p>}
      {err ? <><p className="msg" role="alert">{err}</p><button className="btn" onClick={() => void load()}>다시 시도</button></>
        : !list ? <p className="msg" role="status">신고를 불러오고 있어요…</p>
        : !list.length ? <p>들어온 신고가 없어요.</p>
        : (
          <ul className="admin__list">
            {list.map((r) => (
              <li key={r.report_id} className="admin__row">
                <Ornament imageKey={r.image_key ?? 'removed'} />
                <div className="admin__meta">
                  <b className="admin__status">{statusOf(r)}</b>
                  <span className="admin__date">{fmtDate(r.reported_at)}</span>
                  <span className="admin__sender">{who(r)}</span>
                </div>
                <p className="admin__reason">{r.reason}</p>
                <div className="admin__actions">
                  {/* ponytail: admin_list_reports has no hidden flag, so 복구 is offered on every non-removed row (restore is idempotent). */}
                  {!isRemoved(r) && <button className="btn btn--ghost" aria-label={`복구: ${who(r)}`} disabled={busy} onClick={() => void restore(r)}>복구</button>}
                  <button className="btn btn--ghost" aria-label={`삭제: ${who(r)}`} disabled={busy || isRemoved(r)} onClick={() => ask({ kind: 'remove', report: r })}>삭제</button>
                  <button className="btn btn--ghost" aria-label={`보낸 사람 정지: ${who(r)}`} disabled={busy || !r.sender_id} onClick={() => ask({ kind: 'ban', report: r })}>보낸 사람 정지</button>
                </div>
              </li>
            ))}
          </ul>)}
      <Modal open={!!confirm} onClose={() => !busy && setConfirm(null)} title={confirm?.kind === 'ban' ? '보낸 사람을 정지할까요?' : '이 장식을 삭제할까요?'}>
        <p>{confirm?.kind === 'ban'
          ? `${who(confirm.report)}님은 더 이상 장식을 보낼 수 없어요.`
          : '이미지가 지워지고 되돌릴 수 없어요.'}</p>
        {actionErr && <p className="msg" role="alert">{actionErr}</p>}
        <button className="btn" disabled={busy} onClick={() => void doConfirm()}>{confirm?.kind === 'ban' ? '정지하기' : '삭제하기'}</button>
      </Modal>
    </main>
  )
}
