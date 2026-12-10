import { type AppSettings, type ReviewDefaultKey } from '../../lib/settings'
import { ReviewDefaultInput, SettingsSection } from './SettingsPrimitives'

export function SettingsAdvancedTab({
  settings,
  onReviewDefaultChange,
}: {
  settings: AppSettings
  onReviewDefaultChange: (key: ReviewDefaultKey, days: number) => void
}) {
  return (
    <>
      <SettingsSection title="Security Guardrails" description="InfraBinder keeps scope and secret handling explicit.">
        <div className="grid gap-2 md:grid-cols-2">
          {[
            'Do not store passwords, secrets, API keys or tokens.',
            'Secret-like import fields and values are rejected.',
            'Search, relations and exports stay workspace-scoped.',
            'Exports are local files and may contain customer data.',
            'Use an external password manager for credentials.',
            'Starter data is fictitious and safe for onboarding.',
          ].map((item) => <div key={item} className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm leading-6 text-slate-700">{item}</div>)}
        </div>
      </SettingsSection>

      <SettingsSection title="Review Defaults" description="Default review intervals for new local documentation habits. Stored in this browser.">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
          <ReviewDefaultInput label="Assets" value={settings.reviewDefaults.assets} onChange={(days) => onReviewDefaultChange('assets', days)} />
          <ReviewDefaultInput label="Services" value={settings.reviewDefaults.services} onChange={(days) => onReviewDefaultChange('services', days)} />
          <ReviewDefaultInput label="Procedures" value={settings.reviewDefaults.procedures} onChange={(days) => onReviewDefaultChange('procedures', days)} />
          <ReviewDefaultInput label="Sites / locations" value={settings.reviewDefaults.sitesLocations} onChange={(days) => onReviewDefaultChange('sitesLocations', days)} />
          <ReviewDefaultInput label="Known issues" value={settings.reviewDefaults.knownIssues} onChange={(days) => onReviewDefaultChange('knownIssues', days)} />
          <ReviewDefaultInput label="Vendors" value={settings.reviewDefaults.vendors} onChange={(days) => onReviewDefaultChange('vendors', days)} />
          <ReviewDefaultInput label="Licenses" value={settings.reviewDefaults.licenses} onChange={(days) => onReviewDefaultChange('licenses', days)} />
          <ReviewDefaultInput label="Contracts" value={settings.reviewDefaults.contracts} onChange={(days) => onReviewDefaultChange('contracts', days)} />
          <ReviewDefaultInput label="Network objects" value={settings.reviewDefaults.networkObjects} onChange={(days) => onReviewDefaultChange('networkObjects', days)} />
        </div>
      </SettingsSection>
    </>
  )
}
