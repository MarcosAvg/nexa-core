import type { MediaTypeKey, SeedStructure } from './structure.js'

export type PermissionKey =
  'central1' | 'central2' | 'north1' | 'north2' | 'parking'

const FLOOR_KEYS: PermissionKey[] = ['central1', 'central2', 'north1', 'north2']

export function floorIdsFor(
  structure: SeedStructure,
  permissions: PermissionKey[],
): string[] {
  const map: Partial<Record<PermissionKey, string>> = {
    central1: structure.floors.central1,
    central2: structure.floors.central2,
    north1: structure.floors.north1,
    north2: structure.floors.north2,
  }
  return permissions
    .filter((key) => FLOOR_KEYS.includes(key))
    .map((key) => map[key])
    .filter((id): id is string => id !== undefined)
}

export type MediaSpec = {
  key: string
  type: MediaTypeKey
  identifier: string | null
}

type PersonMediaSpec = MediaSpec & {
  personKey: string
  permissions: PermissionKey[]
}

export type DeliveredSpec = PersonMediaSpec & {
  method: 'generated' | 'uploaded'
}

export type AssignedSpec = PersonMediaSpec

export const DELIVERED: DeliveredSpec[] = [
  {
    key: 'anaRfid',
    type: 'rfid',
    identifier: 'MED-001',
    permissions: ['central1', 'central2'],
    personKey: 'ana',
    method: 'uploaded',
  },
  {
    key: 'luisCredential',
    type: 'credential',
    identifier: 'MED-002',
    permissions: ['central1', 'central2', 'parking'],
    personKey: 'luis',
    method: 'generated',
  },
  {
    key: 'mariaRfid',
    type: 'rfid',
    identifier: 'MED-003',
    permissions: ['central1'],
    personKey: 'maria',
    method: 'uploaded',
  },
  {
    key: 'carlosQr',
    type: 'qr',
    identifier: 'MED-004',
    permissions: ['central1'],
    personKey: 'carlos',
    method: 'uploaded',
  },
  {
    key: 'sofiaRfid',
    type: 'rfid',
    identifier: 'MED-005',
    permissions: ['north1'],
    personKey: 'sofia',
    method: 'generated',
  },
  {
    key: 'elenaCredential',
    type: 'credential',
    identifier: 'MED-006',
    permissions: ['central1', 'central2'],
    personKey: 'elena',
    method: 'generated',
  },
  {
    key: 'andresRfid',
    type: 'rfid',
    identifier: 'MED-007',
    permissions: ['central1', 'central2'],
    personKey: 'andres',
    method: 'uploaded',
  },
  {
    key: 'ricardoCredential',
    type: 'credential',
    identifier: 'MED-008',
    permissions: ['north1', 'north2'],
    personKey: 'ricardo',
    method: 'uploaded',
  },
  {
    key: 'miguelRfid',
    type: 'rfid',
    identifier: 'MED-009',
    permissions: ['central1', 'central2'],
    personKey: 'miguel',
    method: 'uploaded',
  },
  {
    key: 'lauraCredential',
    type: 'credential',
    identifier: 'MED-010',
    permissions: ['north1', 'north2'],
    personKey: 'laura',
    method: 'uploaded',
  },
  {
    key: 'diegoOldCredential',
    type: 'credential',
    identifier: 'MED-011',
    permissions: ['central1', 'central2'],
    personKey: 'diego',
    method: 'uploaded',
  },
]

export const ASSIGNED: AssignedSpec[] = [
  {
    key: 'patriciaCredential',
    type: 'credential',
    identifier: 'MED-012',
    permissions: ['central1', 'central2'],
    personKey: 'patricia',
  },
  {
    key: 'fernandoQr',
    type: 'qr',
    identifier: 'MED-013',
    permissions: ['north1', 'north2'],
    personKey: 'fernando',
  },
]

export const AVAILABLE: MediaSpec[] = [
  { key: 'availableQr', type: 'qr', identifier: 'MED-014' },
  { key: 'availableRfid', type: 'rfid', identifier: 'MED-015' },
  {
    key: 'availableCredential',
    type: 'credential',
    identifier: 'MED-016',
  },
  { key: 'noFolioCredential', type: 'credential', identifier: null },
  { key: 'replacementRfid', type: 'rfid', identifier: 'MED-018' },
]
