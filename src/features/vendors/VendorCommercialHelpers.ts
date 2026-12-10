export function costInfoRows(item: { costEstimate?: number; currency?: string; billingCycle?: string; costCenter?: string; budgetOwner?: string }): [string, string][] {
  return [
    ['Cost estimate', item.costEstimate !== undefined ? `${item.currency || 'Currency not set'} ${item.costEstimate}` : 'Not documented'],
    ['Billing cycle', item.billingCycle || 'Not documented'],
    ['Cost center', item.costCenter || 'Not documented'],
    ['Budget owner', item.budgetOwner || 'Not documented'],
  ]
}
