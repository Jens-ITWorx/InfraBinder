import { useId } from 'react'

export function InfraBinderLogo({ size = 'default' }: { size?: 'default' | 'large' }) {
  const uid = useId().replace(/:/g, '')
  const bgId = `ib-bg-${uid}`
  const copperId = `ib-cu-${uid}`
  const pageId = `ib-pg-${uid}`

  return (
    <span className={`ib-brand-mark ${size === 'large' ? 'ib-brand-mark-large' : ''}`} aria-hidden="true">
      <svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" className="h-full w-full">
        <defs>
          <linearGradient id={bgId} x1="4" y1="4" x2="60" y2="60" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#20252f" />
            <stop offset="100%" stopColor="#0f1116" />
          </linearGradient>
          <linearGradient id={copperId} x1="10" y1="16" x2="52" y2="48" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#efc798" />
            <stop offset="55%" stopColor="#c8925a" />
            <stop offset="100%" stopColor="#9d6b3b" />
          </linearGradient>
          <linearGradient id={pageId} x1="16" y1="12" x2="16" y2="52" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#222833" />
            <stop offset="100%" stopColor="#141820" />
          </linearGradient>
        </defs>

        <rect x="2" y="2" width="60" height="60" rx="12" fill={`url(#${bgId})`} stroke="#343b47" strokeWidth="1.5" />
        <path d="M14 3.25h36" stroke="#ffffff" strokeOpacity="0.18" strokeWidth="1.1" strokeLinecap="round" />

        {/* Right-edge copper index tab */}
        <path d="M49.5 19.5h2.25a2 2 0 0 1 2 2v7.5a2 2 0 0 1-2 2h-2.25v-11.5z" fill={`url(#${copperId})`} />

        {/* Dossier cover */}
        <rect x="16.5" y="12.5" width="33.5" height="39" rx="3.75" fill={`url(#${pageId})`} stroke="#3e4654" strokeWidth="1.35" />
        <line x1="22.25" y1="13.5" x2="22.25" y2="50.5" stroke="#2f3642" strokeWidth="1" />
        <path d="M43.5 12.5h2.75a3.75 3.75 0 0 1 3.75 3.75V19" stroke="#c8925a" strokeWidth="1.4" strokeLinecap="round" />

        {/* Binder rings */}
        <circle cx="19" cy="21" r="1.9" fill="#0d0f13" stroke="#444c5b" strokeWidth="0.7" />
        <circle cx="19" cy="32" r="1.9" fill="#0d0f13" stroke="#444c5b" strokeWidth="0.7" />
        <circle cx="19" cy="43" r="1.9" fill="#0d0f13" stroke="#444c5b" strokeWidth="0.7" />

        <rect x="10" y="19.25" width="9.75" height="3.5" rx="1.75" fill={`url(#${copperId})`} />
        <rect x="10" y="30.25" width="9.75" height="3.5" rx="1.75" fill={`url(#${copperId})`} />
        <rect x="10" y="41.25" width="9.75" height="3.5" rx="1.75" fill={`url(#${copperId})`} />

        {/* Infrastructure topology */}
        <path d="M28 22.5h15.5" stroke={`url(#${copperId})`} strokeWidth="2.6" strokeLinecap="round" />
        <path d="M28 32h8.25l5.75 9" stroke="#8fd2dc" strokeOpacity="0.82" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M28 41h7" stroke="#c8925a" strokeOpacity="0.72" strokeWidth="2.3" strokeLinecap="round" />

        <circle cx="28" cy="22.5" r="2.1" fill="#f0c89a" />
        <circle cx="28" cy="32" r="2.1" fill="#c8925a" />

        {/* Live cyan signal node */}
        <circle cx="42" cy="41" r="5.5" fill="#5fb7c4" fillOpacity="0.22" />
        <circle cx="42" cy="41" r="3.1" fill="#5fb7c4" />
        <circle cx="42" cy="41" r="1.25" fill="#e1f9fc" />
      </svg>
    </span>
  )
}
