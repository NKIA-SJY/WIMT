// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import MyTree from './MyTree'

const tree = {
  share_key: 'A'.repeat(22), shape: 'classic', color: 'red', owner_name: 'me', count: 1, shape_locked: true,
  letters_open_at: '2026-12-25T00:00:00+09:00', write_close_at: '2026-12-25T00:00:00+09:00',
  server_now: '2026-12-24T00:00:00Z', decorations: [{ id: 'd1', image_key: 'preset-01', x: 0.5, y: 0.5, kind: 'preset' }],
}
const getMyTree = vi.fn()
vi.mock('../lib/api', () => ({ getMyTree: () => getMyTree() }))
vi.mock('../lib/supabase', () => ({ supabase: { auth: { signOut: vi.fn() } } }))

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let root: Root, host: HTMLElement
const flush = () => act(async () => { await Promise.resolve() })
async function mount() {
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  act(() => root.render(
    <MemoryRouter initialEntries={['/me']}>
      <Routes>
        <Route path="/me" element={<MyTree />} />
        <Route path="/t/:key" element={<p>TREE PAGE</p>} />
      </Routes>
    </MemoryRouter>))
  await flush(); await flush()
}
const click = (el: Element) => act(() => (el as HTMLElement).click())
const btn = (text: string) => [...host.querySelectorAll('button')].find((b) => b.textContent === text)!

beforeEach(() => {
  getMyTree.mockReset().mockResolvedValue(tree)
  // jsdom has no <dialog> modal support.
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', '') }
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); this.dispatchEvent(new Event('close')) }
})
afterEach(() => { act(() => root.unmount()); host.remove(); vi.useRealTimers(); vi.restoreAllMocks() })

function typeLink(v: string) {
  const input = host.querySelector<HTMLInputElement>('input[name="tree-link"]')!
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, v)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
  act(() => { input.form!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })) })
}

it('invalid link: Korean message, no navigation, no extra RPC', async () => {
  await mount()
  click(host.querySelector('button[aria-label="메뉴"]')!)
  typeLink('hello')
  expect(host.querySelector('[role="alert"]')!.textContent).toContain('올바르지 않아요')
  expect(host.textContent).not.toContain('TREE PAGE')
  expect(getMyTree).toHaveBeenCalledTimes(1)
})

it('valid link navigates to /t/<key>', async () => {
  await mount()
  click(host.querySelector('button[aria-label="메뉴"]')!)
  typeLink(`https://x.example/t/${'B'.repeat(22)}`)
  expect(host.textContent).toContain('TREE PAGE')
})

it('copy without navigator.clipboard uses the textarea fallback inside the dialog', async () => {
  await mount()
  vi.stubGlobal('navigator', { ...navigator, clipboard: undefined })
  let parent: string | undefined
  document.execCommand = vi.fn(() => { parent = document.querySelector('textarea')?.parentElement?.tagName; return true })
  click(host.querySelector('button[aria-label="메뉴"]')!)
  await act(async () => { btn('내 트리 링크 복사').click() })
  expect(document.execCommand).toHaveBeenCalledWith('copy')
  expect(parent).toBe('DIALOG')
  expect(document.querySelector('textarea')).toBeNull()
  expect(host.querySelector('[role="status"]')!.textContent).toBe('복사했어요')
  vi.unstubAllGlobals()
})

it('ornament tap before server-side open shows the locked modal even if the device clock is past Dec 25', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2027-01-10T00:00:00Z'))
  await mount()
  click(host.querySelector('[data-id="d1"]')!)
  const open = host.querySelector('dialog[open]')!
  expect(open.querySelector('h2')!.textContent).toBe('12월 25일에 열려요')
})

it('after server open, tap shows the reading placeholder', async () => {
  getMyTree.mockResolvedValue({ ...tree, server_now: '2026-12-26T00:00:00Z' })
  await mount()
  click(host.querySelector('[data-id="d1"]')!)
  expect(host.querySelector('dialog[open] h2')!.textContent).toBe('편지 읽기는 곧 열려요')
})
