import { useEffect, useState } from 'react'
import { DocumentGeneratorContext } from '../components/documentGenerator'
import { documentTypeForScope, type DocumentTarget } from '../lib/documentScopes'
import type { Template } from '../types'
import { AppViewRouter } from './AppViewRouter'
import type { AppViewRouterProps } from './appViewRouterTypes'
import type { ViewId } from '../types/appContracts'
import type { ObjectFocus } from '../lib/objectFocus'

export function AppMainContent({
  setObjectFocus,
  setTransientStatus,
  ...routerProps
}: Omit<AppViewRouterProps, 'onOpenObjectFocus' | 'generatorTarget' | 'packTemplateId' | 'onOpenTemplate'> & {
  setObjectFocus: (focus: ObjectFocus) => void
  setTransientStatus: (message: string) => void
}) {
  const openObjectFocus = (focus: ObjectFocus, nextView?: ViewId) => {
    setObjectFocus(focus)
    routerProps.setView(nextView ?? 'search')
    setTransientStatus(`${focus.objectType} opened`)
  }

  const [generatorTarget, setGeneratorTarget] = useState<DocumentTarget>()
  const [packTemplateId, setPackTemplateId] = useState<string>()
  const { view } = routerProps
  useEffect(() => {
    // Opening these tools from the menu later starts without the earlier choice.
    if (view !== 'doc-generator') setGeneratorTarget(undefined)
    if (view !== 'pack-builder') setPackTemplateId(undefined)
  }, [view])
  const generateDocument = (target: DocumentTarget) => {
    setGeneratorTarget(target)
    routerProps.setView('doc-generator')
  }

  const openTemplate = (template: Template) => {
    if (template.templateType === 'markdown_document') {
      generateDocument({ ...documentTypeForScope(template.content.markdownDocument?.supportedScopes[0] ?? 'asset'), templateId: template.id })
      return
    }
    setPackTemplateId(template.id)
    routerProps.setView('pack-builder')
  }

  return (
    <DocumentGeneratorContext value={generateDocument}>
      <AppViewRouter {...routerProps} onOpenObjectFocus={openObjectFocus} generatorTarget={generatorTarget} packTemplateId={packTemplateId} onOpenTemplate={openTemplate} />
    </DocumentGeneratorContext>
  )
}
