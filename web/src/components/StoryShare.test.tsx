// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import StoryShare from './StoryShare'

const renderStory = vi.fn()
const shareOrSave = vi.fn()
vi.mock('../lib/share', () => ({ renderStory: (t: unknown) => renderStory(t), shareOrSave: (b: Blob) => shareOrSave(b) }))
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const tree = { share_key: 'k', shape: 'classic', color: 'red', owner_name: 'me', count: 0, decorations: [] } as never
let root: Root, host: HTMLElement
const flush = () => act(async () => { await Promise.resolve(); await Promise.resolve() })
const btn = (t: string) => [...host.querySelectorAll('button')].find((b) => b.textContent?.includes(t))!
const mount = async () => {
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
  act(() => root.render(<StoryShare open onClose={() => {}} tree={tree} onCopy={async () => '복사했어요'} />))
  await flush()
}

beforeEach(() => {
  renderStory.mockReset().mockResolvedValue(new Blob(['x']))
  shareOrSave.mockReset()
  URL.createObjectURL = vi.fn(() => 'blob:story'); URL.revokeObjectURL = vi.fn()
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', '') }
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open') }
})
afterEach(() => { act(() => root.unmount()); host.remove() })

it('renders a preview, then the tap calls shareOrSave and reports saving', async () => {
  shareOrSave.mockResolvedValue('downloaded')
  await mount()
  expect(host.querySelector('img.story__img')!.getAttribute('src')).toBe('blob:story')
  await act(async () => { btn('공유하기').click() })
  expect(shareOrSave).toHaveBeenCalledTimes(1)
  expect(host.querySelector('[role="status"]')!.textContent).toBe('저장했어요')
})

it('manual (in-app browser) shows the long-press sentence and a copy button', async () => {
  shareOrSave.mockResolvedValue('manual')
  await mount()
  await act(async () => { btn('공유하기').click() })
  expect(host.textContent).toContain('이미지를 길게 눌러 저장한 뒤 스토리에 올려 주세요')
  await act(async () => { btn('링크 복사').click() })
  expect(host.querySelector('[role="status"]')!.textContent).toBe('복사했어요')
})

it('render failure shows a Korean error and retries', async () => {
  renderStory.mockRejectedValueOnce(new Error('x'))
  await mount()
  expect(host.querySelector('[role="alert"]')!.textContent).toContain('잠시 후')
  await act(async () => { btn('다시 시도').click() })
  expect(host.querySelector('img.story__img')).not.toBeNull()
})
