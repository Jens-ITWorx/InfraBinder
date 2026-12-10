import { Suspense } from 'react'
import type { AppViewRouterProps } from './appViewRouterTypes'
import { renderEntityView, renderWorkspaceToolView } from './AppViewRouteGroups'

export function AppViewRouter(props: AppViewRouterProps) {
  const content = renderWorkspaceToolView(props) ?? renderEntityView(props)

  return (
    <Suspense fallback={<LoadingViewFallback />}>
      {content ?? <NotFoundView onBack={() => props.setView('workspaces')} />}
    </Suspense>
  )
}

function NotFoundView({ onBack }: { onBack: () => void }) {
  return <section className="mx-auto max-w-xl rounded-xl border border-[#dedce8] bg-white p-8 text-center shadow-sm"><div className="ib-kicker">404 · Not found</div><h1 className="mt-2 text-2xl font-semibold text-[#1a1b22]">This InfraBinder view is not available</h1><p className="mt-3 text-sm leading-6 text-[#696878]">The shared link may be outdated, or the object may have been removed. Your local workspace data was not changed.</p><button type="button" className="mt-6 rounded-lg bg-[#4f46e5] px-4 py-2 text-sm font-semibold text-white" onClick={onBack}>Open workspaces</button></section>
}

function LoadingViewFallback() {
  return (
    <section className="ib-loading-view" aria-label="Loading view" aria-busy="true">
      <div className="border-b border-[#dedce8] px-4 py-5 sm:px-5">
        <div className="ib-skeleton h-2.5 w-28" />
        <div className="ib-skeleton mt-3 h-7 w-52" />
        <div className="ib-skeleton mt-3 h-3 w-full max-w-xl" />
      </div>
      <div className="grid gap-3 bg-[#fbfaff] p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-4">
        {[0, 1, 2, 3].map((item) => (
          <div key={item} className="rounded-md border border-[#dedce8] bg-white p-4">
            <div className="ib-skeleton h-3 w-20" />
            <div className="ib-skeleton mt-4 h-7 w-12" />
          </div>
        ))}
      </div>
    </section>
  )
}
