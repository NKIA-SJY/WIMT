// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'
import TreeView from './TreeView'
import { clamp, clampPan, pinchZoom, toTreeCoords } from '../lib/treeMath'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let root: Root | undefined
let host: HTMLElement
function mount(ui: React.ReactElement) {
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  act(() => root!.render(ui))
}
afterEach(() => { act(() => root?.unmount()); host?.remove() })

const deco = (id: string, x = 0.5, y = 0.5) => ({ id, image_key: 'u_' + id, x, y })

it('positions ornaments in percent of the tree box', () => {
  mount(<TreeView shape="classic" color="red" decorations={[deco('a')]} />)
  const o = host.querySelector<HTMLElement>('[data-id="a"]')!
  expect(o.style.left).toBe('50%')
  expect(o.style.top).toBe('50%')
})

it('exposes the stage from the decoration count', () => {
  mount(<TreeView shape="round" color="gold" decorations={Array.from({ length: 61 }, (_, i) => deco('d' + i))} />)
  expect(host.querySelector('[data-stage]')!.getAttribute('data-stage')).toBe('4')
})

it('calls onOrnamentTap with the id', () => {
  const tap = vi.fn()
  mount(<TreeView shape="slim" color="ice" decorations={[deco('a'), deco('b', 0.2, 0.3)]} onOrnamentTap={tap} />)
  act(() => host.querySelector<HTMLElement>('[data-id="b"]')!.click())
  expect(tap).toHaveBeenCalledWith('b')
})

it('falls back to preset-01 when an image fails to load', () => {
  mount(<TreeView shape="classic" color="red" decorations={[deco('a')]} />)
  const img = host.querySelector<HTMLImageElement>('[data-id="a"] img')!
  act(() => { img.dispatchEvent(new Event('error')) })
  expect(img.getAttribute('src')).toBe('/ornaments/preset-01.webp')
})

it('math helpers', () => {
  expect(clamp(5, 1, 3)).toBe(3)
  expect(pinchZoom(1, 100, 250)).toBe(2.5)
  expect(pinchZoom(2, 100, 400)).toBe(3)
  expect(pinchZoom(1, 100, 10)).toBe(1)
  expect(toTreeCoords(150, 250, { left: 100, top: 200, width: 100, height: 100 })).toEqual({ x: 0.5, y: 0.5 })
  expect(toTreeCoords(0, 999, { left: 100, top: 200, width: 100, height: 100 })).toEqual({ x: 0, y: 1 })
  expect(clampPan(500, 300, 100)).toBe(100)
  expect(clampPan(-500, 300, 100)).toBe(-100)
  expect(clampPan(40, 80, 100)).toBe(0)
})
