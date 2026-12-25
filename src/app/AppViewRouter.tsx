import { Suspense } from 'react'
import type { AppViewRouterProps } from './appViewRouterTypes'
import { renderEntityView, renderWorkspaceToolView } from './AppViewRouteGroups'

export function AppViewRouter(props: AppViewRouterProps) {
  const content = renderWorkspaceToolView(props) ?? renderEntityView(props)

  return (
    <Suspense fallback={<LoadingViewFallback view={props.view} />}>
      {content ?? <NotFoundView onBack={() => props.setView('workspaces')} />}
    </Suspense>
  )
}

function NotFoundView({ onBack }: { onBack: () => void }) {
  return <section className="mx-auto max-w-xl rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm"><div className="ib-kicker">404 · Not found</div><h1 className="mt-2 text-2xl font-semibold text-slate-950">This InfraBinder view is not available</h1><p className="mt-3 text-sm leading-6 text-slate-600">The shared link may be outdated, or the object may have been removed. Your local workspace data was not changed.</p><button type="button" className="mt-6 rounded-lg bg-indigo-500 px-4 py-2 text-sm font-semibold text-white" onClick={onBack}>Open workspaces</button></section>
}

const SPLIT_VIEWS = new Set(['assets', 'services', 'procedures', 'known-issues', 'sites', 'network', 'users', 'capture-inbox'])

/** A skeleton in the shape of the view that is loading, so nothing jumps when it arrives. */
function LoadingViewFallback({ view }: { view: string }) {
  const shape = view === 'dashboard' ? 'map' : SPLIT_VIEWS.has(view) ? 'split' : 'page'
  return (
    <section className="ib-loading-view" aria-label="Loading view" aria-busy="true" data-shape={shape}>
      <div className="pb-5">
        <div className="ib-skeleton h-8 w-60" />
      </div>
      {shape === 'map' && (
        <div className="ib-skeleton-frame">
          <div className="ib-skeleton h-3 w-40" />
          <div className="mt-5 grid grid-cols-6 gap-6">
            {[0, 1, 2, 3, 4, 5].map((item) => <div key={item} className="ib-skeleton h-[4.6rem]" />)}
          </div>
          <div className="mt-7 grid grid-cols-6 gap-6">
            <div className="col-span-3 space-y-2"><div className="ib-skeleton h-3 w-3/4" /><div className="ib-skeleton h-3 w-1/2" /></div>
            {[0, 1, 2].map((item) => <div key={item} className="ib-skeleton h-[4.6rem]" />)}
          </div>
        </div>
      )}
      {shape === 'split' && (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
          <div className="ib-skeleton-frame space-y-3">
            <div className="ib-skeleton h-9 w-full" />
            {[0, 1, 2, 3, 4, 5].map((item) => <div key={item} className="ib-skeleton h-10 w-full" />)}
          </div>
          <div className="ib-skeleton-frame space-y-3">
            <div className="ib-skeleton h-6 w-48" />
            <div className="ib-skeleton h-3 w-72" />
            <div className="ib-skeleton mt-6 h-28 w-full" />
          </div>
        </div>
      )}
      {shape === 'page' && (
        <div className="ib-skeleton-frame space-y-3">
          <div className="ib-skeleton h-3 w-44" />
          {[0, 1, 2, 3].map((item) => <div key={item} className="ib-skeleton h-12 w-full" />)}
        </div>
      )}
    </section>
  )
}
