import { useState, type FormEvent } from 'react'
import { ArrowRight, Eye, EyeOff, Loader2, ShieldCheck } from 'lucide-react'
import { InfraBinderLogo } from '../components/brand/InfraBinderLogo'
import { useAuth } from './useAuth'
import { ThemeToggle } from '../theme/ThemeToggle'
import { InfrastructureConstellation } from '../components/illustrations/InfrastructureConstellation'

function EntraGlyph() {
  return (
    <svg className="h-[18px] w-[18px]" viewBox="0 0 23 23" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="M1 1h10v10H1z" fill="#f35325" />
      <path d="M12 1h10v10H12z" fill="#81bc06" />
      <path d="M1 12h10v10H1z" fill="#05a6f0" />
      <path d="M12 12h10v10H12z" fill="#ffba08" />
    </svg>
  )
}

export function LoginScreen() {
  const { loginLocal, loginEntra, enterDemo, serverConfig, serverReachable } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showDemoAccount, setShowDemoAccount] = useState(false)
  const [demoEmail, setDemoEmail] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState<null | 'local' | 'entra'>(null)

  const entraDemoMode = serverConfig ? !serverConfig.entraConfigured : true
  const redirectedToSecureContext = new URLSearchParams(window.location.search).get('entra') === 'secure-context'

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    setPending('local')
    try {
      await loginLocal(email.trim(), password)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Sign-in failed')
    } finally {
      setPending(null)
    }
  }

  async function onEntra() {
    setError(null)
    setPending('entra')
    try {
      await loginEntra(entraDemoMode ? demoEmail.trim() : undefined)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Entra ID sign-in failed')
    } finally {
      setPending(null)
    }
  }

  const inputClass =
    'w-full rounded-lg border border-[#d8d8e2] bg-white px-4 py-3 text-sm text-[#1a1b22] shadow-[0_1px_2px_rgba(20,20,31,0.03)] outline-none transition focus:border-[#5147e5] focus:ring-4 focus:ring-[#5147e5]/10 disabled:bg-[#f5f5f8] disabled:text-[#8a8995] placeholder:text-[#94939f]'
  const labelClass = 'mb-2 block text-[12px] font-semibold text-[#464555]'

  return (
    <div className="ib-login-canvas relative flex min-h-dvh items-center justify-center p-3 sm:p-6 lg:p-8">
      <div className="ib-login-backdrop" aria-hidden="true" />
      <div className="ib-login-overlay" aria-hidden="true" />
      <ThemeToggle className="absolute right-4 top-4 z-20 h-10 w-10 border-white/20 bg-white/90 shadow-lg sm:right-6 sm:top-6" />
      <main className="relative z-10 grid w-full max-w-[38rem] overflow-hidden rounded-2xl border border-white/70 bg-white shadow-[0_32px_100px_rgba(7,9,26,0.42),0_2px_8px_rgba(7,9,26,0.18)] lg:max-w-5xl lg:grid-cols-[1.05fr_0.95fr]">
        <aside className="relative hidden overflow-hidden bg-[#20212a] p-12 text-white lg:flex lg:flex-col lg:justify-between">
          <div className="absolute -right-32 -top-32 h-80 w-80 rounded-full bg-[#655cf0]/30 blur-3xl" />
          <div className="relative flex items-center gap-3">
            <InfraBinderLogo />
            <div><div className="font-semibold tracking-tight">InfraBinder</div><div className="text-xs text-white/55">An ITWorx platform</div></div>
          </div>
          <div className="relative max-w-md py-8">
            <InfrastructureConstellation />
            <h1 className="text-4xl font-[680] leading-[1.08] tracking-[-0.045em]">Infrastructure documentation</h1>
            <p className="mt-5 max-w-sm text-[15px] leading-7 text-white/75">Find the assets at a site, trace their connections and hand over the procedures that keep them running.</p>
          </div>
          <div className="relative flex items-center justify-between gap-4 text-xs text-white/45">
            <span className="flex items-center gap-2"><ShieldCheck size={15} className="text-emerald-400" /> Workspace data remains under your control</span>
            <span className="ib-owner-signature ib-owner-signature-light"><span>IT</span>Worx</span>
          </div>
        </aside>

        <section className="p-5 sm:p-8 lg:p-12">
          <div className="mb-8 lg:hidden">
            <InfraBinderLogo size="large" />
            <div className="text-xl font-bold tracking-tight text-[#382fc7]">InfraBinder</div>
            <div className="ib-owner-signature mt-1"><span>IT</span>Worx</div>
          </div>
          <div className="mb-7">
            <h2 className="mt-1 text-2xl font-[680] tracking-[-0.035em] text-[#171820]">Sign in to your workspace</h2>
          </div>

          {!serverReachable && (
            <div className="mb-5 rounded-md border border-[#f5c8a6] bg-[#fffbeb] px-3 py-2 text-[13px] text-[#7b2f00]" role="status">
              The sign-in service is unavailable. Demo access remains available.
              <button type="button" onClick={() => window.location.reload()} className="ml-2 underline">Retry connection</button>
            </div>
          )}
          {redirectedToSecureContext && !error && (
            <div className="mb-5 rounded-md border border-indigo-200 bg-indigo-50 px-3 py-2 text-[13px] text-indigo-900" role="status">
              You’re connected over HTTPS. Select Entra ID to continue signing in.
            </div>
          )}
          {error && (
            <div className="mb-5 rounded-md border border-[#f2b8b5] bg-[#fff1f2] px-3 py-2 text-[13px] text-[#93000a]" role="alert">
              {error}
            </div>
          )}

          <form onSubmit={onSubmit} className="space-y-5">
            {serverConfig?.localAuthEnabled !== false && <>
            <div>
              <label className={labelClass} htmlFor="login-email">Email address</label>
              <input
                id="login-email"
                type="email"
                required
                autoComplete="username"
                className={inputClass}
                placeholder="name@organisation.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                disabled={!serverReachable || pending !== null}
              />
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <label className={`${labelClass} mb-0`} htmlFor="login-password">Password</label>
              </div>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  className={`${inputClass} pr-11`}
                  placeholder="••••••••"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  disabled={!serverReachable || pending !== null}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1.5 text-[#777587] hover:bg-[#eeedf7] hover:text-[#1a1b22]"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={!serverReachable || pending !== null}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#5147e5] px-6 py-3 text-sm font-semibold text-white shadow-[0_8px_22px_rgba(81,71,229,0.24)] transition hover:bg-[#382fc7] active:scale-[0.99] disabled:cursor-not-allowed disabled:shadow-none disabled:opacity-50"
            >
              {pending === 'local' ? (
                <>
                  <Loader2 size={16} className="animate-spin" /> Signing in...
                </>
              ) : (
                'Sign in'
              )}
            </button>

            <div className="relative py-2">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-[#c7c4d8]" />
              </div>
              <div className="relative flex justify-center">
                <span className="bg-white px-2 text-xs uppercase tracking-[0.06em] text-[#464555]">Or continue with</span>
              </div>
            </div>
            </>}
          </form>

          <div className="mt-3">
            <button
              type="button"
              onClick={() => { setError(null); if (entraDemoMode) setShowDemoAccount(!showDemoAccount); else void onEntra() }}
              aria-expanded={entraDemoMode ? showDemoAccount : undefined}
              disabled={!serverReachable || pending !== null}
              className="flex w-full items-center justify-center gap-3 rounded-lg border border-[#d8d8e2] bg-white px-6 py-3 text-sm font-medium text-[#1a1b22] transition hover:border-[#c9c9d6] hover:bg-[#f7f7fa] active:scale-[0.99] disabled:opacity-60"
            >
              {pending === 'entra' ? <Loader2 size={16} className="animate-spin" /> : <EntraGlyph />}
              Sign in with Entra ID
              {entraDemoMode && <span className="rounded-full bg-[#dae2fd] px-2 py-0.5 text-xs font-medium text-[#3f465c]">demo</span>}
            </button>
            {entraDemoMode && showDemoAccount && (
              <form className="mt-3 rounded-lg border border-[var(--ib-border)] bg-[var(--ib-surface-low)] p-4" onSubmit={(event) => { event.preventDefault(); void onEntra() }}>
                <label className={labelClass} htmlFor="entra-demo-email">Allowlisted demo account</label>
                <input id="entra-demo-email" type="email" autoComplete="email" className={inputClass} value={demoEmail} required maxLength={254} onChange={(event) => setDemoEmail(event.target.value)} />
                <button className="ib-primary-button mt-3 w-full" disabled={!serverReachable || pending !== null}>Continue with demo account</button>
              </form>
            )}
          </div>

          <div className="mt-7 rounded-xl border border-[var(--ib-border)] bg-[var(--ib-surface-low)] p-4">
            <p className="mb-3 text-sm text-[var(--ib-text-muted)]">Explore fictitious workspaces without an account.</p>
            <button
              type="button"
              onClick={enterDemo}
              data-testid="enter-demo"
              className="flex items-center gap-2 rounded-lg bg-[#f1f0ff] px-4 py-2 text-[13px] font-semibold text-[#382fc7] transition hover:bg-[#e7e5ff]"
            >
              Explore the demo <ArrowRight size={16} />
            </button>
          </div>
          <footer className="mt-7 flex items-center justify-center gap-2 text-xs text-[#777587] lg:hidden"><ShieldCheck size={14} className="text-emerald-600" /> Local-first secure workspace</footer>
        </section>
      </main>
    </div>
  )
}
