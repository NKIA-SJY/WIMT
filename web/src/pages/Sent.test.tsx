// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import Sent from './Sent'

const getSentLetters = vi.fn()
vi.mock('../lib/api', () => ({ getSentLetters: () => getSentLetters() }))
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let root: Root, host: HTMLElement
const flush = () => act(async () => { await Promise.resolve() })
async function mount() {
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  act(() => root.render(<MemoryRouter><Sent /></MemoryRouter>))
  await flush(); await flush()
}
beforeEach(() => getSentLetters.mockReset())
afterEach(() => { act(() => root.unmount()); host.remove() })

it('lists recipient and body as text', async () => {
  getSentLetters.mockResolvedValue([{ decoration_id: 'a', image_key: 'preset-01', recipient_name: '지수', body: '<i>안녕</i>\n메리', created_at: '2026-12-20T03:00:00Z' }])
  await mount()
  expect(host.textContent).toContain('지수님의 트리')
  const p = host.querySelector('.sent__text')!
  expect(p.textContent).toBe('<i>안녕</i>\n메리')
  expect(p.querySelector('i')).toBeNull()
})

it('empty state in Korean', async () => {
  getSentLetters.mockResolvedValue([])
  await mount()
  expect(host.textContent).toContain('아직 보낸 편지가 없어요')
})

it('error shows message and retry', async () => {
  getSentLetters.mockRejectedValueOnce({ code: 'x' }).mockResolvedValue([])
  await mount()
  expect(host.querySelector('[role="alert"]')).toBeTruthy()
  await act(async () => { host.querySelector<HTMLButtonElement>('button.btn')!.click() })
  await flush()
  expect(host.textContent).toContain('아직 보낸 편지가 없어요')
})

it('long body is clamped with a toggle; short body has none', async () => {
  getSentLetters.mockResolvedValue([
    { decoration_id: 'a', image_key: 'preset-01', recipient_name: '가', body: '한 줄', created_at: '2026-12-20T03:00:00Z' },
    { decoration_id: 'b', image_key: 'preset-01', recipient_name: '나', body: '가'.repeat(80), created_at: '2026-12-20T03:00:00Z' }])
  await mount()
  const toggles = host.querySelectorAll<HTMLButtonElement>('.sent__more')
  expect(toggles).toHaveLength(1)
  const p = host.querySelectorAll('.sent__text')
  expect(p[0].classList.contains('sent__text--clamp')).toBe(false)
  expect(p[1].classList.contains('sent__text--clamp')).toBe(true)
  await act(async () => { toggles[0].click() })
  expect(toggles[0].textContent).toBe('접기')
  expect(toggles[0].getAttribute('aria-expanded')).toBe('true')
  expect(p[1].classList.contains('sent__text--clamp')).toBe(false)
})
