import { useEffect, useState } from 'react'
import { ApiError, type MyTree } from '../lib/api'
import { messageFor } from '../lib/errors'
import { renderStory, shareOrSave, type ShareResult } from '../lib/share'
import Modal from './Modal'
import './story.css'

type Tree = NonNullable<MyTree>
const DONE: Record<ShareResult, string> = { shared: '공유했어요', cancelled: '', downloaded: '저장했어요', manual: '' }

/** Two steps on purpose: render first, then share from a fresh tap (navigator.share needs a user gesture). */
function Body({ tree, onCopy }: { tree: Tree; onCopy: () => Promise<string> }) {
  const [blob, setBlob] = useState<Blob | null>(null)
  const [url, setUrl] = useState('')
  const [err, setErr] = useState('')
  const [status, setStatus] = useState('')
  const [manual, setManual] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let live = true, made = ''
    setBlob(null); setUrl(''); setErr(''); setManual(false)
    renderStory(tree).then((b) => {
      if (!live) return
      made = URL.createObjectURL(b); setBlob(b); setUrl(made)
    }, (e) => { if (live) setErr(messageFor(e instanceof ApiError ? e.code : 'unknown')) })
    return () => { live = false; if (made) URL.revokeObjectURL(made) }
  }, [tree, attempt])

  async function go() {
    if (!blob) return
    setStatus('')
    try {
      const r = await shareOrSave(blob)
      if (r === 'manual') setManual(true); else setStatus(DONE[r])
    } catch { setErr(messageFor('unknown')) }
  }

  return (
    <>
      {!err && (
        <div className="story__frame">
          {url ? <img className="story__img" src={url} alt="내 트리 스토리 이미지" width={1080} height={1920} />
            : <p className="msg" role="status">만드는 중…</p>}
        </div>
      )}
      {manual && <p className="msg story__hint">이미지를 길게 눌러 저장한 뒤 스토리에 올려 주세요</p>}
      {err && (
        <>
          <p className="msg" role="alert">{err}</p>
          <button type="button" className="btn" onClick={() => setAttempt((n) => n + 1)}>다시 시도</button>
        </>
      )}
      {url && !manual && <button type="button" className="btn" onClick={go}>공유하기 · 저장하기</button>}
      {manual && <button type="button" className="btn" onClick={async () => setStatus(await onCopy())}>링크 복사</button>}
      {status && <p className="msg" role="status">{status}</p>}
    </>
  )
}

export default function StoryShare({ open, onClose, tree, onCopy }: { open: boolean; onClose: () => void; tree: Tree; onCopy: () => Promise<string> }) {
  return <Modal open={open} onClose={onClose} title="인스타 스토리"><Body tree={tree} onCopy={onCopy} /></Modal>
}
