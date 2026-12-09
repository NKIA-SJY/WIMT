import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import LetterCard from '../components/LetterCard'
import Menu from '../components/Menu'
import Modal from '../components/Modal'
import StoryShare from '../components/StoryShare'
import TreeView from '../components/TreeView'
import { deleteAccount, getMyTree, type MyTree as MyTreeData } from '../lib/api'
import { messageFor } from '../lib/errors'
import { formatRemaining, remainingMs } from '../lib/countdown'
import { extractShareKey } from '../lib/keys'
import { leaving } from '../lib/redirect'
import { supabase } from '../lib/supabase'
import './pages.css'
import './mytree.css'

type Tree = NonNullable<MyTreeData>
type Notice = null | 'story' | 'delete'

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
  const [seen, setSeen] = useState<string[]>([]) // ornament ids already checked in the mailbox (per tree, this device)
  const [other, setOther] = useState('')
  const [otherErr, setOtherErr] = useState('')
  const [copied, setCopied] = useState('')
  const [typed, setTyped] = useState('')
  const [deleting, setDeleting] = useState(false)
  const deletingRef = useRef(false)
  const [deleteErr, setDeleteErr] = useState('')

  const load = useCallback(() => {
    setFailed(false)
    getMyTree().then((t) => {
      if (!t) return nav('/setup', { replace: true })
      setFetchedAt(Date.now()); setTree(t)
      try { setSeen(JSON.parse(localStorage.getItem(`wimt:seen:${t.share_key}`) ?? '[]')) } catch { setSeen([]) }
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

  const seenKey = `wimt:seen:${tree.share_key}`
  const unseen = tree.decorations.filter((d) => !seen.includes(d.id)).length
  const openMailbox = () => {
    const ids = tree.decorations.map((d) => d.id)
    setSeen(ids)
    try { localStorage.setItem(seenKey, JSON.stringify(ids)) } catch { /* storage disabled: badge returns on reload */ }
    setTarget('list')
  }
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
    leaving.on = true // deliberate sign-out: land on plain /
    await supabase.auth.signOut()
    nav('/', { replace: true })
  }
  async function removeAccount() {
    if (deletingRef.current) return
    deletingRef.current = true; setDeleting(true); setDeleteErr('')
    try {
      await deleteAccount()
    } catch (e) {
      setDeleteErr(messageFor((e as { code?: string })?.code ?? ''))
      deletingRef.current = false; setDeleting(false)
      return
    }
    // The user no longer exists, so signOut may fail; the local session is cleared either way.
    leaving.on = true // RequireAuth then sends us to plain / instead of /?next=/me
    try { await supabase.auth.signOut() } catch { /* ignore */ }
    try { sessionStorage.clear() } catch { /* storage disabled */ }
    nav('/', { replace: true })
  }
  const soon = (n: Notice) => { setMenu(false); setNotice(n); setTyped(''); setDeleteErr('') }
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
      <button className="mailbox" onClick={openMailbox}>
        <span className="mailbox__art">
          <img src="/mailbox.webp" alt="" width={64} height={64} draggable={false} />
          {unseen > 0 && <span className="mailbox__count" aria-hidden="true">{unseen}</span>}
        </span>
        <span className="mailbox__text">
          <b>받은 장식 {tree.count}개</b>
          <span>{isOpen ? '장식을 눌러 편지를 읽어요' : `12월 25일에 열려요 · ${formatRemaining(left)}`}</span>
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
        <button className="link menu__delete" onClick={() => soon('delete')}>회원 탈퇴</button>
      </Menu>

      <LetterCard isOpen={isOpen} remaining={formatRemaining(left)}
        senders={tree.decorations.map((d) => ({ id: d.id, name: d.sender_name }))} target={target} onTarget={setTarget} onRemoved={removed} />
      <StoryShare open={notice === 'story'} onClose={() => setNotice(null)} tree={tree} onCopy={linkCopied} />
      <Modal open={notice === 'delete'} onClose={() => !deleting && setNotice(null)} title="회원 탈퇴">
        <p>내 트리와 받은 편지가 모두 지워지고 되돌릴 수 없어요.</p>
        <p>내가 보낸 편지는 2027년 1월 31일까지 보관돼요.</p>
        <label className="field">계속하려면 “탈퇴”를 입력해 주세요
          <input value={typed} onChange={(e) => setTyped(e.target.value)} name="confirm-delete" autoComplete="off" spellCheck={false} />
        </label>
        {deleteErr && <p className="msg" role="alert">{deleteErr}</p>}
        <button className="btn" disabled={typed.trim() !== '탈퇴' || deleting} onClick={() => void removeAccount()}>회원 탈퇴하기</button>
      </Modal>
    </main>
  )
}
