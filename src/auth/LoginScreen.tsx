import { useState, type FormEvent } from 'react'
import { ArrowRight, BookMarked, Eye, EyeOff, Layers, Loader2, Network, ShieldCheck } from 'lucide-react'
import { InfraBinderLogo } from '../components/brand/InfraBinderLogo'
import { useAuth } from './useAuth'
import { ThemeToggle } from '../theme/ThemeToggle'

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
  const { loginLocal, loginEntra, enterDemo, serverConfig, serverReachable, remembered, openOffline } = useAuth()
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
    'w-full rounded-sm border border-[var(--ib-border)] bg-[var(--ib-surface-low)] px-3.5 py-2.5 text-sm text-[var(--ib-text-strong)] outline-none transition focus:border-[var(--ib-primary)] focus:ring-4 focus:ring-[var(--ib-primary-soft)] disabled:bg-[var(--ib-surface-muted)] disabled:text-[var(--ib-text-soft)] placeholder:text-[var(--ib-text-faint)]'
  const labelClass = 'mb-1.5 block text-xs font-medium tracking-[0.01em] text-[var(--ib-text-muted)]'

  return (
    <div className="ib-login-canvas relative flex min-h-dvh items-center justify-center p-3 sm:p-6 lg:p-8">
      <div className="ib-login-backdrop" aria-hidden="true" />
      <div className="ib-login-overlay" aria-hidden="true" />
      <ThemeToggle className="absolute right-4 top-4 z-20 sm:right-6 sm:top-6" />

      <main className="ib-login-card relative z-10 grid w-full max-w-[38rem] lg:max-w-[64rem] lg:grid-cols-[1.12fr_0.88fr]">
        <aside className="ib-login-cover hidden lg:flex lg:flex-col lg:justify-between lg:py-9 lg:pl-11 lg:pr-9">
          <div className="ib-login-spine-rings" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>

          <div className="relative flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <InfraBinderLogo />
              <div>
                <div className="text-[1.02rem] font-semibold tracking-[-0.02em] text-[#f4f2ee]">InfraBinder</div>
                <div className="font-mono text-[0.625rem] uppercase tracking-[0.14em] text-[#c8925a]">Engineering Dossier</div>
              </div>
            </div>
            <span className="inline-flex items-center gap-2 rounded-sm border border-white/10 bg-white/[0.04] px-2.5 py-1 font-mono text-[0.625rem] uppercase tracking-[0.12em] text-[#aeb1b8]">
              <span className="ib-live-dot" data-state="calm" aria-hidden="true" />
              Local-first
            </span>
          </div>

          <div className="relative my-7">
            <figure className="ib-binder-showcase">
              <div className="ib-binder-showcase-media">
                <img
                  src="/infrabinder-hero-binder.jpg"
                  alt=""
                  aria-hidden="true"
                  width={1280}
                  height={800}
                  decoding="async"
                />
                <div className="ib-binder-showcase-vignette" aria-hidden="true" />
                <div className="ib-binder-showcase-hud" aria-hidden="true">
                  <span className="ib-binder-showcase-pill">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#c8925a]" />
                    IB-01 · Operational Atlas
                  </span>
                  <span className="ib-binder-showcase-pill text-[#8fd2dc]">
                    Blueprint Active
                  </span>
                </div>
              </div>
              <div className="ib-binder-showcase-strip" aria-hidden="true">
                <div>
                  <Layers size={13} className="shrink-0 text-[#e2b27f]" />
                  <span className="truncate">Sites &amp; Assets</span>
                </div>
                <div>
                  <Network size={13} className="shrink-0 text-[#8fd2dc]" />
                  <span className="truncate">Topology</span>
                </div>
                <div>
                  <BookMarked size={13} className="shrink-0 text-[#e2b27f]" />
                  <span className="truncate">Runbooks</span>
                </div>
              </div>
            </figure>

            <div className="mt-6">
              <h1 className="text-[2rem] font-[520] leading-[1.1] tracking-[-0.035em] text-[#f4f2ee]">
                Infrastructure documentation
              </h1>
              <p className="mt-3 max-w-md text-[0.9rem] leading-6 text-[#b6bac2]">
                Find the assets at a site, trace their connections and hand over the procedures that keep them running.
              </p>
            </div>
          </div>

          <div className="relative flex items-center justify-between gap-4 border-t border-white/10 pt-4 text-xs text-[#aeb1b8]">
            <span className="flex items-center gap-2">
              <ShieldCheck size={15} className="shrink-0 text-[#5fb7c4]" />
              Workspace data remains under your control
            </span>
            <span className="ib-owner-signature ib-owner-signature-light">
              <span>IT</span>Worx
            </span>
          </div>
        </aside>

        <section className="flex flex-col justify-center bg-[var(--ib-surface)] p-5 sm:p-8 lg:p-10">
          <div className="mb-7 flex items-center justify-between gap-3 border-b border-[var(--ib-hairline)] pb-5 pr-11 lg:hidden">
            <div className="flex items-center gap-3">
              <InfraBinderLogo />
              <div>
                <div className="text-lg font-semibold tracking-[-0.02em] text-[var(--ib-text-strong)]">InfraBinder</div>
                <div className="font-mono text-[0.625rem] uppercase tracking-[0.14em] text-[var(--ib-primary-strong)]">Engineering Dossier</div>
              </div>
            </div>
            <span className="ib-owner-signature"><span>IT</span>Worx</span>
          </div>

          <div className="mb-6">
            <div className="ib-micro mb-1.5 text-[var(--ib-primary)]">01 / Access</div>
            <h2 className="text-[1.6rem] font-[540] leading-tight tracking-[-0.03em] text-[var(--ib-text-strong)]">
              Sign in to your workspace
            </h2>
            <p className="mt-1.5 text-[0.84rem] text-[var(--ib-text-soft)]">
              Open your local binder or connect through your organisation gateway.
            </p>
          </div>

          {!serverReachable && (
            <div className="mb-5 rounded-sm border border-[var(--ib-warning-line)] bg-[var(--ib-warning-subtle)] px-3.5 py-2.5 text-[13px] text-[var(--ib-warning-strong)]" role="status">
              The sign-in service is unavailable. {remembered ? 'Your local workspaces and the demo remain available.' : 'Demo access remains available.'}
              <button type="button" onClick={() => window.location.reload()} className="ml-2 font-medium underline underline-offset-2">Retry connection</button>
              {remembered && (
                <button type="button" onClick={openOffline} data-testid="open-offline" className="ib-primary-button mt-3 min-h-11 w-full text-sm">
                  Work offline as {remembered.identity.email}
                </button>
              )}
            </div>
          )}
          {redirectedToSecureContext && !error && (
            <div className="mb-5 rounded-sm border border-[var(--ib-primary-line)] bg-[var(--ib-primary-subtle)] px-3.5 py-2.5 text-[13px] text-[var(--ib-primary-strong)]" role="status">
              You’re connected over HTTPS. Select Entra ID to continue signing in.
            </div>
          )}
          {error && (
            <div className="mb-5 rounded-sm border border-[var(--ib-danger-line)] bg-[var(--ib-danger-subtle)] px-3.5 py-2.5 text-[13px] text-[var(--ib-danger-strong)]" role="alert">
              {error}
            </div>
          )}

          <form onSubmit={onSubmit} className="space-y-4">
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
                <div className="mb-1.5 flex items-center justify-between">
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
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-sm p-1.5 text-[var(--ib-text-soft)] hover:bg-[var(--ib-surface-muted)] hover:text-[var(--ib-text-strong)]"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={!serverReachable || pending !== null}
                className="ib-primary-button min-h-11 w-full text-sm disabled:cursor-not-allowed disabled:opacity-50"
              >
                {pending === 'local' ? (
                  <>
                    <Loader2 size={16} className="animate-spin" /> Signing in...
                  </>
                ) : (
                  'Sign in'
                )}
              </button>

              <div className="relative py-1.5">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-[var(--ib-border)]" />
                </div>
                <div className="relative flex justify-center">
                  <span className="bg-[var(--ib-surface)] px-2.5 font-mono text-[0.65625rem] uppercase tracking-[0.12em] text-[var(--ib-text-soft)]">Or continue with</span>
                </div>
              </div>
            </>}
          </form>

          <div className="mt-2">
            <button
              type="button"
              onClick={() => { setError(null); if (entraDemoMode) setShowDemoAccount(!showDemoAccount); else void onEntra() }}
              aria-expanded={entraDemoMode ? showDemoAccount : undefined}
              disabled={!serverReachable || pending !== null}
              className="ib-secondary-button min-h-11 w-full gap-3 bg-[var(--ib-surface-low)] text-sm text-[var(--ib-text-strong)] hover:bg-[var(--ib-surface-muted)] disabled:opacity-55"
            >
              {pending === 'entra' ? <Loader2 size={16} className="animate-spin" /> : <EntraGlyph />}
              Sign in with Entra ID
              {entraDemoMode && (
                <span className="rounded-sm border border-[var(--ib-primary-line)] bg-[var(--ib-primary-subtle)] px-1.5 py-0.5 font-mono text-[0.65rem] uppercase tracking-[0.06em] text-[var(--ib-primary-strong)]">
                  demo
                </span>
              )}
            </button>
            {entraDemoMode && showDemoAccount && (
              <form className="mt-3 rounded-sm border border-[var(--ib-border)] bg-[var(--ib-surface-low)] p-4" onSubmit={(event) => { event.preventDefault(); void onEntra() }}>
                <label className={labelClass} htmlFor="entra-demo-email">Allowlisted demo account</label>
                <input id="entra-demo-email" type="email" autoComplete="email" className={inputClass} value={demoEmail} required maxLength={254} onChange={(event) => setDemoEmail(event.target.value)} />
                <button className="ib-primary-button mt-3 w-full" disabled={!serverReachable || pending !== null}>Continue with demo account</button>
              </form>
            )}
          </div>

          <div className="ib-login-demo-box mt-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="font-mono text-[0.65625rem] uppercase tracking-[0.12em] text-[var(--ib-primary-strong)]">Interactive sandbox</div>
                <p className="mt-0.5 text-[0.82rem] text-[var(--ib-text-muted)]">Explore fictitious workspaces without an account.</p>
              </div>
              <button
                type="button"
                onClick={enterDemo}
                data-testid="enter-demo"
                className="ib-primary-button shrink-0 px-3.5 py-2 text-[13px]"
              >
                Explore the demo <ArrowRight size={15} />
              </button>
            </div>
          </div>

          <footer className="mt-6 flex items-center justify-center gap-2 text-xs text-[var(--ib-text-soft)] lg:hidden">
            <ShieldCheck size={14} className="text-[var(--ib-signal)]" />
            Local-first secure workspace
          </footer>
        </section>
      </main>
    </div>
  )
}
