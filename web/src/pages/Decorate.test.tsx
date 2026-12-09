// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { ApiError } from '../lib/api'
import Decorate from './Decorate'

const KEY = 'K'.repeat(22)
const base = {
  shape: 'classic', color: 'red', owner_name: '<b>민지</b>', count: 3, is_mine: false, my_sent_count: 0,
  closed: false, server_now: '2026-12-10T00:00:00Z', decorations: [],
}
const getTreeByKey = vi.fn()
const getMyTree = vi.fn()
const sendDecoration = vi.fn()
const uploadImage = vi.fn()
vi.mock('../lib/api', () => ({
  getTreeByKey: (k: string) => getTreeByKey(k),
  getMyTree: () => getMyTree(),
  sendDecoration: (a: unknown) => sendDecoration(a),
  uploadImage: (b: Blob) => uploadImage(b),
  ApiError: class extends Error { code: string; constructor(c: string) { super(c); this.code = c } },
}))
// The photo fitting needs canvas and createImageBitmap, which jsdom lacks: a stub hands over a finished Blob.
vi.mock('../components/DrawPad', () => ({
  default: (p: { onReady: (b: Blob) => void; onNext: () => void; onBack: () => void; onArt: (a: unknown) => void; art: unknown }) => (
    <div id="dp"><button id="dp-ready" onClick={() => { p.onReady(new Blob(['d'], { type: 'image/webp' })); p.onNext() }}>그림 완성</button>
      <button id="dp-art" onClick={() => p.onArt({ ...(p.art as object), bg: '#AFD8FB' })}>art</button>
      <button onClick={p.onBack}>이전</button></div>),
}))
vi.mock('../components/FramePhoto', () => ({
  default: (p: { onReady: (b: Blob) => void; onNext: () => void; onBack: () => void; onFit: (f: unknown) => void; onFrame: (k: string) => void }) => (
    <div id="fp"><button id="fp-ready" onClick={() => { p.onReady(new Blob(['x'], { type: 'image/webp' })); p.onNext() }}>사진 완성</button>
      <button id="fp-fit" onClick={() => p.onFit({ z: 1.5, ox: 0, oy: 0 })}>fit</button>
      <button id="fp-frame" onClick={() => p.onFrame('star')}>frame</button>
      <button onClick={p.onBack}>이전</button></div>),
}))
// The real TreeView needs a mask canvas; here a button stands in for a tap on the tree.
vi.mock('../components/TreeView', () => ({
  default: ({ placing }: { placing?: { onPlace: (x: number, y: number) => void } }) =>
    placing ? <button id="tap" onClick={() => placing.onPlace(0.4, 0.6)}>tap</button> : <div id="tree" />,
}))
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let root: Root, host: HTMLElement
const Where = () => { const l = useLocation(); return <p id="where">{l.pathname}</p> }
async function flush() { for (let i = 0; i < 4; i++) await act(async () => { await Promise.resolve() }) }
async function mount(state?: object) {
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  act(() => root.render(
    <MemoryRouter initialEntries={[{ pathname: `/t/${KEY}/decorate`, state }]}>
      <Routes>
        <Route path="/t/:key/decorate" element={<Decorate />} />
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>))
  await flush()
}
const btn = (t: string) => [...host.querySelectorAll('button')].find((b) => b.textContent === t) as HTMLButtonElement
const click = async (el: Element) => { await act(async () => { (el as HTMLElement).click() }); await flush() }
async function type(el: HTMLInputElement | HTMLTextAreaElement, v: string) {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
  await act(async () => {
    Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, v)
    el.dispatchEvent(new Event('input', { bubbles: true }))
  })
}
const ta = () => host.querySelector('textarea')!
const nameInput = () => host.querySelector('input:not([type=radio])') as HTMLInputElement
async function toLetter() {
  await click(host.querySelector('input[type=radio][value="preset-03"]')!)
  await click(btn('다음'))
}
async function toPlace(text = '안녕') {
  await toLetter()
  await type(nameInput(), '수진'); await type(ta(), text)
  await click(btn('다음'))
}

beforeEach(() => {
  sessionStorage.clear()
  getTreeByKey.mockReset().mockResolvedValue(base)
  getMyTree.mockReset().mockResolvedValue(null)
  sendDecoration.mockReset().mockResolvedValue('id')
  uploadImage.mockReset().mockResolvedValue("u_" + "a".repeat(22))
  URL.createObjectURL = vi.fn(() => "blob:preview"); URL.revokeObjectURL = vi.fn()
})
afterEach(() => { act(() => root.unmount()); host.remove() })

it('preset grid has named radios; 다음 needs a choice', async () => {
  await mount()
  expect(host.querySelectorAll('input[type=radio]').length).toBe(8)
  expect(host.textContent).toContain('지팡이 사탕')
  expect(host.textContent).toContain('직접 그리기')
  expect(host.textContent).toContain('사진 넣기')
  expect(host.textContent).toContain('완성 장식')
  expect(btn('다음').disabled).toBe(true)
})

it('1000 emoji pass, 1001 block; newline counts as 1', async () => {
  await mount(); await toLetter()
  await type(nameInput(), '수진')
  await type(ta(), '😀'.repeat(1000))
  expect(host.textContent).toContain('1000/1000자')
  expect(btn('다음').disabled).toBe(false)
  await type(ta(), '😀'.repeat(999) + '\n')
  expect(btn('다음').disabled).toBe(false)
  await type(ta(), '😀'.repeat(1001))
  expect(btn('다음').disabled).toBe(true)
  expect(host.textContent).toContain('1자 넘었어요')
  expect(ta().value.length).toBe(2002) // never truncated
})

it('whitespace-only body and empty name block 다음', async () => {
  await mount(); await toLetter()
  await type(nameInput(), '수진'); await type(ta(), ' \n\t ')
  expect(btn('다음').disabled).toBe(true)
  await type(ta(), '안녕'); await type(nameInput(), '  ')
  expect(btn('다음').disabled).toBe(true)
})

it('shows the mandatory notice', async () => {
  await mount(); await toLetter()
  expect(host.textContent).toContain("편지는 12월 25일부터 트리 주인만 볼 수 있으며, 운영자는 열람하지 않습니다. 보낸 편지는 '내가 보낸 편지'에서 본인도 볼 수 있습니다.")
})

it('prefills the name from get_my_tree', async () => {
  getMyTree.mockResolvedValue({ owner_name: '하늘' })
  await mount(); await toLetter()
  expect(nameInput().value).toBe('하늘')
})

it('place: 여기에 달기 disabled until placed; double click sends once with the last position', async () => {
  let done!: () => void
  sendDecoration.mockReturnValue(new Promise<string>((r) => { done = () => r('id') }))
  await mount(); await toPlace('안녕\n😀')
  expect(btn('여기에 달기').disabled).toBe(true)
  await click(host.querySelector('#tap')!)
  const go = btn('여기에 달기')
  expect(go.disabled).toBe(false)
  await act(async () => { go.click(); go.click() })
  expect(sendDecoration).toHaveBeenCalledTimes(1)
  expect(sendDecoration).toHaveBeenCalledWith({ key: KEY, kind: 'preset', imageKey: 'preset-03', x: 0.4, y: 0.6, displayName: '수진', body: '안녕\n😀' })
  await act(async () => { done() }); await flush()
  expect(host.textContent).toContain('장식을 달았어요!')
  expect(host.textContent).toContain('12월 25일에 <b>민지</b>님이 읽을 수 있어요')
  expect(host.textContent).toContain('내 트리 만들기/보기')
  expect(host.textContent).toContain('트리로 돌아가기')
  expect(sessionStorage.getItem(`decorate-draft:${KEY}`)).toBeNull()
})

it('server error stays on placement with the message, then can retry', async () => {
  sendDecoration.mockRejectedValueOnce(new ApiError('daily_limit'))
  await mount(); await toPlace()
  await click(host.querySelector('#tap')!)
  await click(btn('여기에 달기'))
  expect(host.querySelector('[role="alert"]')!.textContent).toContain('오늘 보낼 수 있는 장식을 모두 사용했어요')
  expect(btn('여기에 달기').disabled).toBe(false)
  await click(btn('여기에 달기'))
  expect(host.textContent).toContain('장식을 달았어요!')
})

it('draft is restored from sessionStorage after a remount', async () => {
  await mount(); await toLetter()
  await type(nameInput(), '수진'); await type(ta(), '긴 편지')
  act(() => root.unmount()); host.remove()
  await mount()
  expect((host.querySelector('input[value="preset-03"]') as HTMLInputElement).checked).toBe(true)
  await click(btn('다음'))
  expect(ta().value).toBe('긴 편지'); expect(nameInput().value).toBe('수진')
})

it('own tree goes to /me; closed or 2 sent goes back to the tree', async () => {
  getTreeByKey.mockResolvedValue({ ...base, is_mine: true })
  await mount()
  expect(host.querySelector('#where')!.textContent).toBe('/me')
  act(() => root.unmount()); host.remove()
  getTreeByKey.mockResolvedValue({ ...base, my_sent_count: 2 })
  await mount()
  expect(host.querySelector('#where')!.textContent).toBe(`/t/${KEY}`)
})

it('stale history step after a reload does not skip steps', async () => {
  await mount({ step: 'place' })
  expect(host.querySelector('h1')!.textContent).toBe('어떤 장식을 달까요?')
  await click(host.querySelector('input[type=radio][value="preset-01"]')!)
  expect(host.querySelector('h1')!.textContent).toBe('어떤 장식을 달까요?')
})

it('storage that throws never breaks the page or turns a sent decoration into an error', async () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('quota') })
  vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => { throw new Error('denied') })
  await mount(); await toPlace()
  await click(host.querySelector('#tap')!)
  await click(btn('여기에 달기'))
  expect(sendDecoration).toHaveBeenCalledTimes(1)
  expect(host.textContent).toContain('장식을 달았어요!')
  expect(host.querySelector('[role="alert"]')).toBeNull()
  vi.restoreAllMocks()
})

it('over-limit announces a status message; under the limit it is empty', async () => {
  await mount(); await toLetter()
  await type(ta(), 'a'.repeat(1001))
  expect(host.querySelector('p[role="status"]')!.textContent).toBe('1000자를 넘었어요')
  await type(ta(), 'a')
  expect(host.querySelector('p[role="status"]')!.textContent).toBe('')
})

const UKEY = 'u_' + 'a'.repeat(22)
async function toFramePlace() {
  await mount()
  await click(host.querySelector('#kind-frame')!)
  await click(host.querySelector('#fp-ready')!)
  await type(nameInput(), '수진'); await type(ta(), '안녕')
  await click(btn('다음'))
  await click(host.querySelector('#tap')!)
}

it('frame: uploads once at send time; a failed send retries with the same key, no second upload', async () => {
  sendDecoration.mockRejectedValueOnce(new ApiError('daily_limit'))
  await toFramePlace()
  expect(uploadImage).not.toHaveBeenCalled()
  await click(btn('여기에 달기'))
  expect(host.querySelector('[role="alert"]')!.textContent).toContain('오늘 보낼 수 있는 장식을 모두 사용했어요')
  expect(JSON.parse(sessionStorage.getItem(`decorate-draft:${KEY}`)!).uploadKey).toBe(UKEY)
  await click(btn('여기에 달기'))
  expect(uploadImage).toHaveBeenCalledTimes(1)
  expect(sendDecoration).toHaveBeenCalledTimes(2)
  expect(sendDecoration.mock.calls.map((c) => [c[0].kind, c[0].imageKey])).toEqual([['frame', UKEY], ['frame', UKEY]])
  expect(host.textContent).toContain('장식을 달았어요!')
})

it('frame: double tap during the upload starts one upload', async () => {
  let done!: (k: string) => void
  uploadImage.mockReturnValue(new Promise<string>((r) => { done = r }))
  await toFramePlace()
  const go = btn('여기에 달기')
  await act(async () => { go.click(); go.click() })
  expect(uploadImage).toHaveBeenCalledTimes(1)
  expect(btn('다는 중…').disabled).toBe(true)
  await act(async () => { done(UKEY) }); await flush()
  expect(sendDecoration).toHaveBeenCalledTimes(1)
})

it('frame: a failed upload shows its message and retries the upload', async () => {
  uploadImage.mockRejectedValueOnce(new ApiError('upload_limit'))
  await toFramePlace()
  await click(btn('여기에 달기'))
  expect(host.querySelector('[role="alert"]')!.textContent).toContain('오늘 올릴 수 있는 이미지 수를 넘었어요')
  expect(sendDecoration).not.toHaveBeenCalled()
  await click(btn('여기에 달기'))
  expect(uploadImage).toHaveBeenCalledTimes(2)
  expect(sendDecoration).toHaveBeenCalledTimes(1)
})

it('reload on a frame draft (photo gone): back to the photo step, letter text kept, no skipping ahead', async () => {
  sessionStorage.setItem(`decorate-draft:${KEY}`, JSON.stringify({ kind: 'frame', frame: 'heart', uploadKey: '', name: '수진', body: '긴 편지' }))
  await mount({ step: 'letter' })
  expect(host.querySelector('h1')!.textContent).toBe('틀에 사진을 넣어요')
  expect(host.querySelector('textarea')).toBeNull()
  await click(host.querySelector('#fp-ready')!)
  expect(ta().value).toBe('긴 편지'); expect(nameInput().value).toBe('수진')
})

it('changing the fit or frame after a failed send drops the stored key; the next send uploads again', async () => {
  sendDecoration.mockRejectedValueOnce(new ApiError('daily_limit'))
  await toFramePlace()
  await click(btn('여기에 달기'))
  const stored = () => JSON.parse(sessionStorage.getItem(`decorate-draft:${KEY}`)!).uploadKey
  expect(stored()).toBe(UKEY)
  await click(btn('이전')); await click(btn('이전')) // place -> letter -> frame
  expect(host.querySelector('#fp')).not.toBeNull()
  await click(host.querySelector('#fp-fit')!)
  expect(stored()).toBe('')
  await click(host.querySelector('#fp-ready')!)
  await click(btn('다음')); await click(host.querySelector('#tap')!)
  await click(btn('여기에 달기'))
  expect(uploadImage).toHaveBeenCalledTimes(2)
  expect(host.textContent).toContain('장식을 달았어요!')
})

it('lost response: retry with the used key gets bad_input, my_sent_count rose -> success, one upload', async () => {
  sendDecoration.mockRejectedValueOnce(new ApiError('unknown')).mockRejectedValueOnce(new ApiError('bad_input'))
  await toFramePlace()
  await click(btn('여기에 달기'))
  expect(host.querySelector('[role="alert"]')).not.toBeNull()
  getTreeByKey.mockResolvedValue({ ...base, my_sent_count: 1 })
  await click(btn('여기에 달기'))
  expect(host.textContent).toContain('장식을 달았어요!')
  expect(uploadImage).toHaveBeenCalledTimes(1)
  expect(sessionStorage.getItem(`decorate-draft:${KEY}`)).toBeNull()
})

it('bad_input on the reused key with an unchanged count: error shown, key dropped, next retry uploads again', async () => {
  sendDecoration.mockRejectedValueOnce(new ApiError('unknown')).mockRejectedValueOnce(new ApiError('bad_input'))
  await toFramePlace()
  await click(btn('여기에 달기'))
  await click(btn('여기에 달기'))
  expect(host.querySelector('[role="alert"]')!.textContent).toContain('입력 내용을 다시 확인해 주세요')
  expect(JSON.parse(sessionStorage.getItem(`decorate-draft:${KEY}`)!).uploadKey).toBe('')
  await click(btn('여기에 달기'))
  expect(uploadImage).toHaveBeenCalledTimes(2)
  expect(host.textContent).toContain('장식을 달았어요!')
})

async function toDrawnPlace() {
  await mount()
  await click(host.querySelector('#kind-draw')!)
  await click(host.querySelector('#dp-ready')!)
  await type(nameInput(), '수진'); await type(ta(), '안녕')
  await click(btn('다음'))
  await click(host.querySelector('#tap')!)
}

it('drawn: 직접 그리기 uploads once at send time, then sends kind drawn with the upload key', async () => {
  await toDrawnPlace()
  expect(host.querySelector('h1')!.textContent).toBe('어디에 달까요?')
  expect(uploadImage).not.toHaveBeenCalled()
  await click(btn('여기에 달기'))
  expect(uploadImage).toHaveBeenCalledTimes(1)
  expect(sendDecoration).toHaveBeenCalledWith({ key: KEY, kind: 'drawn', imageKey: UKEY, x: 0.4, y: 0.6, displayName: '수진', body: '안녕' })
  expect(host.textContent).toContain('장식을 달았어요!')
})

it('drawn: a failed send retries with the same key; a lost response is recognised; a changed drawing drops the key', async () => {
  sendDecoration.mockRejectedValueOnce(new ApiError('unknown')).mockRejectedValueOnce(new ApiError('bad_input'))
  await toDrawnPlace()
  await click(btn('여기에 달기'))
  getTreeByKey.mockResolvedValue({ ...base, my_sent_count: 1 })
  await click(btn('여기에 달기'))
  expect(uploadImage).toHaveBeenCalledTimes(1)
  expect(host.textContent).toContain('장식을 달았어요!')
  act(() => root.unmount()); host.remove()

  getTreeByKey.mockResolvedValue(base); uploadImage.mockClear(); sendDecoration.mockReset().mockRejectedValueOnce(new ApiError('daily_limit')).mockResolvedValue('id')
  await toDrawnPlace()
  await click(btn('여기에 달기'))
  const stored = () => JSON.parse(sessionStorage.getItem(`decorate-draft:${KEY}`)!).uploadKey
  expect(stored()).toBe(UKEY)
  await click(btn('이전')); await click(btn('이전'))
  await click(host.querySelector('#dp-art')!)
  expect(stored()).toBe('')
  await click(host.querySelector('#dp-ready')!)
  await click(btn('다음')); await click(host.querySelector('#tap')!)
  await click(btn('여기에 달기'))
  expect(uploadImage).toHaveBeenCalledTimes(2)
})

it('drawn: after a reload the drawing is gone; back on the drawing step, letter kept, and a stale stored key is never sent', async () => {
  const OLD = 'u_' + 'z'.repeat(22)
  sessionStorage.setItem(`decorate-draft:${KEY}`, JSON.stringify({ kind: 'drawn', uploadKey: OLD, name: '수진', body: '긴 편지' }))
  await mount({ step: 'letter' })
  expect(host.querySelector('h1')!.textContent).toBe('직접 그려요')
  expect(host.querySelector('textarea')).toBeNull()
  await click(host.querySelector('#dp-ready')!)
  expect(ta().value).toBe('긴 편지')
  await click(btn('다음')); await click(host.querySelector('#tap')!)
  await click(btn('여기에 달기'))
  expect(uploadImage).toHaveBeenCalledTimes(1)
  expect(sendDecoration.mock.calls[0][0]).toMatchObject({ kind: 'drawn', imageKey: UKEY })
})

it('switching between photo and drawing never reuses the other one\'s image', async () => {
  await mount()
  await click(host.querySelector('#kind-frame')!)
  await click(host.querySelector('#fp-ready')!) // a photo blob exists now
  await click(btn('이전')); await click(btn('이전'))
  await click(host.querySelector('#kind-draw')!)
  expect(host.querySelector('#dp')).not.toBeNull()
  await click(btn('이전')) // back to pick
  expect(host.querySelector('h1')!.textContent).toBe('어떤 장식을 달까요?')
  await click(host.querySelector('#kind-draw')!)
  await click(host.querySelector('#dp-ready')!)
  expect(host.querySelector('textarea')).not.toBeNull()
})
