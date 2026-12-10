import { Component, type ErrorInfo, type ReactNode } from 'react'

export class AppErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() { return { failed: true } }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('InfraBinder encountered an unrecoverable UI error', { message: error.message, componentStack: info.componentStack })
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f4f2fd] p-6">
        <section className="max-w-lg rounded-2xl border border-[#dedce8] bg-white p-8 text-center shadow-xl" role="alert">
          <div className="ib-kicker">Recovery mode</div>
          <h1 className="mt-2 text-2xl font-semibold text-[#1a1b22]">InfraBinder could not finish loading this view</h1>
          <p className="mt-3 text-sm leading-6 text-[#696878]">Your browser-stored data has not been cleared. Reload the application first; if the problem returns, export diagnostics before changing browser storage.</p>
          <button type="button" className="mt-6 rounded-lg bg-[#4f46e5] px-4 py-2 text-sm font-semibold text-white" onClick={() => window.location.reload()}>Reload InfraBinder</button>
        </section>
      </main>
    )
  }
}
