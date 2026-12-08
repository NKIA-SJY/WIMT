import { ApiError, type MyTree } from './api'
import { imageUrl } from './images'
import { ASPECT, COLORS, clamp } from './treeMath'

type Tree = NonNullable<MyTree>
export const W = 1080, H = 1920
const FALLBACK = '/ornaments/preset-01.webp'
const INK = '#1A1A1A', RED = '#E33529'
// Instagram story safe area: ~250px top and ~340px bottom (y > 1580) stay free of essential content.
const TOP = 250

/** Ornament edge as a share of tree width: big while the tree is sparse, 7% floor so 100 stay readable. */
export const ornamentSize = (treeW: number, count: number) => treeW * clamp(0.5 / Math.sqrt(Math.max(1, count)), 0.07, 0.16)

/** Largest font size <= max that fits `maxW`; below `min`, the name is ellipsized by code points (emoji-safe). */
export function fitName(name: string, suffix: string, maxW: number, measure: (size: number, t: string) => number, max: number, min: number) {
  const chars = [...name]
  for (let size = max; size >= min; size -= 2) if (measure(size, name + suffix) <= maxW) return { text: name + suffix, size }
  let n = chars.length
  while (n > 1 && measure(min, chars.slice(0, n).join('') + '…' + suffix) > maxW) n--
  return { text: chars.slice(0, n).join('') + '…' + suffix, size: min }
}

function withTimeout<T>(p: Promise<T>, ms: number, dflt: T): Promise<T> {
  let id = 0
  return Promise.race([p, new Promise<T>((r) => { id = window.setTimeout(() => r(dflt), ms) })]).finally(() => clearTimeout(id))
}

function loadImg(src: string, cross: boolean): Promise<HTMLImageElement | null> {
  return withTimeout(new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image()
    if (cross) img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  }), 8000, null)
}

/** 1080x1920 PNG of the whole tree. Never draws the share link or key. */
export async function renderStory(tree: Tree): Promise<Blob> {
  const name = tree.owner_name
  const suffix = `님의 트리 · 장식 ${tree.count}개`
  const sub = '12월 25일에 열려요'
  const fonts = ['72px "Black Han Sans"', '48px Pretendard', '90px Bayon']
  const texts = [name + suffix, sub, "What's In My Tree"]
  await withTimeout(Promise.all(fonts.map((f, i) => document.fonts.load(f, texts[i]))).catch(() => []), 3000, []) // a failed font degrades to the fallback face

  const [bg, mask, ink, orns] = await Promise.all([
    loadImg('/bg/bg-winter-mobile.webp', false),
    loadImg(`/trees/${tree.shape}-mask.webp`, false),
    loadImg(`/trees/${tree.shape}-ink.webp`, false),
    Promise.all(tree.decorations.map(async (d) => (await loadImg(imageUrl(d.image_key), true)) ?? (await loadImg(FALLBACK, true)))),
  ])

  if (!mask || !ink) throw new ApiError('unknown') // the tree itself is essential: let the UI offer a retry
  const c = Object.assign(document.createElement('canvas'), { width: W, height: H })
  const g = c.getContext('2d')!
  g.fillStyle = '#FDFAF5'; g.fillRect(0, 0, W, H)
  if (bg) { // cover, anchored to the bottom like the page background
    const s = Math.max(W / bg.width, H / bg.height)
    g.drawImage(bg, (W - bg.width * s) / 2, H - bg.height * s, bg.width * s, bg.height * s)
  }

  g.textAlign = 'center'; g.textBaseline = 'alphabetic'
  g.fillStyle = RED; g.font = '84px Bayon, "Black Han Sans", sans-serif'
  g.fillText("What's In My Tree", W / 2, TOP + 84)

  // The whole tree, fitted in the middle band regardless of growth stage.
  const bandTop = TOP + 140, bandH = 1130 - 140
  const ar = ASPECT[tree.shape]
  const th = Math.min(bandH, (W - 80) / ar), tw = th * ar
  const tx = (W - tw) / 2, ty = bandTop + (bandH - th) / 2
  {
    const o = Object.assign(document.createElement('canvas'), { width: Math.round(tw), height: Math.round(th) })
    const og = o.getContext('2d')!
    og.drawImage(mask, 0, 0, o.width, o.height)
    og.globalCompositeOperation = 'source-in'
    og.fillStyle = COLORS.find((x) => x.id === tree.color)!.hex
    og.fillRect(0, 0, o.width, o.height)
    g.drawImage(o, tx, ty)
    o.width = o.height = 0
  }
  g.drawImage(ink, tx, ty, tw, th)
  const s = ornamentSize(tw, tree.decorations.length)
  tree.decorations.forEach((d, i) => { const im = orns[i]; if (im) g.drawImage(im, tx + d.x * tw - s / 2, ty + d.y * th - s / 2, s, s) })

  // Paper wash so the text never sits on the mountain linework.
  const wash = g.createLinearGradient(0, 1370, 0, 1640)
  wash.addColorStop(0, 'rgb(253 250 245 / 0)'); wash.addColorStop(0.3, 'rgb(253 250 245 / .94)')
  wash.addColorStop(0.75, 'rgb(253 250 245 / .94)'); wash.addColorStop(1, 'rgb(253 250 245 / 0)')
  g.fillStyle = wash; g.fillRect(0, 1370, W, 270)

  const ko = 'Pretendard, "Black Han Sans", sans-serif'
  const line = fitName(name, suffix, W - 160, (size, t) => { g.font = `${size}px "Black Han Sans", ${ko}`; return g.measureText(t).width }, 64, 40)
  g.fillStyle = INK; g.font = `${line.size}px "Black Han Sans", ${ko}`
  g.fillText(line.text, W / 2, 1450)
  g.fillStyle = RED; g.font = `600 44px ${ko}`
  g.fillText(sub, W / 2, 1450 + 80)

  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/png'))
  c.width = c.height = 0 // iOS Safari caps canvas memory; the modal can reopen repeatedly
  if (!blob) throw new ApiError('unknown')
  return blob
}

export type ShareResult = 'shared' | 'cancelled' | 'downloaded' | 'manual'

/** Needs a fresh user gesture for navigator.share: call it from a tap, not after async rendering. */
export async function shareOrSave(blob: Blob): Promise<ShareResult> {
  if (/Instagram/i.test(navigator.userAgent)) return 'manual' // its webview reports odd share support
  const file = new File([blob], 'my-tree-story.png', { type: 'image/png' })
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return 'shared' } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return 'cancelled'
    }
  }
  const url = URL.createObjectURL(blob)
  const a = Object.assign(document.createElement('a'), { href: url, download: 'my-tree-story.png' })
  document.body.append(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return 'downloaded'
}
