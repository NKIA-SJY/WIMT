// @vitest-environment jsdom
import { expect, it } from 'vitest'
import { authMessage, validateName, verifyPath } from './auth'

it('validates names like the DB', () => {
  expect(validateName('  민지  ').name).toBe('민지')
  expect(validateName('ＡＤＭＩＮ').error).toBeTruthy() // fullwidth -> NFKC admin
  expect(validateName('Admin').error).toBeTruthy()
  expect(validateName('운영자').error).toBeTruthy()
  expect(validateName('   ').error).toBeTruthy()
  expect(validateName('가'.repeat(21)).error).toBeTruthy()
  expect(validateName('😀'.repeat(20)).error).toBeUndefined()
  expect(validateName('a\u0007b').error).toBeTruthy()
})
it('maps auth errors to Korean', () => {
  expect(authMessage({ status: 429 })).toContain('메일이 늦어지고')
  expect(authMessage({ code: 'invalid_credentials' })).toContain('맞지 않아요')
  expect(authMessage({ message: 'Database error saving new user' })).toBe('잠시 후 다시 시도해 주세요')
})
it('tells bad emails from bad codes', () => {
  expect(authMessage({ code: 'email_address_invalid', message: 'Email address "x" is invalid' })).toBe('이메일 주소를 확인해 주세요.')
  expect(authMessage({ message: 'Unable to validate email address: invalid format' })).toBe('이메일 주소를 확인해 주세요.')
  expect(authMessage({ code: 'otp_expired' })).toContain('만료')
  expect(authMessage({ message: 'Token has expired or is invalid' })).toContain('만료')
})
it('carries next in the verify URL', () => {
  expect(verifyPath('a@b.c', '/t/x?y=1')).toBe('/verify?email=a%40b.c&next=%2Ft%2Fx%3Fy%3D1')
  expect(verifyPath('a@b.c', null, true)).toBe('/verify?email=a%40b.c&resend=1')
})
