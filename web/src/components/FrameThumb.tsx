import { useEffect, useRef } from 'react'
import { drawFrame } from '../lib/compose'
import type { FrameKey } from '../lib/frames'
import { START_FIT } from '../lib/photoFit'

/** Small empty outline of one frame shape, for the shape pickers. */
export default function FrameThumb({ k }: { k: FrameKey }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => { if (ref.current) drawFrame(ref.current, null, START_FIT, k) }, [k])
  return <canvas ref={ref} width={96} height={96} aria-hidden="true" />
}
