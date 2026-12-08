import { WORKER_URL } from './config'

export function imageUrl(key: string): string {
  if (key.startsWith('u_')) return `${WORKER_URL}/img/${key}`
  if (key.startsWith('preset-')) return `/ornaments/${key}.webp`
  return '/ornaments/preset-01.webp' // 'removed'
}
