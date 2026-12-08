// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, it, vi } from 'vitest'
import Privacy from './Privacy'

vi.mock('../lib/config', () => ({ CONTACT_EMAIL: '' }))
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let root: Root, host: HTMLElement
afterEach(() => { act(() => root.unmount()); host.remove() })

it('states the policy items and the contact fallback', () => {
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  act(() => root.render(<MemoryRouter><Privacy /></MemoryRouter>))
  const t = host.textContent!
  expect(t).toContain("편지는 12월 25일부터 트리 주인만 볼 수 있으며, 운영자는 열람하지 않습니다. 보낸 편지는 '내가 보낸 편지'에서 본인도 볼 수 있습니다.")
  expect(t).toContain('2027년 1월 31일')
  expect(t).toContain('Supabase(일본 도쿄 서버) — 계정·데이터베이스')
  expect(t).toContain('만 14세 미만')
  expect(t).toContain('문의 이메일은 서비스 공개 시 이 자리에 표시됩니다')
  expect(host.querySelector('a[href^="mailto:"]')).toBeNull()
})
