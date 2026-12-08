import { expect, it, vi } from 'vitest'

const rpc = vi.fn()
vi.mock('./supabase', () => ({ supabase: { rpc, auth: {} } }))
vi.mock('./config', () => ({ WORKER_URL: 'https://w.example' }))
const { getTreeByKey, ApiError } = await import('./api')

it('turns a returned {error} into ApiError', async () => {
  rpc.mockResolvedValueOnce({ data: { error: 'not_found' }, error: null })
  await expect(getTreeByKey('k')).rejects.toMatchObject({ code: 'not_found' })
})
it('turns a raised rpc error into ApiError', async () => {
  rpc.mockResolvedValueOnce({ data: null, error: { message: 'rate_limited' } })
  await expect(getTreeByKey('k')).rejects.toBeInstanceOf(ApiError)
})
it('null data throws ApiError, not TypeError', async () => {
  rpc.mockResolvedValueOnce({ data: null, error: null })
  await expect(getTreeByKey('k')).rejects.toBeInstanceOf(ApiError)
})
it('returns data on success', async () => {
  rpc.mockResolvedValueOnce({ data: { count: 3 }, error: null })
  await expect(getTreeByKey('k')).resolves.toEqual({ count: 3 })
})
