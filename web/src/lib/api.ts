import { WORKER_URL } from './config'
import { supabase } from './supabase'

export class ApiError extends Error {
  code: string
  constructor(code: string) {
    super(code)
    this.code = code
  }
}

export type Shape = 'classic' | 'round' | 'slim'
export type Color = 'red' | 'green' | 'ice' | 'ink' | 'gold'
export type Deco = { id: string; image_key: string; x: number; y: number }
export type MyTree = {
  share_key: string; shape: Shape; color: Color; owner_name: string; count: number
  shape_locked: boolean; letters_open_at: string; write_close_at: string; server_now: string
  decorations: (Deco & { kind: 'preset' | 'frame' | 'drawn'; sender_name: string | null })[]
} | null
export type TreeView = {
  shape: Shape; color: Color; owner_name: string; count: number; is_mine: boolean
  my_sent_count: number; closed: boolean; server_now: string; decorations: Deco[]
}
export type SendArgs = {
  key: string; kind: 'preset' | 'frame' | 'drawn'; imageKey: string
  x: number; y: number; displayName: string; body: string
}
export type ReceivedLetter = { decoration_id: string; sender_display_name: string; body: string; created_at: string }
export type SentLetter = { decoration_id: string; image_key: string; recipient_name: string; body: string; created_at: string }
export type Report = {
  report_id: string; decoration_id: string; image_key: string | null; reason: string; reported_at: string
  sender_id: string | null; sender_email: string | null; resolved: boolean
}

async function rpc<T>(fn: string, args?: object): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args)
  if (error) throw new ApiError(/^[a-z_]+$/.test(error.message) ? error.message : 'unknown')
  return data as T
}

export const getMyTree = () => rpc<MyTree>('get_my_tree')

export async function getTreeByKey(key: string): Promise<TreeView> {
  const r = await rpc<TreeView | { error: string }>('get_tree_by_key', { p_key: key })
  if (!r || typeof r !== 'object') throw new ApiError('unknown')
  if ('error' in r) throw new ApiError(r.error)
  return r
}

export const createTree = (shape: Shape, color: Color) => rpc<string>('create_tree', { p_shape: shape, p_color: color })
export const updateTree = (shape: Shape, color: Color) => rpc<void>('update_tree', { p_shape: shape, p_color: color })
export const sendDecoration = (a: SendArgs) =>
  rpc<string>('send_decoration', {
    p_key: a.key, p_kind: a.kind, p_image_key: a.imageKey, p_x: a.x, p_y: a.y,
    p_display_name: a.displayName, p_body: a.body,
  })
export const getMyLetters = () => rpc<ReceivedLetter[]>('get_my_letters')
export const getSentLetters = () => rpc<SentLetter[]>('get_sent_letters')
export const reportDecoration = (id: string, reason: string) =>
  rpc<void>('report_decoration', { p_decoration_id: id, p_reason: reason })
export const adminListReports = () => rpc<Report[]>('admin_list_reports')
export const adminRestore = (id: string) => rpc<void>('admin_restore_decoration', { p_decoration_id: id })
export const adminBan = (userId: string) => rpc<void>('admin_ban_user', { p_user_id: userId })

// Worker (R2-backed)
async function worker(path: string, init: RequestInit): Promise<Response> {
  const { data } = await supabase.auth.getSession()
  const headers = new Headers(init.headers)
  if (data.session) headers.set('Authorization', `Bearer ${data.session.access_token}`)
  const res = await fetch(`${WORKER_URL}${path}`, { method: 'POST', ...init, headers })
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: string } | null
    throw new ApiError(body?.error ?? 'unknown')
  }
  return res
}

export async function uploadImage(blob: Blob): Promise<string> {
  const res = await worker('/upload', { body: blob, headers: { 'Content-Type': blob.type } })
  return ((await res.json()) as { image_key: string }).image_key
}
export const deleteDecoration = (id: string) => worker(`/decorations/${id}/delete`, {}).then(() => {})
export const adminRemove = (id: string) => worker(`/admin/decorations/${id}/remove`, {}).then(() => {})
export const deleteAccount = () => worker('/account/delete', {}).then(() => {})
