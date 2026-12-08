// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { RequireAuth } from './App'
import { leaving } from './lib/redirect'

let listener: (e: string, s: unknown) => void = () => {}
vi.mock('./lib/supabase', () => ({
  supabase: { auth: {
    getSession: () => Promise.resolve({ data: { session: { x: 1 } } }),
    onAuthStateChange: (cb: typeof listener) => { listener = cb; return { data: { subscription: { unsubscribe() {} } } } },
  } },
}))
// Components imported by App that need a canvas/DOM we do not have.
vi.mock('./components/Background', () => ({ default: () => null }))
vi.mock('./components/SnowCanvas', () => ({ default: () => null }))
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const Where = () => { const l = useLocation(); return <p id="where">{l.pathname + l.search}</p> }
let root: Root, host: HTMLElement
const flush = () => act(async () => { await Promise.resolve() })
async function mount() {
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
  act(() => root.render(
    <MemoryRouter initialEntries={['/me']}>
      <Routes>
        <Route path="/me" element={<RequireAuth><p>ME</p></RequireAuth>} />
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>))
  await flush(); await flush()
}
beforeEach(() => { leaving.on = true; sessionStorage.clear() }) // stale flag from an earlier deletion/logout
afterEach(() => { act(() => root.unmount()); host.remove() })

it('a new visit resets a stale leaving flag: sign-out keeps ?next=', async () => {
  await mount()
  expect(host.textContent).toContain('ME')
  expect(leaving.on).toBe(false)
  act(() => listener('SIGNED_OUT', null))
  await flush()
  expect(host.querySelector('#where')!.textContent).toBe('/?next=%2Fme')
  expect(sessionStorage.getItem('next')).toBe('/me')
})

it('a deliberate sign-out lands on plain / without remembering the page', async () => {
  await mount()
  leaving.on = true
  act(() => listener('SIGNED_OUT', null))
  await flush()
  expect(host.querySelector('#where')!.textContent).toBe('/')
  expect(sessionStorage.getItem('next')).toBeNull()
})
