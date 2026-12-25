import { Database, Download } from 'lucide-react'
import { SettingsSection } from './SettingsPrimitives'
import { allowSameFileAgain } from '../../lib/browserFiles'

export function EncryptedBackupsPanel({
  encryptedPassphrase,
  encryptedPassphraseConfirm,
  encryptedImportText,
  encryptedImportPassphrase,
  encryptedError,
  onEncryptedPassphraseChange,
  onEncryptedPassphraseConfirmChange,
  onEncryptedImportTextChange,
  onEncryptedImportPassphraseChange,
  onLoadEncryptedImportFile,
  onDownloadEncryptedBackup,
  onPrepareEncryptedImport,
}: {
  encryptedPassphrase: string
  encryptedPassphraseConfirm: string
  encryptedImportText: string
  encryptedImportPassphrase: string
  encryptedError: string
  onEncryptedPassphraseChange: (value: string) => void
  onEncryptedPassphraseConfirmChange: (value: string) => void
  onEncryptedImportTextChange: (value: string) => void
  onEncryptedImportPassphraseChange: (value: string) => void
  onLoadEncryptedImportFile: (file: File | undefined) => void
  onDownloadEncryptedBackup: () => void
  onPrepareEncryptedImport: () => void
}) {
  return (
    <SettingsSection title="Encrypted Backups" description="Encrypt all local InfraBinder JSON data before download. Passphrases cannot be recovered.">
      <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-900">
        Store the passphrase safely. Decrypted backups may contain customer documentation and should still be handled as sensitive local files.
      </div>
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">Export passphrase</span>
          <input className="input" type="password" autoComplete="new-password" value={encryptedPassphrase} onChange={(event) => onEncryptedPassphraseChange(event.target.value)} />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">Confirm passphrase</span>
          <input className="input" type="password" autoComplete="new-password" value={encryptedPassphraseConfirm} onChange={(event) => onEncryptedPassphraseConfirmChange(event.target.value)} />
        </label>
      </div>
      <button data-testid="download-encrypted-backup" className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-3 py-2 text-sm font-medium text-white disabled:opacity-40" disabled={!encryptedPassphrase || !encryptedPassphraseConfirm} onClick={onDownloadEncryptedBackup}><Download size={15} /> Export encrypted backup</button>
      <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-3">
        <div className="text-sm font-semibold text-slate-900">Import encrypted backup</div>
        <p className="mt-1 text-xs leading-5 text-slate-600">Decrypt locally, then review the normal import preview before merge, single-workspace import or replace.</p>
        <input className="mt-3 block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-900 file:px-3 file:py-2 file:text-xs file:font-medium file:text-white" type="file" onClick={allowSameFileAgain} accept="application/json,.json,.enc" onChange={(event) => onLoadEncryptedImportFile(event.target.files?.[0])} />
        <textarea className="input mt-3 min-h-24 font-mono text-xs" value={encryptedImportText} onChange={(event) => onEncryptedImportTextChange(event.target.value)} placeholder="{ &quot;meta&quot;: { &quot;encrypted&quot;: true }, &quot;ciphertext&quot;: ... }" />
        <input className="input mt-3" type="password" autoComplete="current-password" value={encryptedImportPassphrase} onChange={(event) => onEncryptedImportPassphraseChange(event.target.value)} placeholder="Encrypted backup passphrase" />
        <button data-testid="preview-encrypted-import" className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium hover:bg-slate-50 disabled:opacity-40" disabled={!encryptedImportText.trim() || !encryptedImportPassphrase} onClick={onPrepareEncryptedImport}><Database size={15} /> Decrypt and preview import</button>
      </div>
      {encryptedError && <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">{encryptedError}</div>}
    </SettingsSection>
  )
}
