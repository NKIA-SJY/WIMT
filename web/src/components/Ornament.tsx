import { useState } from 'react'
import { imageUrl } from '../lib/images'

const FALLBACK = '/ornaments/preset-01.webp'

/** Plain <img>: 100 of these must stay cheap. Falls back to preset-01 if the Worker image fails (spec §9). */
/** `src` overrides the key lookup: a local preview of an image that is not uploaded yet. */
export default function Ornament({ imageKey, src, ...rest }: { imageKey: string; src?: string } & React.ImgHTMLAttributes<HTMLImageElement>) {
  const [failed, setFailed] = useState(false)
  return (
    <img {...rest} src={failed ? FALLBACK : src ?? imageUrl(imageKey)} alt="" width={48} height={48} draggable={false}
      loading="lazy" decoding="async" onError={() => setFailed(true)} />
  )
}
