import type { AuthServerConfig } from './authClient'

type MsalClient = import('@azure/msal-browser').PublicClientApplication
let clientPromise: Promise<MsalClient> | null = null

function prepareEntraSignIn(config: AuthServerConfig): boolean {
  if (!config.clientId || !config.tenantId) throw new Error('Entra ID is not configured')
  if (!window.isSecureContext || !window.crypto?.subtle) {
    if (config.publicAppUrl.startsWith('https://')) {
      const secureUrl = new URL(config.publicAppUrl)
      secureUrl.pathname = window.location.pathname
      secureUrl.searchParams.set('entra', 'secure-context')
      window.location.assign(secureUrl)
      return false
    }
    throw new Error('Open InfraBinder at its HTTPS address to sign in with Entra ID.')
  }
  return true
}

async function getClient(config: AuthServerConfig): Promise<MsalClient> {
  if (!clientPromise) {
    clientPromise = (async () => {
      const { PublicClientApplication } = await import('@azure/msal-browser')
      const client = new PublicClientApplication({
        auth: {
          clientId: config.clientId,
          authority: `https://login.microsoftonline.com/${config.tenantId}`,
          redirectUri: window.location.origin,
          navigateToLoginRequestUrl: false,
        },
        cache: { cacheLocation: 'sessionStorage' },
      })
      await client.initialize()
      return client
    })()
  }
  return clientPromise
}

/** Completes a pending Microsoft redirect before normal session bootstrap. */
export async function consumeEntraRedirectToken(config: AuthServerConfig): Promise<string | null> {
  if (!window.isSecureContext || !window.crypto?.subtle) return null
  const result = await (await getClient(config)).handleRedirectPromise()
  return result?.idToken || null
}

/**
 * Starts a full-page redirect instead of a popup. Redirect auth works reliably
 * with popup blockers, mobile browsers and embedded/managed browser shells.
 */
export async function acquireEntraIdToken(config: AuthServerConfig): Promise<string> {
  if (!prepareEntraSignIn(config)) return new Promise(() => undefined)
  await (await getClient(config)).loginRedirect({
    scopes: ['openid', 'profile', 'email'],
    prompt: 'select_account',
  })
  return new Promise(() => undefined)
}
