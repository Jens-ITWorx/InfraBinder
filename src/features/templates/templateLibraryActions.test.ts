import { describe, expect, it, vi } from 'vitest'
import { createSeedData } from '../../lib/repositorySeed'
import type { TemplateActionOptions } from './templateActionTypes'
import { buildTemplateLibraryActions } from './templateLibraryActions'

const state = createSeedData()

function library() {
  const requestConfirm = vi.fn()
  const actions = buildTemplateLibraryActions({ state, activeWorkspace: state.workspaces[0], requestConfirm, setTransientStatus: vi.fn() } as unknown as TemplateActionOptions)
  return { actions, requestConfirm }
}

describe('template import', () => {
  it('hands the reason back to the dialog, so the pasted text is kept', () => {
    const { actions, requestConfirm } = library()
    expect(() => actions.importTemplates({ nothing: true })).toThrow('does not contain templates')
    expect(() => actions.importTemplates({ templates: [{ id: 'broken' }] })).toThrow('None of these templates can be imported: 1 rejected')
    expect(() => actions.importTemplates({ templates: [state.templates[0]] })).toThrow('1 already in the library')
    expect(requestConfirm).not.toHaveBeenCalled()
  })

  it('asks before it adds usable templates', () => {
    const { actions, requestConfirm } = library()
    actions.importTemplates({ templates: [{ ...state.templates[0], id: 'tpl-new', isBuiltIn: false }] })
    expect(requestConfirm).toHaveBeenCalledOnce()
  })
})
