import { useEffect, useState } from 'react'
import type { IpAddressRecord, NetworkObject, Workspace } from '../../types'
import type { LocalFirstData } from '../../types/dataContracts'
import {
  buildNetworkMissingInformation,
  buildNetworkOverview,
  buildPatchPanelMapping,
  buildRackLayout,
  buildSubnetUsageReport,
  buildSwitchPortMatrix,
} from '../../lib/networkReports'
import { buildNetworkCsvImportPreview } from '../../lib/networkCsvImport'
import type { NetworkCsvImportType } from '../../lib/networkTypes'
import { networkTabForFocus, type ObjectFocus } from '../../lib/objectFocus'
import { networkTabs } from './networkViewConfig'

export function useNetworkViewState({
  workspace,
  data,
  networkObjects,
  ipAddressRecords,
  onImportCsv,
  objectFocus,
}: {
  workspace: Workspace
  data: LocalFirstData
  networkObjects: NetworkObject[]
  ipAddressRecords: IpAddressRecord[]
  onImportCsv: (importType: NetworkCsvImportType, csv: string) => { importedCount: number; skippedCount: number; warningCount: number }
  objectFocus?: ObjectFocus
}) {
  const storageKey = `infrabinder:network-tab:${workspace.id}`
  const [activeTab, setActiveTab] = useState(() => {
    const saved = sessionStorage.getItem(storageKey)
    return networkTabs.some((tab) => tab.id === saved) ? saved! : networkTabs[0].id
  })
  const currentTab = networkTabs.find((tab) => tab.id === activeTab) ?? networkTabs[0]
  const isIpRegistry = activeTab === 'ip-registry'
  const isSwitchMatrix = activeTab === 'switch-matrix'
  const isPatchPanels = activeTab === 'patch-panels'
  const isRackLayout = activeTab === 'racks'
  const missing = buildNetworkMissingInformation(data, workspace.id)
  const overview = buildNetworkOverview(data, workspace.id)
  const usage = buildSubnetUsageReport(data, workspace.id)
  const switchPortMatrix = buildSwitchPortMatrix(data, workspace.id)
  const patchPanelMapping = buildPatchPanelMapping(data, workspace.id)
  const rackLayout = buildRackLayout(data, workspace.id)
  const filtered = activeTab === 'issues'
    ? networkObjects.filter((item) => item.linkedKnownIssueIds.length || missing.some((gap) => gap.objectId === item.id))
    : networkObjects.filter((item) => currentTab.types.includes(item.networkType))
  const [selectedId, setSelectedId] = useState(filtered[0]?.id ?? networkObjects[0]?.id ?? '')
  const [recordListOpen, setRecordListOpen] = useState(() => !selectedId)
  const selected = filtered.find((item) => item.id === selectedId) ?? filtered[0]
  const [selectedIpId, setSelectedIpId] = useState(ipAddressRecords[0]?.id ?? '')
  const selectedIp = ipAddressRecords.find((item) => item.id === selectedIpId) ?? ipAddressRecords[0]
  const [csvImportType, setCsvImportType] = useState<NetworkCsvImportType>('vlans')
  const [csvText, setCsvText] = useState('')
  const [csvResult, setCsvResult] = useState('')
  const csvPreview = csvText.trim() ? buildNetworkCsvImportPreview(data, workspace.id, csvImportType, csvText) : null

  const importCsv = () => {
    if (!csvPreview?.importableRows) return
    const report = onImportCsv(csvImportType, csvText)
    setCsvResult(`${report.importedCount} imported, ${report.skippedCount} skipped, ${report.warningCount} warnings`)
    setCsvText('')
  }
  const updateCsvText = (text: string) => {
    setCsvText(text)
    setCsvResult('')
  }
  const selectNetworkObject = (id: string) => {
    setSelectedId(id)
    setRecordListOpen(false)
  }
  const selectIpRecord = (id: string) => {
    setSelectedIpId(id)
    setRecordListOpen(false)
  }

  useEffect(() => {
    sessionStorage.setItem(storageKey, activeTab)
  }, [activeTab, storageKey])

  useEffect(() => {
    const focusTab = networkTabForFocus(data, workspace.id, objectFocus)
    if (!focusTab) return
    setActiveTab(focusTab)
    if (objectFocus?.objectType !== 'Network') return
    if (ipAddressRecords.some((item) => item.id === objectFocus.objectId)) {
      setSelectedIpId(objectFocus.objectId)
      return
    }
    if (networkObjects.some((item) => item.id === objectFocus.objectId)) {
      setSelectedId(objectFocus.objectId)
    }
  }, [data, workspace.id, objectFocus, ipAddressRecords, networkObjects])

  return {
    activeTab,
    currentTab,
    csvImportType,
    csvPreview,
    csvResult,
    csvText,
    filtered,
    importCsv,
    isIpRegistry,
    isPatchPanels,
    isRackLayout,
    isSwitchMatrix,
    overview,
    patchPanelMapping,
    rackLayout,
    recordListOpen,
    selectIpRecord,
    selectNetworkObject,
    selected,
    selectedIp,
    setActiveTab,
    setCsvImportType,
    setRecordListOpen,
    switchPortMatrix,
    updateCsvText,
    usage,
  }
}
