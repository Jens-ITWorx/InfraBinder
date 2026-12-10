import type { TemplateType } from '../../types'

export type TemplateDraft = {
  templateType: TemplateType
  name: string
  description: string
  category: string
  tags: string
  body: string
}
