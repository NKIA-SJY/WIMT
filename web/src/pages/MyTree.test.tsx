// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import MyTree from './MyTree'
import { leaving } from '../lib/redirect'

const tree = {
  share_key: 'A'.repeat(22), shape: 'classic', color: 'red', owner_name: 'me', count: 1, shape_locked: true,
  letters_open_at: '2026-12-25T00:00:00+09:00', write_close_at: '2026-12-25T00:00:00+09:00',
  server_now: '2026-12-24T00:00:00Z', decorations: [{ id: 'd1', image_key: 'preset-01', x: 0.5, y: 0.5, kind: 'preset', sender_name: '민수' }],
}
const getMyTree = vi.fn()
const getMyLetters = vi.fn()
const deleteDecoration = vi.fn()
const reportDecoration = vi.fn()
const deleteAccount = vi.fn()
const signOut = vi.fn()
vi.mock('../lib/api', () => ({
  getMyTree: () => getMyTree(), getMyLetters: () => getMyLetters(),
  deleteDecoration: (id: string) => deleteDecoration(id), reportDecoration: (id: string, r: string) => reportDecoration(id, r), deleteAccount: () => deleteAccount(),
}))
vi.mock('../lib/share', () => ({ renderStory: vi.fn().mockResolvedValue(new Blob(['x'])), shareOrSave: vi.fn() }))
vi.mock('../lib/supabase', () => ({ supabase: { auth: { signOut: () => signOut() } } }))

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
        <Route path="/" element={<p>HOME PAGE</p>} />
      </Routes>
    </MemoryRouter>))
  await flush(); await flush()
}
const click = (el: Element) => act(() => (el as HTMLElement).click())
const btn = (text: string) => [...host.querySelectorAll('button')].find((b) => b.textContent === text)!

beforeEach(() => {
  getMyTree.mockReset().mockResolvedValue(tree)
  getMyLetters.mockReset().mockResolvedValue([{ decoration_id: 'd1', sender_display_name: '민수', body: '<b>굵게</b>\n둘째 줄', created_at: '2026-12-20T00:00:00Z' }])
  deleteDecoration.mockReset().mockResolvedValue(undefined)
  reportDecoration.mockReset().mockResolvedValue(undefined)
  deleteAccount.mockReset().mockResolvedValue(undefined)
  signOut.mockReset().mockResolvedValue({ error: { message: 'user gone' } })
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

const OPEN = { ...tree, server_now: '2026-12-26T00:00:00Z' }
const tapOrnament = async () => { click(host.querySelector('[data-id="d1"]')!); await flush(); await flush() }
const setText = (el: HTMLTextAreaElement, v: string) => act(() => {
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(el, v)
  el.dispatchEvent(new Event('input', { bubbles: true }))
})

it('after server open, fetches letters once across two taps and shows the letter as plain text', async () => {
  getMyTree.mockResolvedValue(OPEN)
  await mount()
  await tapOrnament()
  const card = host.querySelector('dialog[open]')!
  expect(card.querySelector('h2')!.textContent).toBe('민수님의 편지')
  const body = card.querySelector('.letter__body')!
  expect(body.textContent).toBe('<b>굵게</b>\n둘째 줄')
  expect(body.querySelector('b')).toBeNull()
  click(btn('닫기')); await tapOrnament()
  expect(getMyLetters).toHaveBeenCalledTimes(1)
})

it('letters fetch failure shows a Korean error and retries instead of caching', async () => {
  getMyTree.mockResolvedValue(OPEN)
  getMyLetters.mockRejectedValueOnce({ code: 'not_open' })
  await mount()
  await tapOrnament()
  expect(host.querySelector('dialog[open] [role="alert"]')!.textContent).toBe('아직 편지를 열 수 없어요')
  click(btn('다시 시도')); await flush(); await flush()
  expect(host.querySelector('dialog[open] h2')!.textContent).toBe('민수님의 편지')
})

it('before open: locked modal offers 지우기/신고 and never fetches letters', async () => {
  await mount()
  await tapOrnament()
  const d = host.querySelector('dialog[open]')!
  expect(d.querySelector('h2')!.textContent).toBe('12월 25일에 열려요')
  expect(btn('지우기')).toBeTruthy(); expect(btn('신고')).toBeTruthy()
  expect(d.querySelector('.letter__body')).toBeNull()
  expect(getMyLetters).not.toHaveBeenCalled()
})

it('delete: double click while in flight calls deleteDecoration once', async () => {
  await mount()
  await tapOrnament()
  click(btn('지우기'))
  const go = host.querySelector<HTMLButtonElement>('dialog[open] form button[type="submit"]')!
  deleteDecoration.mockReturnValue(new Promise(() => {}))
  click(go); click(go)
  expect(deleteDecoration).toHaveBeenCalledTimes(1)
  expect(deleteDecoration).toHaveBeenCalledWith('d1')
})

it('delete success removes the ornament and updates the count', async () => {
  await mount()
  await tapOrnament()
  click(btn('지우기'))
  await act(async () => { host.querySelector<HTMLFormElement>('dialog[open] form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })) })
  await flush()
  expect(host.querySelector('[data-id="d1"]')).toBeNull()
  expect(host.querySelector('.mailbox__count')).toBeNull()
  expect(host.querySelector('.mailbox')!.textContent).toContain('받은 장식 0개')
})

it('report: empty reason blocked, then reportDecoration(id, reason)', async () => {
  await mount()
  await tapOrnament()
  click(btn('신고'))
  const form = () => host.querySelector<HTMLFormElement>('dialog[open] form')!
  const submit = () => act(async () => { form().dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })) })
  await submit()
  expect(reportDecoration).not.toHaveBeenCalled()
  expect(form().querySelector('[role="alert"]')!.textContent).toContain('1~200자')
  setText(form().querySelector('textarea')!, '부적절해요')
  await submit(); await flush()
  expect(reportDecoration).toHaveBeenCalledWith('d1', '부적절해요')
  expect(host.querySelector('[data-id="d1"]')).toBeNull()
})

it('after delete a confirmation modal is shown', async () => {
  await mount()
  await tapOrnament()
  click(btn('지우기'))
  await act(async () => { host.querySelector<HTMLFormElement>('dialog[open] form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })) })
  await flush()
  expect(host.querySelector('dialog[open] h2')!.textContent).toBe('완료')
  expect(host.querySelector('dialog[open]')!.textContent).toContain('장식을 지웠어요')
})

const submitConfirm = async () => {
  await act(async () => { host.querySelector<HTMLFormElement>('dialog[open] form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })) })
  await flush()
}

it('delete failure: Korean error in the confirm modal, button enabled, ornament stays', async () => {
  deleteDecoration.mockRejectedValue({ code: 'forbidden' })
  await mount()
  await tapOrnament()
  click(btn('지우기'))
  await submitConfirm()
  const d = host.querySelector('dialog[open] form')!.closest('dialog')!
  expect(d.querySelector('[role="alert"]')!.textContent).toBe('권한이 없어요')
  expect(d.querySelector<HTMLButtonElement>('form button[type="submit"]')!.disabled).toBe(false)
  expect(host.querySelector('[data-id="d1"]')).not.toBeNull()
})

it('report failure: Korean error, button enabled, ornament stays', async () => {
  reportDecoration.mockRejectedValue({ code: 'rate_limited' })
  await mount()
  await tapOrnament()
  click(btn('신고'))
  setText(host.querySelector<HTMLTextAreaElement>('dialog[open] textarea')!, '사유')
  await submitConfirm()
  const d = host.querySelector('dialog[open] form')!.closest('dialog')!
  expect(d.querySelector('[role="alert"]')!.textContent).toContain('너무 많이')
  expect(d.querySelector<HTMLButtonElement>('form button[type="submit"]')!.disabled).toBe(false)
  expect(host.querySelector('[data-id="d1"]')).not.toBeNull()
})

it('mailbox badge counts unseen ornaments and clears once the mailbox is opened', async () => {
  localStorage.clear()
  await mount()
  expect(host.querySelector('.mailbox__count')!.textContent).toBe('1')
  click(host.querySelector('button.mailbox')!); await flush()
  expect(host.querySelector('.mailbox__count')).toBeNull()
  expect(JSON.parse(localStorage.getItem('wimt:seen:' + OPEN.share_key)!)).toEqual(['d1'])
  localStorage.clear()
})

it('before open, the mailbox lists who hung ornaments without fetching letters', async () => {
  await mount()
  click(host.querySelector('button.mailbox')!); await flush()
  const rows = [...host.querySelectorAll('dialog[open] .letter__row')]
  expect(rows.map((r) => r.textContent)).toEqual(['민수'])
  expect(host.querySelector('dialog[open] .letter__row button, dialog[open] button.letter__row')).toBeNull()
  expect(getMyLetters).not.toHaveBeenCalled()
  click(btn('닫기'))
  await tapOrnament()
  expect(host.querySelector('dialog[open]')!.textContent).toContain('민수님이 단 장식')
  expect(getMyLetters).not.toHaveBeenCalled()
})

it('after open, a deleted ornament leaves the mailbox list', async () => {
  getMyTree.mockResolvedValue({ ...OPEN, count: 2, decorations: [...OPEN.decorations, { id: 'd2', image_key: 'preset-01', x: 0.2, y: 0.2, kind: 'preset', sender_name: '영희' }] })
  getMyLetters.mockResolvedValue([
    { decoration_id: 'd1', sender_display_name: '민수', body: '첫째', created_at: '2026-12-20T00:00:00Z' },
    { decoration_id: 'd2', sender_display_name: '영희', body: '둘째', created_at: '2026-12-21T00:00:00Z' }])
  await mount()
  await tapOrnament()
  click(btn('지우기'))
  await submitConfirm()
  click(btn('닫기'))
  click(host.querySelector('button.mailbox')!); await flush()
  const rows = [...host.querySelectorAll('dialog[open] .letter__row')]
  expect(rows).toHaveLength(1)
  expect(rows[0].textContent).toContain('영희')
  expect(getMyLetters).toHaveBeenCalledTimes(1)
})

it('menu item "인스타 스토리" opens the story modal with the preview', async () => {
  URL.createObjectURL = vi.fn(() => 'blob:s'); URL.revokeObjectURL = vi.fn()
  await mount()
  click(host.querySelector('button[aria-label="메뉴"]')!)
  await act(async () => { btn('인스타 스토리').click() })
  await flush()
  const d = host.querySelector('dialog[open]')!
  expect(d.querySelector('h2')!.textContent).toBe('인스타 스토리')
  expect(d.querySelector('img.story__img')).not.toBeNull()
})

function typeDelete(v: string) {
  const input = host.querySelector<HTMLInputElement>('input[name="confirm-delete"]')!
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, v)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}
async function openDelete() {
  await mount()
  click(host.querySelector('button[aria-label="메뉴"]')!)
  click(btn('회원 탈퇴'))
}

it('delete: confirm stays disabled until "탈퇴" is typed', async () => {
  await openDelete()
  expect(host.textContent).toContain('내 트리와 받은 편지가 모두 지워지고 되돌릴 수 없어요')
  expect(host.textContent).toContain('2027년 1월 31일까지 보관돼요')
  expect(btn('회원 탈퇴하기').disabled).toBe(true)
  typeDelete('탈')
  expect(btn('회원 탈퇴하기').disabled).toBe(true)
  typeDelete('탈퇴')
  expect(btn('회원 탈퇴하기').disabled).toBe(false)
})

it('delete success: deleteAccount once, then signOut (error ignored), then /', async () => {
  await openDelete()
  typeDelete('탈퇴')
  click(btn('회원 탈퇴하기')); click(btn('회원 탈퇴하기'))
  await flush(); await flush(); await flush()
  expect(deleteAccount).toHaveBeenCalledTimes(1)
  expect(signOut).toHaveBeenCalledTimes(1)
  expect(host.textContent).toContain('HOME PAGE')
})

it('delete failure: shows the error, keeps the session', async () => {
  deleteAccount.mockRejectedValue({ code: 'rate_limited' })
  await openDelete()
  typeDelete('탈퇴')
  click(btn('회원 탈퇴하기'))
  await flush(); await flush()
  expect(host.querySelector('dialog [role="alert"]')!.textContent).toContain('너무 많이 시도했어요')
  expect(signOut).not.toHaveBeenCalled()
  expect(btn('회원 탈퇴하기').disabled).toBe(false)
})

it('logout marks a deliberate sign-out, signs out and lands on /', async () => {
  leaving.on = false
  await mount()
  click(host.querySelector('button[aria-label="메뉴"]')!)
  click(btn('로그아웃'))
  await flush(); await flush()
  expect(leaving.on).toBe(true)
  expect(signOut).toHaveBeenCalledTimes(1)
  expect(host.textContent).toContain('HOME PAGE')
})
