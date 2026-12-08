export type ImageInfo = { type: 'webp' | 'png'; width: number; height: number }

const tag = (b: Uint8Array, o: number) => String.fromCharCode(b[o], b[o + 1], b[o + 2], b[o + 3])

export function imageInfo(b: Uint8Array): ImageInfo | null {
  if (b.length < 24) return null
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength)
  if (v.getUint32(0) === 0x89504e47 && v.getUint32(4) === 0x0d0a1a0a && tag(b, 12) === 'IHDR') {
    return { type: 'png', width: v.getUint32(16), height: v.getUint32(20) }
  }
  if (tag(b, 0) !== 'RIFF' || tag(b, 8) !== 'WEBP') return null
  const c = tag(b, 12)
  if (c === 'VP8 ' && b.length >= 30 && b[23] === 0x9d && b[24] === 0x01 && b[25] === 0x2a) {
    return { type: 'webp', width: v.getUint16(26, true) & 0x3fff, height: v.getUint16(28, true) & 0x3fff }
  }
  if (c === 'VP8L' && b.length >= 25 && b[20] === 0x2f) {
    const bits = v.getUint32(21, true)
    return { type: 'webp', width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 }
  }
  if (c === 'VP8X' && b.length >= 30) {
    const w = b[24] | (b[25] << 8) | (b[26] << 16)
    const h = b[27] | (b[28] << 8) | (b[29] << 16)
    return { type: 'webp', width: w + 1, height: h + 1 }
  }
  return null
}
