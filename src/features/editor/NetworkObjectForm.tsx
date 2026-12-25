import { useState } from 'react'
import type { ScopedWorkspaceData } from '../../types/appContracts'
import type { NetworkObject, Workspace } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import { RelationSelector, SelectInput, TextAreaInput, TextInput } from '../../components/forms/FormControls'
import { getSiteName } from '../../lib/workspaceSelectors'
import { contractTypeLabel, vendorTypeLabel } from '../../lib/vendors'
import { mayStore, type FormValidationResult } from '../../lib/forms'
import { networkObjectTypes } from '../../lib/networkTypes'
import { validateNetworkObjectDraft } from '../../lib/networkValidation'
import { connectedPort, isPort, portName } from '../../lib/networkPorts'
import { networkTypeLabel } from '../../lib/networkUtils'
import { newRecordId } from '../../lib/recordIds'
import { FormShell } from './EditorFormShell'
import { onlyId } from './formDefaults'
import { TagField } from './TagField'

export function NetworkObjectForm({ mode, item, workspace, data, scoped, onClose, onSave }: { mode: 'create' | 'edit'; item?: NetworkObject; workspace: Workspace; data: LocalFirstData; scoped: ScopedWorkspaceData; onClose: () => void; onSave: (networkObject: NetworkObject) => void }) {
  const now = new Date().toISOString()
  const [draft, setDraft] = useState<NetworkObject>(() => item ? {
    ...item,
    connectedNetworkObjectId: isPort(item) ? connectedPort(data.networkObjects, item)?.id ?? '' : '',
    linkedAssetIds: item.linkedAssetIds ?? [],
    linkedServiceIds: item.linkedServiceIds ?? [],
    linkedLocationIds: item.linkedLocationIds ?? [],
    linkedVendorIds: item.linkedVendorIds ?? [],
    linkedContractIds: item.linkedContractIds ?? [],
    linkedKnownIssueIds: item.linkedKnownIssueIds ?? [],
  } : {
    id: newRecordId('net', workspace.id),
    workspaceId: workspace.id,
    name: '',
    networkType: 'subnet',
    siteId: onlyId(scoped.sites),
    locationId: '',
    description: '',
    status: 'active',
    vlanId: undefined,
    cidr: '',
    gateway: '',
    dhcpEnabled: false,
    dnsName: '',
    ipAddress: '',
    macAddress: '',
    portLabel: '',
    parentNetworkObjectId: '',
    linkedAssetIds: [],
    linkedServiceIds: [],
    linkedLocationIds: [],
    linkedVendorIds: [],
    linkedContractIds: [],
    linkedKnownIssueIds: [],
    notes: '',
    createdAt: now,
    updatedAt: now,
  })
  const [validation, setValidation] = useState<FormValidationResult<Partial<NetworkObject>>>()
  const submit = () => {
    const result = validateNetworkObjectDraft(draft, data, workspace.id) as FormValidationResult<Partial<NetworkObject>>
    setValidation(result)
    if (!mayStore(result, validation)) return
    onSave({ ...draft, ...result.value, updatedAt: new Date().toISOString() } as NetworkObject)
  }
  const networkTypeOptions = networkObjectTypes.map((type) => [type, networkTypeLabel(type)] as [string, string])
  const parentOptions = scoped.networkObjects
    .filter((networkObject) => networkObject.id !== draft.id)
    .map((networkObject) => [networkObject.id, `${networkObject.name} (${networkTypeLabel(networkObject.networkType)})`] as [string, string])
  const portOptions = scoped.networkObjects
    .filter((networkObject) => networkObject.id !== draft.id && isPort(networkObject))
    .map((port) => [port.id, `${portName(data.networkObjects, port)} (${networkTypeLabel(port.networkType)})`] as [string, string])

  return (
    <FormShell title={mode === 'create' ? 'Create network object' : `Edit ${item?.name ?? 'network object'}`} description={`Network documentation for ${workspace.name}. Relations and validation stay scoped to this workspace.`} validation={validation} onClose={onClose} onSubmit={submit}>
      <div className="grid gap-4 md:grid-cols-2">
        <TextInput label="Name" value={draft.name} error={validation?.errors.name} warning={validation?.warnings.name} onChange={(name) => setDraft({ ...draft, name })} />
        <SelectInput label="Network type" value={draft.networkType} onChange={(networkType) => setDraft({ ...draft, networkType: networkType as NetworkObject['networkType'] })} options={networkTypeOptions} />
        <SelectInput label="Status" value={draft.status} onChange={(status) => setDraft({ ...draft, status: status as NetworkObject['status'] })} options={[['active', 'Active'], ['planned', 'Planned'], ['deprecated', 'Deprecated'], ['unknown', 'Unknown']]} />
        <SelectInput label="Site" value={draft.siteId ?? ''} error={validation?.errors.siteId} onChange={(siteId) => setDraft({ ...draft, siteId })} options={[['', 'No site linked'], ...scoped.sites.map((site) => [site.id, site.name] as [string, string])]} />
        <SelectInput label="Location" value={draft.locationId ?? ''} error={validation?.errors.locationId} onChange={(locationId) => setDraft({ ...draft, locationId })} options={[['', 'No location linked'], ...scoped.locations.map((location) => [location.id, `${location.name} (${getSiteName(data, location.siteId)})`] as [string, string])]} />
        <SelectInput label="Parent network object" value={draft.parentNetworkObjectId ?? ''} error={validation?.errors.parentNetworkObjectId} onChange={(parentNetworkObjectId) => setDraft({ ...draft, parentNetworkObjectId })} options={[['', 'No parent object'], ...parentOptions]} />
        <TextInput label="VLAN ID" type="number" value={draft.vlanId ? String(draft.vlanId) : ''} error={validation?.errors.vlanId} warning={validation?.warnings.vlanId} onChange={(vlanId) => setDraft({ ...draft, vlanId: vlanId ? Number(vlanId) : undefined })} />
        <TextInput label="CIDR" value={draft.cidr ?? ''} error={validation?.errors.cidr} warning={validation?.warnings.cidr} onChange={(cidr) => setDraft({ ...draft, cidr })} />
        <TextInput label="Gateway" value={draft.gateway ?? ''} error={validation?.errors.gateway} warning={validation?.warnings.gateway} onChange={(gateway) => setDraft({ ...draft, gateway })} />
        <SelectInput label="DHCP enabled" value={draft.dhcpEnabled ? 'true' : 'false'} onChange={(dhcpEnabled) => setDraft({ ...draft, dhcpEnabled: dhcpEnabled === 'true' })} options={[['false', 'No / unknown'], ['true', 'Yes']]} />
        <TextInput label="DNS name" value={draft.dnsName ?? ''} error={validation?.errors.dnsName} onChange={(dnsName) => setDraft({ ...draft, dnsName })} />
        <TextInput label="IP address" value={draft.ipAddress ?? ''} error={validation?.errors.ipAddress} onChange={(ipAddress) => setDraft({ ...draft, ipAddress })} />
        <TextInput label="MAC address" value={draft.macAddress ?? ''} error={validation?.errors.macAddress} onChange={(macAddress) => setDraft({ ...draft, macAddress })} />
        <TextInput label="Port label" value={draft.portLabel ?? ''} error={validation?.errors.portLabel} warning={validation?.warnings.portLabel} onChange={(portLabel) => setDraft({ ...draft, portLabel })} />
        {isPort(draft) && <SelectInput label="Connected port" value={draft.connectedNetworkObjectId ?? ''} warning={validation?.warnings.connectedNetworkObjectId} onChange={(connectedNetworkObjectId) => setDraft({ ...draft, connectedNetworkObjectId })} options={[['', 'Not documented'], ...portOptions]} />}
      </div>
      <TextAreaInput label="Description" value={draft.description} error={validation?.errors.description} onChange={(description) => setDraft({ ...draft, description })} />
      <div className="grid gap-4 xl:grid-cols-3">
        <RelationSelector label="Linked assets" selectedIds={draft.linkedAssetIds} options={scoped.assets.map((asset) => ({ id: asset.id, label: asset.name, meta: asset.assetType }))} emptyText="No assets linked yet. Link switches, firewalls, APs or endpoint devices." onChange={(linkedAssetIds) => setDraft({ ...draft, linkedAssetIds })} />
        <RelationSelector label="Linked services" selectedIds={draft.linkedServiceIds} options={scoped.services.map((service) => ({ id: service.id, label: service.name, meta: service.criticality }))} emptyText="No services linked yet. Link services that depend on this network object." onChange={(linkedServiceIds) => setDraft({ ...draft, linkedServiceIds })} />
        <RelationSelector label="Linked locations" selectedIds={draft.linkedLocationIds} options={scoped.locations.map((location) => ({ id: location.id, label: location.name, meta: getSiteName(data, location.siteId) }))} emptyText="No locations linked yet. Link affected rooms, racks or areas." onChange={(linkedLocationIds) => setDraft({ ...draft, linkedLocationIds })} />
        <RelationSelector label="Linked vendors" selectedIds={draft.linkedVendorIds} options={scoped.vendors.map((vendor) => ({ id: vendor.id, label: vendor.name, meta: vendorTypeLabel(vendor.vendorType) }))} emptyText="No vendors linked yet. Link ISP, firewall or network hardware suppliers." onChange={(linkedVendorIds) => setDraft({ ...draft, linkedVendorIds })} />
        <RelationSelector label="Linked contracts" selectedIds={draft.linkedContractIds} options={scoped.contracts.map((contract) => ({ id: contract.id, label: contract.name, meta: contractTypeLabel(contract.contractType) }))} emptyText="No contracts linked yet. Link ISP, support or warranty contracts." onChange={(linkedContractIds) => setDraft({ ...draft, linkedContractIds })} />
        <RelationSelector label="Linked known issues" selectedIds={draft.linkedKnownIssueIds} options={scoped.knownIssues.map((issue) => ({ id: issue.id, label: issue.title, meta: issue.status.replaceAll('_', ' ') }))} emptyText="No known issues linked yet. Link recurring VLAN, WiFi or firewall problems." onChange={(linkedKnownIssueIds) => setDraft({ ...draft, linkedKnownIssueIds })} />
      </div>
      <TagField tags={scoped.tags} value={draft.tagIds} onChange={(tagIds) => setDraft({ ...draft, tagIds })} />
      <TextAreaInput label="Notes" value={draft.notes} error={validation?.errors.notes} onChange={(notes) => setDraft({ ...draft, notes })} />
    </FormShell>
  )
}
