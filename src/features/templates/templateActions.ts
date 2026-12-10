import { buildTemplateApplicationActions } from './templateApplicationActions'
import { buildTemplateLibraryActions } from './templateLibraryActions'
import type { TemplateActionOptions } from './templateActionTypes'

export function buildTemplateActions(options: TemplateActionOptions) {
  return {
    ...buildTemplateLibraryActions(options),
    ...buildTemplateApplicationActions(options),
  }
}
