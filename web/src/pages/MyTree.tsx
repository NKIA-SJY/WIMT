import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import LetterCard from '../components/LetterCard'
import Menu from '../components/Menu'
import Modal from '../components/Modal'
import StoryShare from '../components/StoryShare'
import TreeView from '../components/TreeView'
import { getMyTree, type MyTree as MyTreeData } from '../lib/api'
import { formatRemaining, remainingMs } from '../lib/countdown'
import { extractShareKey } from '../lib/keys'
import { supabase } from '../lib/supabase'
import './pages.css'
import './mytree.css'

type Tree = NonNullable<MyTreeData>
type Notice = null | 'story' | 'soon-delete'

/** Clipboard API can be missing in in-app browsers: fall back to a hidden textarea. */
async function copyText(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true } catch { /* fall through */ }
  const ta = document.createElement('textarea')
  ta.value = text
  ta.setAttribute('readonly', '')
  ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0'
  // Inside the open dialog: everything outside a showModal() dialog is inert and may refuse selection.
  ;(document.querySelector('dialog[open]') ?? document.body).append(ta)
  ta.select()
  try { return document.execCommand('copy') } catch { return false } finally { ta.remove() }
}

export default function MyTree() {
  const nav = useNavigate()
  const [tree, setTree] = useState<Tree | null>(null)
  const [fetchedAt, setFetchedAt] = useState(0)
  const [failed, setFailed] = useState(false)
  const [now, setNow] = useState(Date.now())
  const [menu, setMenu] = useState(false)
  const [notice, setNotice] = useState<Notice>(null)
  const [target, setTarget] = useState<string | null>(null)
  const [other, setOther] = useState('')
  const [otherErr, setOtherErr] = useState('')
  const [copied, setCopied] = useState('')

  const load = useCallback(() => {
    setFailed(false)
    getMyTree().then((t) => {
      if (!t) return nav('/setup', { replace: true })
      setFetchedAt(Date.now()); setTree(t)
    }, () => setFailed(true))
  }, [nav])
  useEffect(load, [load])

  // One tick per second, only while the tab is visible.
  useEffect(() => {
    let id = 0
    const stop = () => { clearInterval(id); id = 0 }
    const sync = () => {
      stop()
      if (document.hidden) return
      setNow(Date.now())
      id = window.setInterval(() => setNow(Date.now()), 1000)
    }
    sync()
    document.addEventListener('visibilitychange', sync)
    return () => { stop(); document.removeEventListener('visibilitychange', sync) }
  }, [])

  if (failed) {
    return (
      <main className="mytree mytree--msg">
        <p className="auth__brand">What's In My Tree</p>
        <p className="msg" role="alert">트리를 불러오지 못했어요. 연결을 확인하고 다시 시도해 주세요.</p>
        <button className="btn" onClick={load}>다시 시도</button>
      </main>
    )
  }
  if (!tree) return <main className="mytree mytree--msg"><p className="msg" role="status">트리를 불러오고 있어요…</p></main>

  const left = remainingMs(tree.server_now, fetchedAt, tree.letters_open_at, now)
  const isOpen = left === 0
  const removed = (id: string) => setTree((t) => t && { ...t, count: t.count - 1, decorations: t.decorations.filter((d) => d.id !== id) })

  function goOther(e: React.FormEvent) {
    e.preventDefault()
    const key = extractShareKey(other)
    if (!key) return setOtherErr('트리 링크가 올바르지 않아요. 친구가 보낸 링크를 그대로 붙여 넣어 주세요.')
    nav(`/t/${key}`)
  }
  async function linkCopied() {
    const ok = await copyText(`${location.origin}/t/${tree!.share_key}`)
    return ok ? '복사했어요' : '복사하지 못했어요. 주소창의 링크를 직접 복사해 주세요.'
  }
  async function copyLink() { setCopied(await linkCopied()) }
  async function logout() {
    await supabase.auth.signOut()
    nav('/', { replace: true })
  }
  const soon = (n: Notice) => { setMenu(false); setNotice(n) }
  const close = () => { setMenu(false); setOtherErr(''); setCopied('') }

  return (
    <main className="mytree">
      <header className="mytree__top">
        <p className="auth__brand" translate="no">What's In My Tree</p>
        <button className="mytree__menu" aria-label="메뉴" aria-haspopup="dialog" onClick={() => setMenu(true)}>
          <span aria-hidden="true">⋯</span>
        </button>
      </header>
      <div className="mytree__tree">
        <TreeView shape={tree.shape} color={tree.color} decorations={tree.decorations} onOrnamentTap={setTarget} />
      </div>
      <button className="mailbox" onClick={() => setTarget('list')}>
        <span className="mailbox__art">
          <img src="/mailbox.webp" alt="" width={64} height={64} draggable={false} />
          <span className="mailbox__count" aria-hidden="true">{tree.count}</span>
        </span>
        <span className="mailbox__text">
          <b>받은 장식 {tree.count}개</b>
          <span>{isOpen ? '편지를 읽을 수 있어요' : `12월 25일에 열려요 · ${formatRemaining(left)}`}</span>
        </span>
      </button>

      <Menu open={menu} onClose={close} title="메뉴">
        <form className="menu__other" onSubmit={goOther}>
          <label className="field">남의 트리로 가기
            <input value={other} onChange={(e) => { setOther(e.target.value); setOtherErr('') }}
              name="tree-link" placeholder="받은 트리 링크를 붙여 넣어요…" autoComplete="off" autoCapitalize="none" spellCheck={false} />
          </label>
          <button className="btn" type="submit">가기</button>
          {otherErr && <p className="msg" role="alert">{otherErr}</p>}
        </form>
        <ul className="menu__list">
          <li><Link to="/sent" className="menu__item">내가 보낸 편지</Link></li>
          <li><button className="menu__item" onClick={() => soon('story')}>인스타 스토리</button></li>
          <li><button className="menu__item" onClick={copyLink}>내 트리 링크 복사</button></li>
          <li><Link to="/setup" className="menu__item">트리 꾸미기 변경</Link></li>
          <li><button className="menu__item" onClick={logout}>로그아웃</button></li>
        </ul>
        {copied && <p className="msg" role="status">{copied}</p>}
        <button className="link menu__delete" onClick={() => soon('soon-delete')}>회원 탈퇴</button>
      </Menu>

      <LetterCard isOpen={isOpen} remaining={formatRemaining(left)} target={target} onTarget={setTarget} onRemoved={removed} />
      <StoryShare open={notice === 'story'} onClose={() => setNotice(null)} tree={tree} onCopy={linkCopied} />
      <Modal open={notice === 'soon-delete'} onClose={() => setNotice(null)} title="곧 열려요">
        <p>조금만 기다려 주세요.</p>
      </Modal>
    </main>
  )
}
