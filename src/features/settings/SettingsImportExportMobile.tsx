import type { ImportExportMobileSection } from './settingsImportExportTypes'

export function ImportExportMobileTabs({
  mobileSection,
  onSectionChange,
}: {
  mobileSection: ImportExportMobileSection
  onSectionChange: (section: ImportExportMobileSection) => void
}) {
  return (
    <div className="mb-4 grid grid-cols-3 gap-2 md:hidden">
      {[
        ['export', 'Export'],
        ['import', 'Import'],
        ['preview', 'Preview'],
      ].map(([id, label]) => (
        <button
          key={id}
          type="button"
          className={`min-w-0 rounded-lg border px-2 py-2 text-sm font-semibold ${mobileSection === id ? 'border-indigo-200 bg-indigo-700 text-white' : 'border-slate-200 bg-white text-slate-700'}`}
          onClick={() => onSectionChange(id as ImportExportMobileSection)}
          aria-pressed={mobileSection === id}
        >
          {label}
        </button>
      ))}
    </div>
  )
}
