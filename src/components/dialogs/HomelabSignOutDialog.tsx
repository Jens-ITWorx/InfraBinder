import { useState } from 'react'
import { downloadTextFile } from '../../lib/browserFiles'
import { ModalFrame } from './ModalFrame'

type Props = { edits: number | null; onCancel: () => void; onConfirm: () => void }

export function HomelabSignOutDialog({ edits, onCancel, onConfirm }: Props) {
  const [error, setError] = useState('')
  const download = async () => {
    try {
      const { exportRestrictedWorkspace } = await import('../../lib/restrictedWorkspace')
      downloadTextFile('homelab-workspace-export.json', JSON.stringify(await exportRestrictedWorkspace(), null, 2), 'application/json;charset=utf-8')
      onConfirm()
    } catch {
      setError('The backup could not be made, so you are still signed in.')
    }
  }
  return (
    <ModalFrame labelledBy="homelab-sign-out-title" testId="homelab-sign-out-dialog" onCancel={onCancel}>
      <h2 id="homelab-sign-out-title" className="text-lg font-semibold text-slate-950">Keep your Homelab changes?</h2>
      <p className="mt-2 text-sm leading-6 text-slate-700">Signing out removes the Homelab workspace from this browser. {describeEdits(edits)}</p>
      {error && <p role="alert" className="mt-3 text-sm text-rose-700">{error}</p>}
      <div className="mt-5 flex flex-col gap-2">
        <button type="button" className="ib-primary-button min-h-11 px-4 py-2" onClick={() => void download()}>Download a backup and sign out</button>
        <button type="button" className="ib-secondary-button min-h-11 px-4 py-2 text-rose-700" onClick={onConfirm}>Sign out and lose the changes</button>
        <button type="button" className="ib-secondary-button min-h-11 px-4 py-2" onClick={onCancel}>Stay signed in</button>
      </div>
    </ModalFrame>
  )
}

function describeEdits(edits: number | null) {
  if (edits === null) return 'InfraBinder could not check whether you changed records here that are not on the gateway. Such changes would be lost.'
  return edits === 1
    ? '1 record that you changed here is not on the gateway and would be lost.'
    : `${edits} records that you changed here are not on the gateway and would be lost.`
}
