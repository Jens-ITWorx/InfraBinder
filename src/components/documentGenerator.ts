import { createContext, useContext } from 'react'
import type { DocumentTarget } from '../lib/documentScopes'

export type OpenDocumentGenerator = (target: DocumentTarget) => void

/** Lets a record open the document generator on itself; the app shell provides the navigation. */
export const DocumentGeneratorContext = createContext<OpenDocumentGenerator>(() => {
  throw new Error('The document generator is not available here')
})

export const useDocumentGenerator = () => useContext(DocumentGeneratorContext)
