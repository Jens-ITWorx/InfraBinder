import type { PackExport } from '../../types'
import { EmptyState } from '../../components/panels/EmptyState'
import { PackExportRecordCard } from './DocumentationPackCard'
import { DocumentationPanelHeader } from './DocumentationCenterPanelSections'

export function GeneratedPacksPanel({
  packExports,
  onArchivePack,
}: {
  packExports: PackExport[]
  onArchivePack: (packExport: PackExport) => void
}) {
  return (
    <section className="min-w-0 rounded-lg border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <DocumentationPanelHeader title="Generated packs" description="Pack records store metadata and filenames. ZIP blobs are downloaded, not persisted." badge={`${packExports.length} records`} tone="indigo" />
      <div className="space-y-3">
        {packExports.map((packExport) => (
          <PackExportRecordCard key={packExport.id} packExport={packExport} onArchivePack={onArchivePack} />
        ))}
        {!packExports.length && <EmptyState text="No pack history yet. Generate a ZIP from Pack Builder to record its filenames and scope here." />}
      </div>
    </section>
  )
}
