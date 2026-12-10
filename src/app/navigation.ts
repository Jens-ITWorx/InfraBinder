import {
  AlertTriangle,
  Archive,
  BookOpen,
  BriefcaseBusiness,
  Clipboard,
  Database,
  FileArchive,
  FileText,
  Sparkles,
  FolderClock,
  Inbox,
  Laptop,
  LayoutDashboard,
  MapPin,
  Network,
  Server,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  Users,
  type LucideIcon,
} from 'lucide-react'
import type { ViewId } from '../types/appContracts'

export type NavigationItem = {
  id: ViewId
  label: string
  icon: LucideIcon
  global?: true
}

export type NavigationGroup = {
  label: string
  items: NavigationItem[]
}

export const navGroups: NavigationGroup[] = [
  {
    label: 'Main',
    items: [
      { id: 'workspaces', label: 'Workspaces', icon: BriefcaseBusiness, global: true },
      { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
      { id: 'search', label: 'Workspace search', icon: Search },
      { id: 'field-mode', label: 'Field Mode', icon: Laptop },
    ],
  },
  {
    label: 'Infrastructure',
    items: [
      { id: 'assets', label: 'Assets', icon: Laptop },
      { id: 'sites', label: 'Sites & Locations', icon: MapPin },
      { id: 'network', label: 'Network', icon: Network },
      { id: 'services', label: 'Services', icon: Server },
    ],
  },
  {
    label: 'Knowledge',
    items: [
      { id: 'users', label: 'People & Access', icon: Users },
      { id: 'procedures', label: 'Procedures', icon: Clipboard },
      { id: 'known-issues', label: 'Known Issues', icon: ShieldAlert },
      { id: 'vendors-renewals', label: 'Vendors & Renewals', icon: BriefcaseBusiness },
    ],
  },
  {
    label: 'Documents',
    items: [
      { id: 'documentation-center', label: 'All Documents', icon: FolderClock },
      { id: 'doc-generator', label: 'Create Document', icon: FileText },
      { id: 'capture-inbox', label: 'Capture Inbox', icon: Inbox, global: true },
      { id: 'missing-info', label: 'Review Queue', icon: AlertTriangle },
    ],
  },
  {
    label: 'Tools & Settings',
    items: [
      { id: 'assistant', label: 'Assistant', icon: Sparkles },
      { id: 'pack-builder', label: 'Documentation Packs', icon: FileArchive },
      { id: 'global-templates', label: 'Templates', icon: BookOpen, global: true },
      { id: 'archive-center', label: 'Archived Items', icon: Archive, global: true },
      { id: 'settings', label: 'Settings', icon: SlidersHorizontal, global: true },
      { id: 'import-export', label: 'Import / Export', icon: Database, global: true },
    ],
  },
]

export const mobileNavItems: NavigationItem[] = [
  { id: 'workspaces', label: 'Home', icon: BriefcaseBusiness, global: true },
  { id: 'field-mode', label: 'Field', icon: Laptop },
  { id: 'doc-generator', label: 'Docs', icon: FileText },
  { id: 'missing-info', label: 'More', icon: AlertTriangle },
]
