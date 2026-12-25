import { Component, type ErrorInfo, type ReactNode } from 'react'

const chunkLoadFailure = /dynamically imported module|Importing a module script failed|ChunkLoadError|Loading chunk/i

export class AppErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean; notCachedOffline: boolean }> {
  state = { failed: false, notCachedOffline: false }

  static getDerivedStateFromError(error: unknown) {
    const message = error instanceof Error ? error.message : String(error)
    // Offline, a reload cannot fetch code that was not stored yet.
    return { failed: true, notCachedOffline: chunkLoadFailure.test(message) && typeof navigator !== 'undefined' && !navigator.onLine }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('InfraBinder encountered an unrecoverable UI error', { message: error.message, componentStack: info.componentStack })
  }

  render() {
    if (!this.state.failed) return this.props.children
    if (this.state.notCachedOffline) {
      return (
        <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
          <section className="max-w-lg rounded-md border border-slate-200 bg-white p-8 text-center" role="alert">
            <div className="ib-kicker">Offline</div>
            <h1 className="mt-2 text-2xl font-normal text-slate-950">This view is not available offline yet</h1>
            <p className="mt-3 text-sm leading-6 text-slate-600">InfraBinder stores its views for offline use during the first visit, and that had not finished. Your browser-stored data is unchanged. Reconnect, then reload.</p>
            <button type="button" className="mt-6 rounded-md border border-slate-300 px-4 py-2 text-sm text-slate-800" onClick={() => window.location.reload()}>Reload when connected</button>
          </section>
        </main>
      )
    }
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <section className="max-w-lg rounded-md border border-slate-200 bg-white p-8 text-center" role="alert">
          <div className="ib-kicker">Recovery mode</div>
          <h1 className="mt-2 text-2xl font-semibold text-slate-950">InfraBinder could not finish loading this view</h1>
          <p className="mt-3 text-sm leading-6 text-slate-600">Your browser-stored data has not been cleared. Reload the application first; if the problem returns, export diagnostics before changing browser storage.</p>
          <button type="button" className="mt-6 rounded-lg bg-indigo-500 px-4 py-2 text-sm font-semibold text-white" onClick={() => window.location.reload()}>Reload InfraBinder</button>
        </section>
      </main>
    )
  }
}
