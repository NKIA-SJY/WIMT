import { Link } from 'react-router'
import { messageFor } from '../lib/errors'
import './pages.css'
import './mytree.css'

/** Not-found / load-error screens shared by the visitor pages. `code` is a not-found code or an API error code. */
export default function TreeError({ code, onRetry }: { code: string; onRetry: () => void }) {
  if (code === 'not_found' || code === 'bad_input') {
    return (
      <main className="mytree mytree--msg">
        <p className="auth__brand" translate="no">What's In My Tree</p>
        <h1 className="auth__title visit__title">트리를 찾을 수 없어요</h1>
        <p className="msg">링크가 맞는지 확인해 주세요. 친구가 보낸 링크를 그대로 열어야 해요.</p>
        <Link className="btn visit__cta" to="/">처음으로 가기</Link>
      </main>
    )
  }
  return (
    <main className="mytree mytree--msg">
      <p className="auth__brand" translate="no">What's In My Tree</p>
      <h1 className="auth__title visit__title">트리를 불러오지 못했어요</h1>
      <p className="msg" role="alert">{messageFor(code)}</p>
      <button className="btn" onClick={onRetry}>다시 시도</button>
    </main>
  )
}
