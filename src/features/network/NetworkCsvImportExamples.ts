import type { NetworkCsvImportType } from '../../lib/networkTypes'

export function csvExample(importType: NetworkCsvImportType) {
  const examples: Record<NetworkCsvImportType, string> = {
    vlans: 'name,vlanId,description,notes\nWarehouse Cameras,60,Camera VLAN,Documented from switch config',
    subnets: 'name,cidr,gateway,vlanId,dhcp\nWarehouse Cameras,192.168.60.0/24,192.168.60.1,60,yes',
    ip_records: 'ipAddress,status,subnet,asset,notes\n192.168.40.88,reserved,192.168.40.0/24,LP-MAG-02,Reserved spare',
    switch_ports: 'switch,port,status,vlanId,asset,location,notes\nSW-MAG-01,Gi1/0/10,active,40,LP-MAG-02,Warehouse Zone B,Printer uplink',
    patch_ports: 'patch_panel,port,switch,switch_port,status,asset,location,notes\nWarehouse Patch Panel PP-WH-01,PP-25,SW-MAG-01,24,active,LP-MAG-02,Warehouse Zone B,Wall outlet label',
    access_points: 'name,ipAddress,mac,location,notes\nAP-MAG-03,192.168.40.23,00:11:22:33:44:55,Warehouse Zone C,Ceiling mounted',
    ssids: 'ssid,vlanId,site,description,notes\nACME-IoT,60,Warehouse,IoT devices,WPA key stored outside InfraBinder',
  }
  return examples[importType]
}
