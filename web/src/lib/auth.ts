import { getMyTree } from './api'
import { messageFor } from './errors'
import { consumeNext, rememberNext, safeNext } from './redirect'
import { charCount } from './text'

export const RESEND_SECONDS = 60
const RESERVED = ['admin', 'administrator', '관리자', '운영자']

/** Mirrors the DB trigger: NFKC + trim, 1-20 code points, no control chars, not reserved. */
export function validateName(raw: string): { name: string; error?: string } {
  const name = raw.normalize('NFKC').replace(/^[\s\u200b\ufeff]+|[\s\u200b\ufeff]+$/g, '')
  if (charCount(name) < 1 || charCount(name) > 20) return { name, error: '이름은 1~20자로 입력해 주세요.' }
  if (/\p{Cc}/u.test(name)) return { name, error: '이름에 사용할 수 없는 문자가 있어요.' }
  if (RESERVED.includes(name.toLowerCase())) return { name, error: '사용할 수 없는 이름이에요.' }
  return { name }
}

type AuthErr = { status?: number; code?: string; message?: string }

export function authMessage(e: AuthErr): string {
  const m = e.message ?? ''
  if (e.status === 429 || /rate_limit|smtp|sending|error sending/i.test(`${e.code} ${m}`))
    return '오늘 가입이 몰려 메일이 늦어지고 있어요. 잠시 후 다시 시도해 주세요.'
  if (e.code === 'invalid_credentials') return '이메일 또는 비밀번호가 맞지 않아요.'
  if (e.code === 'user_already_exists' || e.code === 'email_exists') return '이미 가입된 이메일이에요. 로그인해 주세요.'
  if (e.code === 'weak_password') return '비밀번호는 8자 이상으로 입력해 주세요.'
  if (e.code === 'email_address_invalid' || e.code === 'validation_failed' || /email address.*invalid/i.test(m)) return '이메일 주소를 확인해 주세요.'
  if (e.code === 'otp_expired' || /token has expired or is invalid/i.test(m)) return '코드가 맞지 않거나 만료됐어요. 다시 확인해 주세요.'
  if (e.code === 'same_password') return '이전과 다른 비밀번호를 입력해 주세요.'
  return messageFor('unknown')
}

/** Where to go once signed in. No tree yet -> /setup, keeping `next` in the URL (and storage) for later. */
export async function landingPath(next: string | null): Promise<string> {
  let tree = null
  try { tree = await getMyTree() } catch { /* treat as no tree: Setup re-checks */ }
  if (tree) return consumeNext(next)
  const n = safeNext(next)
  if (n) rememberNext(n)
  return n ? `/setup?next=${encodeURIComponent(n)}` : '/setup'
}

export const verifyPath = (email: string, next: string | null, resend = false) =>
  `/verify?email=${encodeURIComponent(email)}${next ? `&next=${encodeURIComponent(next)}` : ''}${resend ? '&resend=1' : ''}`
