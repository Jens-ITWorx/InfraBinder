import { useEffect, useState } from 'react'
import { Download, RefreshCw, WifiOff } from 'lucide-react'
import { registerServiceWorker, type ServiceWorkerStatus } from './registerServiceWorker'

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

export function PwaStatus() {
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [online, setOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine)
  const [workerStatus, setWorkerStatus] = useState<ServiceWorkerStatus>('unsupported')
  const [updateAvailable, setUpdateAvailable] = useState(false)
  const [dismissed, setDismissed] = useState(false)

  useEffect(() => {
    const beforeInstall = (event: Event) => {
      event.preventDefault()
      setInstallPrompt(event as BeforeInstallPromptEvent)
      setDismissed(false)
    }
    const onOnline = () => setOnline(true)
    const onOffline = () => setOnline(false)
    window.addEventListener('beforeinstallprompt', beforeInstall)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    registerServiceWorker({
      onStatus: setWorkerStatus,
      onUpdateAvailable: () => setUpdateAvailable(true),
    })
    return () => {
      window.removeEventListener('beforeinstallprompt', beforeInstall)
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [])

  if (dismissed || (!installPrompt && online && !updateAvailable && workerStatus !== 'offline-ready')) return null

  const install = async () => {
    if (!installPrompt) return
    await installPrompt.prompt()
    await installPrompt.userChoice.catch(() => undefined)
    setInstallPrompt(null)
    setDismissed(true)
  }

  return (
    <div data-testid="pwa-status" className="fixed bottom-20 right-4 z-[55] max-w-[min(26rem,calc(100vw-2rem))] rounded-md border border-slate-200 bg-white p-3 text-sm text-slate-700 shadow-xl lg:bottom-[calc(var(--ib-statusbar-height)+0.75rem)]">
      <div className="flex items-start gap-3">
        {!online ? <WifiOff className="mt-0.5 shrink-0 text-amber-600" size={18} /> : updateAvailable ? <RefreshCw className="mt-0.5 shrink-0 text-indigo-600" size={18} /> : <Download className="mt-0.5 shrink-0 text-indigo-600" size={18} />}
        <div className="min-w-0">
          <div className="font-semibold text-slate-950">{!online ? 'Offline shell active' : updateAvailable ? 'Update available' : installPrompt ? 'Install InfraBinder' : 'Offline shell ready'}</div>
          <div className="mt-1 leading-5">
            {!online
              ? 'Cached app shell is available. Browser-local data remains on this device.'
              : updateAvailable
                ? 'Refresh when convenient to use the newest local app shell.'
                : installPrompt
                  ? 'Install this local-first app for quicker LAN/VPN access.'
                  : 'The app shell is cached for local-first use.'}
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {installPrompt && <button type="button" className="rounded-lg bg-indigo-700 px-3 py-1.5 text-xs font-semibold text-white" onClick={() => void install()}>Install</button>}
            {updateAvailable && <button type="button" className="rounded-lg bg-indigo-700 px-3 py-1.5 text-xs font-semibold text-white" onClick={() => window.location.reload()}>Refresh</button>}
            <button type="button" className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50" onClick={() => setDismissed(true)}>Dismiss</button>
          </div>
        </div>
      </div>
    </div>
  )
}
