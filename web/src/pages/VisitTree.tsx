import { useCallback, useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router'
import TreeView from '../components/TreeView'
import { ApiError, getTreeByKey, type TreeView as TreeData } from '../lib/api'
import { isValidShareKey } from '../lib/keys'
import { loginRedirect, rememberNext } from '../lib/redirect'
import { supabase } from '../lib/supabase'
import TreeError from './TreeError'
import './pages.css'
import './mytree.css'

const MAX_PER_TREE = 2

export default function VisitTree() {
  const nav = useNavigate()
  const { key = '' } = useParams()
  const valid = isValidShareKey(key)
  const [tree, setTree] = useState<TreeData | null>(null)
  const [code, setCode] = useState('')
  const [signedIn, setSignedIn] = useState<boolean | null>(null)

  const load = useCallback(() => {
    if (!valid) return
    setCode(''); setTree(null)
    getTreeByKey(key).then(setTree, (e) => setCode(e instanceof ApiError ? e.code : 'unknown'))
  }, [key, valid])
  useEffect(load, [load])
  useEffect(() => { supabase.auth.getSession().then(({ data }) => setSignedIn(!!data.session)) }, [])

  if (!valid) return <TreeError code="not_found" onRetry={load} />
  if (code) return <TreeError code={code} onRetry={load} />
  if (!tree) return <main className="mytree mytree--msg"><p className="msg" role="status">트리를 불러오고 있어요…</p></main>
  if (tree.is_mine) return <Navigate to="/me" replace />

  const full = tree.my_sent_count >= MAX_PER_TREE
  function decorate() {
    const path = `/t/${key}/decorate`
    if (signedIn) return nav(path)
    rememberNext(path)
    nav(loginRedirect(path))
  }

  return (
    <main className="mytree">
      <header className="mytree__top">
        <p className="auth__brand" translate="no">What's In My Tree</p>
        <Link className="link visit__home" to={signedIn ? '/me' : '/'}>내 트리 보러 가기</Link>
      </header>
      <h1 className="auth__title visit__title">{tree.owner_name}님의 트리</h1>
      <div className="mytree__tree">
        <TreeView shape={tree.shape} color={tree.color} decorations={tree.decorations} />
      </div>
      <p className="visit__count">받은 장식 {tree.count}개</p>
      {tree.closed
        ? <p className="msg visit__note" role="status">편지 접수가 끝났어요</p>
        : full
          ? <p className="msg visit__note" role="status">이 트리에는 {MAX_PER_TREE}개까지 달 수 있어요</p>
          : <button className="btn visit__cta" onClick={decorate} disabled={signedIn === null}>장식 달기</button>}
    </main>
  )
}
