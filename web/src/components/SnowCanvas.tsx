import { useEffect, useRef } from 'react'

type Flake = { x: number; y: number; r: number; v: number; ph: number }

export default function SnowCanvas() {
  const ref = useRef<HTMLCanvasElement>(null)
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')!
    const dpr = window.devicePixelRatio || 1
    let w = 0, h = 0, raf = 0
    const flakes: Flake[] = []
    const rand = (a: number, b: number) => a + Math.random() * (b - a)

    const resize = () => {
      w = innerWidth; h = innerHeight
      canvas.width = w * dpr; canvas.height = h * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const n = w <= 767 ? 60 : 120
      while (flakes.length < n) flakes.push({ x: rand(0, w), y: rand(0, h), r: rand(1, 3), v: rand(.4, 1.2), ph: rand(0, 6.28) })
      flakes.length = n
    }

    const frame = (t: number) => {
      ctx.clearRect(0, 0, w, h)
      ctx.fillStyle = '#fff'
      ctx.strokeStyle = 'rgba(26,26,26,.15)'
      for (const f of flakes) {
        f.y += f.v
        if (f.y > h + 4) { f.y = -4; f.x = rand(0, w) }
        ctx.beginPath()
        ctx.arc(f.x + Math.sin(t / 1500 + f.ph) * 12, f.y, f.r, 0, 6.283)
        ctx.fill(); ctx.stroke()
      }
      raf = requestAnimationFrame(frame)
    }
    const onVis = () => {
      cancelAnimationFrame(raf)
      if (!document.hidden) raf = requestAnimationFrame(frame)
    }

    resize(); onVis()
    addEventListener('resize', resize)
    document.addEventListener('visibilitychange', onVis)
    return () => {
      cancelAnimationFrame(raf)
      removeEventListener('resize', resize)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [])

  if (reduced) return null
  return <canvas ref={ref} aria-hidden="true" style={{ position: 'fixed', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 50 }} />
}
