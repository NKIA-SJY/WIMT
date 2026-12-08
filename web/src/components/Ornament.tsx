import { useState } from 'react'
import { imageUrl } from '../lib/images'

const FALLBACK = '/ornaments/preset-01.webp'

/** Plain <img>: 100 of these must stay cheap. Falls back to preset-01 if the Worker image fails (spec §9). */
export default function Ornament({ imageKey, ...rest }: { imageKey: string } & React.ImgHTMLAttributes<HTMLImageElement>) {
  const [failed, setFailed] = useState(false)
  return (
    <img {...rest} src={failed ? FALLBACK : imageUrl(imageKey)} alt="" width={48} height={48} draggable={false}
      loading="lazy" decoding="async" onError={() => setFailed(true)} />
  )
}
