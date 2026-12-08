export type FrameKey = 'circle' | 'star' | 'heart' | 'bell' | 'sock'
export const FRAME_KEYS: FrameKey[] = ['circle', 'star', 'heart', 'bell', 'sock']
export const FRAME_LABELS: Record<FrameKey, string> = { circle: '원', star: '별', heart: '하트', bell: '종', sock: '양말' }

// Shapes live in a 100x100 box with a 4px margin for the outline stroke. Absolute M/L/C/Z only, so scaling is just multiplying numbers.
const star = (() => {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = (Math.PI * i) / 5 - Math.PI / 2, r = i % 2 ? 21 : 47
    return `${(50 + r * Math.cos(a)).toFixed(2)} ${(54 + r * Math.sin(a)).toFixed(2)}`
  })
  return `M${pts.join(' L')} Z`
})()
const D: Record<FrameKey, string> = {
  circle: 'M50 4 C75.4 4 96 24.6 96 50 C96 75.4 75.4 96 50 96 C24.6 96 4 75.4 4 50 C4 24.6 24.6 4 50 4 Z',
  star,
  heart: 'M50 92 C50 92 6 62 6 34 C6 18 17 8 30 8 C40 8 47 14 50 22 C53 14 60 8 70 8 C83 8 94 18 94 34 C94 62 50 92 50 92 Z',
  bell: 'M50 6 C58 6 62 11 62 17 C80 22 84 40 84 58 L92 78 L92 88 L8 88 L8 78 L16 58 C16 40 20 22 38 17 C38 11 42 6 50 6 Z M38 90 C38 98 62 98 62 90 Z',
  sock: 'M30 6 L66 6 L66 52 C82 56 96 66 96 80 C96 92 86 94 76 94 L42 94 C32 94 30 86 30 78 Z',
}
const scaled = (d: string, size: number) => d.replace(/-?\d+(\.\d+)?/g, (n) => String(+((+n * size) / 100).toFixed(2)))

export const FRAMES: Record<FrameKey, (size: number) => Path2D> =
  Object.fromEntries(FRAME_KEYS.map((k) => [k, (size: number) => new Path2D(scaled(D[k], size))])) as Record<FrameKey, (size: number) => Path2D>
