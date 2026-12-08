const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0))
const be32 = (n: number) => [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]
const le24 = (n: number) => [n & 255, (n >> 8) & 255, (n >> 16) & 255]

export const png = (w: number, h: number) =>
  new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, ...be32(13), ...ascii('IHDR'), ...be32(w), ...be32(h), 8, 6, 0, 0, 0])
const riff = (chunk: number[]) =>
  new Uint8Array([...ascii('RIFF'), ...be32(0).reverse(), ...ascii('WEBP'), ...chunk])
export const vp8l = (w: number, h: number) => {
  const bits = (w - 1) | ((h - 1) << 14)
  return riff([...ascii('VP8L'), 5, 0, 0, 0, 0x2f, bits & 255, (bits >> 8) & 255, (bits >> 16) & 255, (bits >>> 24) & 255])
}
export const vp8x = (w: number, h: number) =>
  riff([...ascii('VP8X'), 10, 0, 0, 0, 0, 0, 0, 0, ...le24(w - 1), ...le24(h - 1)])
export const vp8 = (w: number, h: number) =>
  riff([...ascii('VP8 '), 10, 0, 0, 0, 0, 0, 0, 0x9d, 0x01, 0x2a, w & 255, w >> 8, h & 255, h >> 8])

