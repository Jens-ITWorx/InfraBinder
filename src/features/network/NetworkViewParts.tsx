import { Cable, ChevronDown, Layers3, ListChecks, Network, Radio } from 'lucide-react'
import type { NetworkTab } from './networkViewConfig'
import './network.css'

const groupIcons = {
  Overview: Layers3,
  Addressing: Network,
  Physical: Cable,
  'Wireless & Edge': Radio,
  Issues: ListChecks,
}

export function NetworkTabBar({ tabs, activeTab, onChange }: { tabs: NetworkTab[]; activeTab: string; onChange: (tabId: string) => void }) {
  const groups = Array.from(new Set(tabs.map((tab) => tab.group)))
  return (
    <nav aria-label="Network sections" className="mb-4">
      <label className="network-section-picker md:hidden">
        <span>Network section</span>
        <select value={activeTab} onChange={(event) => onChange(event.target.value)}>
          {groups.map((group) => <optgroup key={group} label={group}>{tabs.filter((tab) => tab.group === group).map((tab) => <option key={tab.id} value={tab.id}>{tab.label}</option>)}</optgroup>)}
        </select>
        <ChevronDown size={16} aria-hidden="true" />
      </label>
      <div className="network-sections hidden md:grid">
        {groups.map((group) => {
          const Icon = groupIcons[group]
          return (
            <div className="network-section-group" key={group}>
              <div className="network-group-heading"><Icon size={15} aria-hidden="true" />{group}</div>
              <div className="flex flex-wrap gap-1">
                {tabs.filter((tab) => tab.group === group).map((tab) => (
                  <button key={tab.id} type="button" aria-current={activeTab === tab.id ? 'page' : undefined} className="network-section-button" onClick={() => onChange(tab.id)}>
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
          )
        })}
      </div>
    </nav>
  )
}
