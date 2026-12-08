// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { ApiError } from '../lib/api'
import VisitTree from './VisitTree'

const KEY = 'K'.repeat(22)
const base = {
  shape: 'classic', color: 'red', owner_name: '<b>민지</b>', count: 3, is_mine: false, my_sent_count: 0,
  closed: false, server_now: '2026-12-10T00:00:00Z', decorations: [],
}
const getTreeByKey = vi.fn()
const getSession = vi.fn()
vi.mock('../lib/api', () => ({
  getTreeByKey: (k: string) => getTreeByKey(k),
  ApiError: class extends Error { code: string; constructor(c: string) { super(c); this.code = c } },
}))
vi.mock('../lib/supabase', () => ({ supabase: { auth: { getSession: () => getSession() } } }))
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let root: Root, host: HTMLElement
const Where = () => { const l = useLocation(); return <p id="where">{l.pathname}{l.search}</p> }
async function mount(key = KEY) {
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  act(() => root.render(
    <MemoryRouter initialEntries={[`/t/${key}`]}>
      <Routes>
        <Route path="/t/:key" element={<VisitTree />} />
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>))
  for (let i = 0; i < 4; i++) await act(async () => { await Promise.resolve() })
}
const where = () => host.querySelector('#where')?.textContent

beforeEach(() => {
  sessionStorage.clear()
  getTreeByKey.mockReset().mockResolvedValue(base)
  getSession.mockReset().mockResolvedValue({ data: { session: null } })
})
afterEach(() => { act(() => root.unmount()); host.remove(); vi.restoreAllMocks() })

it('invalid key: not-found screen, no server call', async () => {
  await mount('bogus')
  expect(host.textContent).toContain('트리를 찾을 수 없어요')
  expect(getTreeByKey).not.toHaveBeenCalled()
})

it('server not_found shows the same screen', async () => {
  getTreeByKey.mockRejectedValue(new ApiError('not_found'))
  await mount()
  expect(host.textContent).toContain('트리를 찾을 수 없어요')
})

it('rate_limited: message and retry', async () => {
  getTreeByKey.mockRejectedValueOnce(new ApiError('rate_limited'))
  await mount()
  expect(host.querySelector('[role="alert"]')!.textContent).toContain('너무 많이 시도했어요')
  await act(async () => { host.querySelector<HTMLButtonElement>('button')!.click() })
  expect(getTreeByKey).toHaveBeenCalledTimes(2)
})

it('shows the owner name as text, and the count', async () => {
  await mount()
  expect(host.querySelector('h1')!.textContent).toBe('<b>민지</b>님의 트리')
  expect(host.querySelector('h1 b')).toBeNull()
  expect(host.textContent).toContain('받은 장식 3개')
})

it('closed on the server: no decorate button', async () => {
  vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date('2020-01-01'))
  getTreeByKey.mockResolvedValue({ ...base, closed: true })
  await mount()
  vi.useRealTimers()
  expect(host.textContent).toContain('편지 접수가 끝났어요')
  expect([...host.querySelectorAll('button')].some((b) => b.textContent === '장식 달기')).toBe(false)
})

it('two already sent', async () => {
  getTreeByKey.mockResolvedValue({ ...base, my_sent_count: 2 })
  await mount()
  expect(host.textContent).toContain('이 트리에는 2개까지 달 수 있어요')
  expect([...host.querySelectorAll('button')].some((b) => b.textContent === '장식 달기')).toBe(false)
})

it('logged out: remembers the path and goes to login with next', async () => {
  await mount()
  await act(async () => { [...host.querySelectorAll('button')].find((b) => b.textContent === '장식 달기')!.click() })
  expect(where()).toBe(`/?next=${encodeURIComponent(`/t/${KEY}/decorate`)}`)
  expect(sessionStorage.getItem('next')).toBe(`/t/${KEY}/decorate`)
})

it('logged in: goes straight to decorate', async () => {
  getSession.mockResolvedValue({ data: { session: {} } })
  await mount()
  await act(async () => { [...host.querySelectorAll('button')].find((b) => b.textContent === '장식 달기')!.click() })
  expect(where()).toBe(`/t/${KEY}/decorate`)
})

it('is_mine redirects to /me', async () => {
  getTreeByKey.mockResolvedValue({ ...base, is_mine: true })
  await mount()
  expect(where()).toBe('/me')
})

it('decorate stays disabled until the session resolves', async () => {
  let resolve!: (v: unknown) => void
  getSession.mockReturnValue(new Promise((r) => { resolve = r }))
  await mount()
  const b = () => [...host.querySelectorAll('button')].find((x) => x.textContent === '장식 달기')!
  expect(b().disabled).toBe(true)
  await act(async () => { resolve({ data: { session: {} } }) })
  expect(b().disabled).toBe(false)
  await act(async () => { b().click() })
  expect(where()).toBe(`/t/${KEY}/decorate`)
})

it('error screen has a heading', async () => {
  getTreeByKey.mockRejectedValue(new ApiError('rate_limited'))
  await mount()
  expect(host.querySelector('h1')).not.toBeNull()
})

it.each(['가'.repeat(20), '🎄'.repeat(20)])('long or emoji name renders literally: %s', async (name) => {
  getTreeByKey.mockResolvedValue({ ...base, owner_name: name })
  await mount()
  expect(host.querySelector('h1')!.textContent).toBe(`${name}님의 트리`)
})
