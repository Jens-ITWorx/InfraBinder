import { Loader2 } from 'lucide-react'
import { useAuth } from './useAuth'
import { LoginScreen } from './LoginScreen'
import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import { accountKey, bindBrowserStorageScope, scopeForIdentity, type BrowserStorageScope, type StorageIdentity } from '../lib/browserStorageScope'
import type { AccountStorePlan } from '../lib/browserStorageMigration'
const App = lazy(() => import('../App'))
const accountStore = () => import('../lib/browserStorageMigration')

export function AuthGate() {
  const { session, identity } = useAuth()
  if (session.status === 'unauthenticated') return <LoginScreen />
  if (session.status === 'loading') return <LoadingApp />
  return <SessionApplication key={identity ? accountKey(identity) : 'demo'} identity={identity} />
}

type StartState = { step: 'loading' | 'ready' | 'failed' } | { step: 'choose'; plan: AccountStorePlan }

function SessionApplication({ identity }: { identity: StorageIdentity | null }) {
  const [state, setState] = useState<StartState>({ step: 'loading' })
  const open = useCallback((scope: BrowserStorageScope) => {
    if (bindBrowserStorageScope(scope)) setState({ step: 'ready' })
    else window.location.reload()
  }, [])
  // The key above ties this component to one account.
  const [account] = useState(identity)

  useEffect(() => {
    let cancelled = false
    async function prepare() {
      if (!account || account.provider === 'entra-demo') return open(scopeForIdentity(account))
      const plan = await (await accountStore()).planAccountStore(account)
      if (cancelled) return
      if (plan.earlier) setState({ step: 'choose', plan })
      else open(plan.scope)
    }
    prepare().catch(() => { if (!cancelled) setState({ step: 'failed' }) })
    return () => { cancelled = true }
  }, [account, open])

  if (state.step === 'loading') return <LoadingApp />
  if (state.step === 'failed') return (
    <main className="mx-auto max-w-lg p-8">
      <h1 className="text-xl font-semibold">Browser storage unavailable</h1>
      <p role="alert" className="my-3">InfraBinder could not read your local workspaces. Nothing was changed. Close other tabs with InfraBinder, check that the browser has free storage and try again.</p>
      <button type="button" className="ib-secondary-button px-4 py-2" onClick={() => window.location.reload()}>Try again</button>
    </main>
  )
  if (state.step === 'choose' && account && state.plan.earlier) {
    const { source, workspaceCount } = state.plan.earlier
    const adopt = () => {
      setState({ step: 'loading' })
      accountStore().then((module) => module.adoptEarlierStore(account, source)).then(open).catch(() => setState({ step: 'failed' }))
    }
    return (
      <main className="mx-auto max-w-lg p-8">
        <h1 className="text-xl font-semibold">This browser already holds {workspaceCount} workspace{workspaceCount === 1 ? '' : 's'}</h1>
        <p className="my-3">They were saved before InfraBinder kept accounts apart, so it cannot tell whose they are. Take them over only if you worked with them in this browser yourself.</p>
        <div className="mt-5 flex flex-wrap gap-2">
          <button type="button" className="ib-primary-button px-4 py-2" onClick={adopt} data-testid="adopt-earlier-store">They are mine, use them</button>
          <button type="button" className="ib-secondary-button px-4 py-2" onClick={() => open(state.plan.scope)} data-testid="start-separate-store">Start separately</button>
        </div>
        <p className="mt-3 text-sm">Whatever you choose, the existing workspaces are not deleted.</p>
      </main>
    )
  }
  return <Suspense fallback={<LoadingApp />}><App /></Suspense>
}

function LoadingApp() {
  return (
      <div className="flex min-h-screen items-center justify-center bg-white text-slate-700">
        <div className="flex items-center gap-2 text-sm">
          <Loader2 size={18} className="animate-spin" /> Loading InfraBinder…
        </div>
      </div>
  )
}
