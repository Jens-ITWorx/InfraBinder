import { RelationSelector } from '../../components/forms/FormControls'
import type { Tag } from '../../types'

export function TagField({ tags, value = [], onChange }: { tags: Tag[]; value?: string[]; onChange: (tagIds: string[]) => void }) {
  return <RelationSelector label="Tags" selectedIds={value} options={tags.map((tag) => ({ id: tag.id, label: tag.name }))} emptyText={tags.length ? 'No tags yet. Tags group records in search and saved views.' : 'This workspace has no tags. Create one in Settings.'} onChange={onChange} />
}
