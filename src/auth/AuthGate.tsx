import { Loader2 } from 'lucide-react'
import App from '../App'
import { useAuth } from './useAuth'
import { LoginScreen } from './LoginScreen'
import { useEffect, useState } from 'react'
import { bindBrowserStorageScope, scopeForIdentity, type BrowserStorageScope } from '../lib/browserStorageScope'
import { prepareAuthenticatedBrowserStorage } from '../lib/browserStorageMigration'

export function AuthGate() {
  const { session, identity } = useAuth()
  if (session.status === 'unauthenticated') return <LoginScreen />
  if (session.status === 'loading') return <LoadingApp />
  const scope = scopeForIdentity(identity)
  return <SessionApplication key={scope} scope={scope} />
}

function SessionApplication({ scope }: { scope: BrowserStorageScope }) {
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading')
  useEffect(() => {
    if (!bindBrowserStorageScope(scope)) {
      window.location.reload()
      return
    }
    let cancelled = false
    const prepare = scope === 'authenticated' ? prepareAuthenticatedBrowserStorage() : Promise.resolve()
    prepare.then(() => { if (!cancelled) setState('ready') })
      .catch(() => { if (!cancelled) setState('failed') })
    return () => { cancelled = true }
  }, [scope])
  if (state === 'loading') return <LoadingApp />
  if (state === 'failed') return (
    <main className="mx-auto max-w-lg p-8">
      <h1 className="text-xl font-semibold">Browser storage unavailable</h1>
      <p role="alert" className="my-3">InfraBinder could not prepare your local workspace. Check the available browser storage and try again.</p>
      <button type="button" className="rounded-md border px-4 py-2" onClick={() => window.location.reload()}>Try again</button>
    </main>
  )
  return <App />
}

function LoadingApp() {
  return (
      <div className="flex min-h-screen items-center justify-center bg-[#fbf8ff] text-[#464555]">
        <div className="flex items-center gap-2 text-sm">
          <Loader2 size={18} className="animate-spin" /> Loading InfraBinder…
        </div>
      </div>
  )
}
