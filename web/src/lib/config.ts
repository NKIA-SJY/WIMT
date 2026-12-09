// Dev only: .env.local points at 127.0.0.1, which on a phone is the phone itself.
// Opening the dev server by the PC's LAN address swaps in that host, whatever IP the PC has today.
const dev = (u: string) => import.meta.env.DEV && typeof location !== 'undefined'
  ? u.replace(/\/\/(127\.0\.0\.1|localhost)(?=[:/]|$)/, `//${location.hostname}`) : u
export const SUPABASE_URL = dev(import.meta.env.VITE_SUPABASE_URL as string)
export const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string
export const WORKER_URL = dev(import.meta.env.VITE_WORKER_URL as string)
export const CONTACT_EMAIL = (import.meta.env.VITE_CONTACT_EMAIL as string | undefined) || ''
