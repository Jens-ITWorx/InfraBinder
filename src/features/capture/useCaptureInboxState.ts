import { useState } from 'react'
import type { CaptureNote, CaptureStatus, Workspace } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import { buildCaptureTriageBoard, isActiveCaptureStatus } from '../../lib/capture'
import type { ObjectFocus } from '../../lib/objectFocus'
import { useObjectFocus } from '../shared/useObjectFocus'

export function useCaptureInboxState({
  workspace,
  data,
  notes,
  objectFocus,
}: {
  workspace: Workspace
  data: LocalFirstData
  notes: CaptureNote[]
  objectFocus?: ObjectFocus
}) {
  const [draft, setDraft] = useState('')
  const [statusFilter, setStatusFilter] = useState<CaptureStatus | 'active' | 'all'>('active')
  const [typeFilter, setTypeFilter] = useState<CaptureNote['captureType'] | 'all'>('all')
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [bulkPanelOpen, setBulkPanelOpen] = useState(false)
  const [bulkTagId, setBulkTagId] = useState('')
  const [bulkObjectId, setBulkObjectId] = useState('')
  useObjectFocus(objectFocus, notes, (id) => {
    // A processed capture is hidden by the default filter, and then there is nothing to scroll to.
    setStatusFilter(notes.some((note) => note.id === id && isActiveCaptureStatus(note.status)) ? 'active' : 'all')
    setTypeFilter('all')
    requestAnimationFrame(() => document.getElementById(`capture-${id}`)?.scrollIntoView({ block: 'center' }))
  })
  const board = buildCaptureTriageBoard(notes, workspace.id)
  const filtered = notes.filter((note) =>
    (statusFilter === 'all' || (statusFilter === 'active' ? isActiveCaptureStatus(note.status) : note.status === statusFilter))
    && (typeFilter === 'all' || note.captureType === typeFilter),
  )
  const visibleIds = filtered.map((note) => note.id)
  const visibleSelected = visibleIds.filter((id) => selectedIds.includes(id))
  const allVisibleSelected = Boolean(visibleIds.length) && visibleIds.every((id) => selectedIds.includes(id))
  const bulkObjectOptions = [
    ...data.services.filter((service) => service.workspaceId === workspace.id && !service.archivedAt).map((service) => ({ id: service.id, label: `${service.name} - Service` })),
    ...data.locations.filter((location) => location.workspaceId === workspace.id && !location.archivedAt).map((location) => ({ id: location.id, label: `${location.name} - Location` })),
  ]
  const workspaceTags = data.tags.filter((tag) => tag.workspaceId === workspace.id && !tag.archivedAt)
  const toggleSelected = (id: string) => setSelectedIds((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id])

  return {
    draft,
    setDraft,
    statusFilter,
    setStatusFilter,
    typeFilter,
    setTypeFilter,
    selectedIds,
    setSelectedIds,
    bulkPanelOpen,
    setBulkPanelOpen,
    bulkTagId,
    setBulkTagId,
    bulkObjectId,
    setBulkObjectId,
    board,
    filtered,
    visibleIds,
    visibleSelected,
    allVisibleSelected,
    bulkObjectOptions,
    workspaceTags,
    toggleSelected,
  }
}
