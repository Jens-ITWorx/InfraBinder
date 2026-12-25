import { describe, expect, it } from 'vitest'
import { containsSecretValue, redactSecretValues } from './secretPatterns'

describe('secret value detection', () => {
  it.each([
    'pw: Welkom123!',
    'pwd=Zomer2026',
    'wachtwoord: Voorbeeld1234',
    'Password: Winter2026!',
    'password = hunter2',
    'password is Winter2026!',
    'echo password=not-allowed',
    'Contains API token abc123',
    'token=abc123',
    'api key = sk-live-test and more words',
    'api_key: ' + '9f8e7d6c5b4a',
    'client secret: ' + 'Q~8xYz.12345',
    'License key: ' + 'ABCD-1234-EFGH-5678',
    'PSK: officewifi',
    'Authorization: Bearer abcdef123456',
    '-----BEGIN RSA PRIVATE KEY-----',
    '-----BEGIN OPENSSH PRIVATE KEY-----',
    'AKIAIOSFODNN7EXAMPLE',
    'postgres://admin:s3cr3t@db.local/app',
    'Password: see vault; token=abc123',
    `ghp_${'a1B2'.repeat(9)}`,
  ])('flags %s', (text) => expect(containsSecretValue(text)).toBe(true))

  it.each([
    'WiFi password is stored in 1Password',
    'Reset a user password',
    'Password manager > ISP',
    'Password vault migration',
    'User Marie forgot her password, reset done via AD',
    'Password: see Bitwarden, folder ISP',
    'Password: 1Password > ISP',
    'password: <stored in vault>',
    'password={{asset.credentialLocation}}',
    'password=$ADMIN_PASSWORD',
    'License key location: customer portal',
    'API key rotation is due in March',
    'Token ring segment removed in 2004',
    'secret escalation phrase',
    'password: [redacted]',
    'Non-secret sample row',
    'https://portal.example.com/account:billing',
    'Pin the printer driver to version 4',
    '',
  ])('allows %s', (text) => expect(containsSecretValue(text)).toBe(false))

  it('redacts only the value and keeps the surrounding text readable', () => {
    expect(redactSecretValues('Router password: Winter2026! on site')).toBe('Router password: [redacted] on site')
    expect(redactSecretValues('token=abc123')).toBe('token=[redacted]')
    expect(redactSecretValues('Password vault migration')).toBe('Password vault migration')
    expect(containsSecretValue(redactSecretValues('password is Winter2026!'))).toBe(false)
  })
})
