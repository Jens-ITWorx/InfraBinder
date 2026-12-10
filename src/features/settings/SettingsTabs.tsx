export type SettingsTab = 'overview' | 'safety' | 'import' | 'templates' | 'advanced'

const settingsTabs: { id: SettingsTab; label: string; description: string }[] = [
  { id: 'overview', label: 'Overview', description: 'Storage, health and attachments' },
  { id: 'safety', label: 'Backup & safety', description: 'Backups, reports and encryption' },
  { id: 'import', label: 'Import / export', description: 'JSON import, snapshots and integrity' },
  { id: 'templates', label: 'Templates & tags', description: 'Reusable structure and saved filters' },
  { id: 'advanced', label: 'Advanced', description: 'Guardrails and review defaults' },
]

export function SettingsTabs({ active, onChange }: { active: SettingsTab; onChange: (tab: SettingsTab) => void }) {
  return (
    <nav className="ib-card overflow-hidden p-2 xl:sticky xl:top-4" aria-label="Settings sections">
      <div className="mb-2 hidden border-b border-[#eceaf2] px-2 pb-3 xl:block">
        <span className="ib-kicker">Workspace settings</span>
        <p className="mt-1 text-xs leading-5 text-[#696878]">Local platform preferences and safety controls.</p>
      </div>
      <div className="ib-settings-tabs flex snap-x gap-2 overflow-x-auto pb-2 xl:block xl:space-y-1 xl:overflow-visible xl:pb-0">
        {settingsTabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={`min-w-[9.5rem] shrink-0 snap-start rounded-md px-3 py-2 text-left text-sm transition xl:block xl:w-full xl:min-w-0 ${active === tab.id ? 'bg-[#4f46e5] text-white shadow-sm' : 'text-[#696878] hover:bg-[#f4f2fd] hover:text-[#1a1b22]'}`}
            onClick={() => onChange(tab.id)}
            aria-pressed={active === tab.id}
            aria-label={tab.label}
            data-testid={`settings-tab-${tab.id}`}
          >
            <span className="block truncate font-semibold">{tab.label}</span>
            <span className={`mt-0.5 block text-xs ${active === tab.id ? 'text-indigo-100' : 'text-slate-500'}`}>{tab.description}</span>
          </button>
        ))}
      </div>
    </nav>
  )
}
