import { AppViewRouter } from './AppViewRouter'
import type { AppViewRouterProps } from './appViewRouterTypes'
import type { ViewId } from '../types/appContracts'
import type { ObjectFocus } from '../lib/objectFocus'

export function AppMainContent({
  setObjectFocus,
  setTransientStatus,
  ...routerProps
}: Omit<AppViewRouterProps, 'onOpenObjectFocus'> & {
  setObjectFocus: (focus: ObjectFocus) => void
  setTransientStatus: (message: string) => void
}) {
  const openObjectFocus = (focus: ObjectFocus, nextView?: ViewId) => {
    setObjectFocus(focus)
    routerProps.setView(nextView ?? 'search')
    setTransientStatus(`${focus.objectType} opened`)
  }

  return <AppViewRouter {...routerProps} onOpenObjectFocus={openObjectFocus} />
}
