import { afterEach, describe, expect, it } from 'vitest'
import { canAccessHomelab, canonicalAccountEmail, entraSignInAllowed, envInteger, validateProductionConfig } from './config.ts'

describe('owner Entra identity aliases', () => {
  it('maps both owner addresses to the same primary profile', () => {
    expect(canonicalAccountEmail('ADMIN@EXAMPLE.COM')).toBe('admin@example.com')
    expect(canonicalAccountEmail('other@example.com')).toBe('other@example.com')
  })

  it('grants both owner addresses Entra sign-in and Homelab access', () => {
    for (const email of ['admin@example.com']) {
      expect(entraSignInAllowed(email)).toBe(true)
      expect(canAccessHomelab(email)).toBe(true)
    }
  })

  it('does not grant an unrelated address owner access', () => {
    expect(canonicalAccountEmail('someone@example.com')).toBe('someone@example.com')
    expect(entraSignInAllowed('someone@example.com')).toBe(false)
    expect(canAccessHomelab('someone@example.com')).toBe(false)
  })
})

describe('production configuration', () => {
  const secure = {
    isProduction: true,
    sessionSecret: 'a-unique-production-secret-with-forty-eight-characters',
    cookieSecure: true,
    localAuthEnabled: true,
    localAdminPasswordHash: '$2b$12$' + 'a'.repeat(53),
    allowDemoEntra: true,
    publicAppUrl: 'https://infrabinder.example.com',
  }

  it('accepts an explicit secure production configuration', () => {
    expect(validateProductionConfig(secure)).toEqual([])
  })

  it('rejects fallback secrets, insecure cookies and missing credentials while keeping demo access allowed', () => {
    expect(validateProductionConfig({
      ...secure,
      sessionSecret: 'change-me-to-a-long-random-string',
      cookieSecure: false,
      localAdminPasswordHash: '',
      allowDemoEntra: true,
      publicAppUrl: 'http://example.test',
    })).toEqual(expect.arrayContaining([
      expect.stringContaining('SESSION_SECRET'),
      expect.stringContaining('SESSION_COOKIE_SECURE'),
      expect.stringContaining('LOCAL_ADMIN_PASSWORD_HASH'),
      expect.stringContaining('PUBLIC_APP_URL'),
    ]))
  })

  it('keeps development defaults available outside production', () => {
    expect(validateProductionConfig({ ...secure, isProduction: false, sessionSecret: '' })).toEqual([])
  })

  it('rejects unchanged template values', () => {
    expect(validateProductionConfig({ ...secure, sessionSecret: 'generate-a-unique-random-value-of-at-least-32-characters', localAdminPasswordHash: '$2b$12$replace-with-a-real-bcrypt-hash' })).toHaveLength(2)
  })
})

describe('numeric settings', () => {
  afterEach(() => { delete process.env.TEST_LIMIT })
  const read = (value: string) => {
    process.env.TEST_LIMIT = value
    return envInteger('TEST_LIMIT', 25, 0, 50)
  }

  it('uses the default for a blank value, as Compose passes for an unset variable', () => {
    expect(read('')).toBe(25)
    expect(read(' 40 ')).toBe(40)
  })

  it('refuses a mistyped value instead of silently switching a limit off', () => {
    for (const value of ['abc', '-1', '1.5', '51', '1e400']) expect(() => read(value)).toThrow(/TEST_LIMIT must be a whole number/)
  })
})
