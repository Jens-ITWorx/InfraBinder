export function InfraBinderLogo({ size = 'default' }: { size?: 'default' | 'large' }) {
  return (
    <span className={`ib-brand-mark ${size === 'large' ? 'ib-brand-mark-large' : ''}`} aria-hidden="true">
      <img src="/pwa-icon.svg" alt="" />
    </span>
  )
}
