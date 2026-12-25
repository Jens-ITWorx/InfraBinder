import { describe, expect, it, vi } from 'vitest'
import { buildEditorActions } from './editorActions'
import { createSeedData } from '../../lib/repositorySeed'
import type { EditorState } from '../../types/editorContracts'

const options = () => ({
  state: createSeedData(),
  activeWorkspaceId: 'ws-acme',
  captureConversion: null,
  editor: null as EditorState | null,
  persistState: vi.fn(),
  persistWithAudit: vi.fn(),
  persistWithAudits: vi.fn(),
  requestEntityConfirm: vi.fn(),
  setActiveWorkspaceId: vi.fn(),
  setCaptureConversion: vi.fn(),
  setEditor: vi.fn(),
  setTransientStatus: vi.fn(),
  setView: vi.fn(),
})

describe('saving an editor', () => {
  it('keeps what changed in the record while the form was open', () => {
    const base = options()
    const opened = base.state.assets.find((item) => item.workspaceId === 'ws-acme')!
    const state = { ...base.state, assets: base.state.assets.map((item) => item.id === opened.id ? { ...item, ipAddress: '10.9.9.9' } : item) }
    const actions = buildEditorActions({ ...base, state, editor: { type: 'asset', mode: 'edit', item: opened } })

    actions.saveAssetForm({ ...opened, notes: 'Changed in this form' })

    const saved = base.persistWithAudit.mock.calls[0][0].assets.find((item: { id: string }) => item.id === opened.id)
    expect(saved).toMatchObject({ ipAddress: '10.9.9.9', notes: 'Changed in this form' })
  })

  it('leaves an asset in the site where another tab put it meanwhile', () => {
    const base = options()
    const opened = base.state.sites.find((item) => item.workspaceId === 'ws-acme')!
    const arrived = { ...base.state.assets.find((item) => item.workspaceId === 'ws-acme')!, id: 'ast-arrived', siteId: opened.id }
    const state = {
      ...base.state,
      assets: [arrived, ...base.state.assets],
      sites: base.state.sites.map((item) => item.id === opened.id ? { ...item, assetIds: [...(item.assetIds ?? []), arrived.id] } : item),
    }
    const actions = buildEditorActions({ ...base, state, editor: { type: 'site', mode: 'edit', item: opened } })

    actions.saveSiteForm({ ...opened, name: 'Renamed site' })

    const saved = base.persistWithAudit.mock.calls[0][0]
    expect(saved.assets.find((item: { id: string }) => item.id === arrived.id).siteId).toBe(opened.id)
    expect(saved.sites.find((item: { id: string }) => item.id === opened.id).name).toBe('Renamed site')
  })
})

describe('saving in a workspace that is gone', () => {
  it('keeps the editor open and says why, instead of storing a record nobody can reach', () => {
    const base = options()
    const actions = buildEditorActions({ ...base, state: { ...base.state, workspaces: base.state.workspaces.filter((item) => item.id !== 'ws-acme') } })

    actions.saveAssetForm(base.state.assets.find((item) => item.workspaceId === 'ws-acme')!)
    actions.saveProcedureForm(base.state.procedures.find((item) => item.workspaceId === 'ws-acme')!)

    expect(base.persistWithAudit).not.toHaveBeenCalled()
    expect(base.persistWithAudits).not.toHaveBeenCalled()
    expect(base.setEditor).not.toHaveBeenCalled()
    expect(base.setTransientStatus).toHaveBeenCalledWith(expect.stringContaining('no longer in this browser'), expect.any(Number))
  })

  it('still creates a new workspace', () => {
    const base = options()
    const actions = buildEditorActions(base)
    actions.saveWorkspaceForm({ ...base.state.workspaces[0], id: 'ws-new', name: 'New' })
    expect(base.persistWithAudit).toHaveBeenCalledOnce()
  })
})

describe('closing an editor', () => {
  it('forgets the capture note, so the next record saved is not taken for its conversion', () => {
    const base = options()
    const actions = buildEditorActions({ ...base, captureConversion: { captureId: 'capture-1', target: 'knownIssue' } })

    actions.closeEditor()

    expect(base.setEditor).toHaveBeenCalledWith(null)
    expect(base.setCaptureConversion).toHaveBeenCalledWith(null)
  })
})
