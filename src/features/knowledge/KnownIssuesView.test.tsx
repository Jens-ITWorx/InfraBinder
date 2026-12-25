import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { validateKnownIssueDraft } from '../../lib/forms'
import { createSeedData } from '../../lib/repositorySeed'
import { KnownIssuesView } from './KnownIssuesView'

describe('known issues', () => {
  const data = createSeedData()
  const issue = {
    ...data.knownIssues.find((item) => item.workspaceId === 'ws-acme')!,
    linkedObjectIds: ['srv-acme-print', 'net-acme-vlan40', 'ast-acme-lpmag02'],
    lastObserved: '',
  }

  it('keeps links to network objects of the same workspace when saving', () => {
    const { value } = validateKnownIssueDraft({ ...issue, linkedObjectIds: ['net-acme-vlan40', 'net-nova-vlan10', 'srv-acme-print'] }, data, 'ws-acme')

    expect(value.linkedObjectIds).toEqual(['net-acme-vlan40', 'srv-acme-print'])
  })

  it('names every linked object and accepts an unknown observation date', () => {
    const handler = vi.fn()
    const html = renderToStaticMarkup(
      <KnownIssuesView
        workspace={data.workspaces[0]}
        data={data}
        issues={[issue]}
        onCreate={handler}
        onEdit={handler}
        onArchive={handler}
        onDelete={handler}
        lifecycle={{ onMarkReviewed: handler, onMarkNeedsReview: handler } as never}
        attachmentHandlers={{} as never}
      />,
    )

    expect(html).toContain(data.services.find((item) => item.id === 'srv-acme-print')!.name)
    expect(html).toContain(data.networkObjects.find((item) => item.id === 'net-acme-vlan40')!.name)
    expect(html).not.toContain('srv-acme-print')
    expect(html).not.toContain('Invalid Date')
  })
})
