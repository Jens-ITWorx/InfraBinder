import { createContext } from 'react'
import {
  BookOpen, BriefcaseBusiness, Building2, Clipboard, FileText, Inbox, KeyRound, Layers, MapPin, Network,
  Paperclip, Rows3, ScrollText, Server, ShieldAlert, Terminal, User, type LucideIcon,
} from 'lucide-react'
import type { ViewId } from '../../types/appContracts'
import type { SearchResult } from '../../lib/workspaceTypes'

/**
 * Colour families. Each names what a record is about, never how urgent it is:
 * amber and red stay reserved for findings. Values live in tokens.css.
 */
export type Domain = 'core' | 'place' | 'asset' | 'network' | 'service' | 'knowledge' | 'people'

const viewDomains: Partial<Record<ViewId, Domain>> = {
  assets: 'asset',
  sites: 'place',
  network: 'network',
  services: 'service',
  users: 'people',
  'vendors-renewals': 'people',
  procedures: 'knowledge',
  'known-issues': 'knowledge',
  'documentation-center': 'knowledge',
  'doc-generator': 'knowledge',
  'pack-builder': 'knowledge',
  'global-templates': 'knowledge',
}

export const domainForView = (view: ViewId): Domain => viewDomains[view] ?? 'core'

export type RecordType = SearchResult['type'] | 'Workspace'

export const recordIdentity: Record<RecordType, { domain: Domain; icon: LucideIcon }> = {
  Asset: { domain: 'asset', icon: Server },
  Site: { domain: 'place', icon: Building2 },
  Location: { domain: 'place', icon: MapPin },
  Network: { domain: 'network', icon: Network },
  Rack: { domain: 'network', icon: Rows3 },
  Service: { domain: 'service', icon: Layers },
  Procedure: { domain: 'knowledge', icon: Clipboard },
  'Command Snippet': { domain: 'knowledge', icon: Terminal },
  'Known Issue': { domain: 'knowledge', icon: ShieldAlert },
  Document: { domain: 'knowledge', icon: FileText },
  User: { domain: 'people', icon: User },
  Vendor: { domain: 'people', icon: BriefcaseBusiness },
  License: { domain: 'people', icon: KeyRound },
  Contract: { domain: 'people', icon: ScrollText },
  'Capture Note': { domain: 'core', icon: Inbox },
  Attachment: { domain: 'core', icon: Paperclip },
  Workspace: { domain: 'core', icon: BookOpen },
}

/** The icon and colour family of the open page, so its header matches the navigation. */
export const PageIdentity = createContext<{ domain: Domain; icon: LucideIcon } | null>(null)
