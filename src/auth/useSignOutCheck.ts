import { useState } from 'react'
import { currentBrowserStorageScope } from '../lib/browserStorageScope'
import { useAuth } from './useAuth'

/** `edits` is null when they could not be counted. */
type PendingSignOut = { edits: number | null; leave: () => void }

/** Homelab records leave this browser at sign-out, so edits that exist only here are named first. */
export function useSignOutCheck() {
  const { canAccessHomelab } = useAuth()
  const [pending, setPending] = useState<PendingSignOut | null>(null)

  const requestSignOut = async (leave: () => void) => {
    if (!canAccessHomelab) return leave()
    const edits = await import('../lib/restrictedWorkspace')
      .then((module) => module.countRestrictedEdits(currentBrowserStorageScope()))
      .catch(() => null)
    if (edits === 0) leave()
    else setPending({ edits, leave })
  }

  return { pending, requestSignOut, cancelSignOut: () => setPending(null) }
}
