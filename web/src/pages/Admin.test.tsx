// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import Admin from './Admin'

const adminListReports = vi.fn()
const adminRemove = vi.fn()
const adminRestore = vi.fn()
const adminBan = vi.fn()
vi.mock('../lib/api', () => ({
  adminListReports: () => adminListReports(), adminRemove: (id: string) => adminRemove(id),
  adminRestore: (id: string) => adminRestore(id), adminBan: (id: string) => adminBan(id),
}))
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const row = (o: object) => ({
  report_id: 'r1', decoration_id: 'd1', image_key: 'preset-01', reason: '<b>x</b>', reported_at: '2026-12-20T03:00:00Z',
  sender_id: 'u1', sender_email: 'a@example.com', resolved: false, ...o,
})
let root: Root, host: HTMLElement
const flush = () => act(async () => { await Promise.resolve() })
async function mount() {
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  act(() => root.render(<MemoryRouter><Admin /></MemoryRouter>))
  await flush(); await flush()
}
const click = (el: Element) => act(() => (el as HTMLElement).click())
const btns = (text: string) => [...host.querySelectorAll('button')].filter((b) => b.textContent === text)

beforeEach(() => {
  adminListReports.mockReset()
  adminRemove.mockReset().mockResolvedValue(undefined)
  adminRestore.mockReset().mockResolvedValue(undefined)
  adminBan.mockReset().mockResolvedValue(undefined)
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', '') }
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); this.dispatchEvent(new Event('close')) }
})
afterEach(() => { act(() => root.unmount()); host.remove() })

it('lists email and reason as text; deleted sender shows 탈퇴한 사용자', async () => {
  adminListReports.mockResolvedValue([row({}), row({ report_id: 'r2', sender_id: null, sender_email: null })])
  await mount()
  expect(host.textContent).toContain('a@example.com')
  expect(host.textContent).toContain('탈퇴한 사용자')
  const p = host.querySelector('.admin__reason')!
  expect(p.textContent).toBe('<b>x</b>')
  expect(p.querySelector('b')).toBeNull()
  expect(btns('보낸 사람 정지')[1].disabled).toBe(true)
})

it('forbidden shows the access screen', async () => {
  adminListReports.mockRejectedValue({ code: 'forbidden' })
  await mount()
  expect(host.querySelector('h1')!.textContent).toBe('접근할 수 없어요')
  expect(host.querySelector('a')!.getAttribute('href')).toBe('/me')
})

it('delete needs confirmation, runs once on double click, then refetches', async () => {
  adminListReports.mockResolvedValue([row({})])
  await mount()
  click(btns('삭제')[0])
  expect(adminRemove).not.toHaveBeenCalled()
  const ok = btns('삭제하기')[0]
  click(ok); click(ok)
  await flush(); await flush(); await flush()
  expect(adminRemove).toHaveBeenCalledTimes(1)
  expect(adminRemove).toHaveBeenCalledWith('d1')
  expect(adminListReports).toHaveBeenCalledTimes(2)
})

it('ban confirms then bans the sender', async () => {
  adminListReports.mockResolvedValue([row({})])
  await mount()
  click(btns('보낸 사람 정지')[0])
  click(btns('정지하기')[0])
  await flush(); await flush()
  expect(adminBan).toHaveBeenCalledWith('u1')
})

it('removed rows offer neither 복구 nor 삭제', async () => {
  adminListReports.mockResolvedValue([row({ image_key: 'removed', resolved: true })])
  await mount()
  expect(btns('복구')).toHaveLength(0)
  expect(btns('삭제')[0].disabled).toBe(true)
  expect(host.textContent).toContain('삭제됨')
})

it('복구 restores a hidden row and refetches', async () => {
  adminListReports.mockResolvedValue([row({})])
  await mount()
  click(btns('복구')[0])
  await flush(); await flush()
  expect(adminRestore).toHaveBeenCalledWith('d1')
  expect(adminListReports).toHaveBeenCalledTimes(2)
})

it('resolved preset row still offers 복구 and calls adminRestore', async () => {
  adminListReports.mockResolvedValue([row({ resolved: true })])
  await mount()
  expect(host.textContent).toContain('처리됨')
  click(btns('복구')[0])
  await flush(); await flush()
  expect(adminRestore).toHaveBeenCalledWith('d1')
})

it('ban text uses 탈퇴한 사용자 for a null email; not_found shows a clear message', async () => {
  adminListReports.mockResolvedValue([row({ sender_email: null })])
  adminBan.mockRejectedValue({ code: 'not_found' })
  await mount()
  click(btns('보낸 사람 정지')[0])
  const dlg = host.querySelector('dialog')!
  expect(dlg.textContent).toContain('탈퇴한 사용자님은')
  expect(dlg.textContent).not.toContain('null')
  click(btns('정지하기')[0])
  await flush(); await flush()
  expect(dlg.querySelector('[role="alert"]')!.textContent).toBe('이미 탈퇴한 사용자예요')
})

it('a failed refetch after a successful action shows the list error, not an action error', async () => {
  adminListReports.mockResolvedValueOnce([row({})]).mockRejectedValueOnce({ code: 'x' })
  await mount()
  click(btns('삭제')[0]); click(btns('삭제하기')[0])
  await flush(); await flush(); await flush()
  expect(adminRemove).toHaveBeenCalledTimes(1)
  expect(host.querySelector('[role="alert"]')!.textContent).toContain('잠시 후 다시 시도해 주세요')
  expect(btns('다시 시도')).toHaveLength(1)
})
