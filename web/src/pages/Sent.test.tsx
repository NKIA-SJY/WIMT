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
