import type { MediaTypeKey } from './structure.js'

export type PermissionKey =
  | 'central'
  | 'central1'
  | 'central2'
  | 'north'
  | 'north1'
  | 'north2'
  | 'parking'

export type MediaSpec = {
  key: string
  type: MediaTypeKey
  identifier: string | null
  permissions: PermissionKey[]
}

export type DeliveredSpec = MediaSpec & {
  personKey: string
  method: 'generated' | 'uploaded'
}

export type AssignedSpec = MediaSpec & { personKey: string }

export const DELIVERED: DeliveredSpec[] = [
  {
    key: 'anaRfid',
    type: 'rfid',
    identifier: 'MED-001',
    permissions: ['central', 'central1', 'central2'],
    personKey: 'ana',
    method: 'uploaded',
  },
  {
    key: 'luisCredential',
    type: 'credential',
    identifier: 'MED-002',
    permissions: ['central', 'central1', 'central2', 'parking'],
    personKey: 'luis',
    method: 'generated',
  },
  {
    key: 'mariaRfid',
    type: 'rfid',
    identifier: 'MED-003',
    permissions: ['central'],
    personKey: 'maria',
    method: 'uploaded',
  },
  {
    key: 'carlosQr',
    type: 'qr',
    identifier: 'MED-004',
    permissions: ['central', 'central1'],
    personKey: 'carlos',
    method: 'uploaded',
  },
  {
    key: 'sofiaRfid',
    type: 'rfid',
    identifier: 'MED-005',
    permissions: ['north', 'north1'],
    personKey: 'sofia',
    method: 'generated',
  },
  {
    key: 'elenaCredential',
    type: 'credential',
    identifier: 'MED-006',
    permissions: ['central', 'central1', 'central2'],
    personKey: 'elena',
    method: 'generated',
  },
  {
    key: 'andresRfid',
    type: 'rfid',
    identifier: 'MED-007',
    permissions: ['central', 'central1', 'central2'],
    personKey: 'andres',
    method: 'uploaded',
  },
  {
    key: 'ricardoCredential',
    type: 'credential',
    identifier: 'MED-008',
    permissions: ['north', 'north1', 'north2'],
    personKey: 'ricardo',
    method: 'uploaded',
  },
  {
    key: 'miguelRfid',
    type: 'rfid',
    identifier: 'MED-009',
    permissions: ['central', 'central1', 'central2'],
    personKey: 'miguel',
    method: 'uploaded',
  },
  {
    key: 'lauraCredential',
    type: 'credential',
    identifier: 'MED-010',
    permissions: ['north', 'north1', 'north2'],
    personKey: 'laura',
    method: 'uploaded',
  },
  {
    key: 'diegoOldCredential',
    type: 'credential',
    identifier: 'MED-011',
    permissions: ['central', 'central1', 'central2'],
    personKey: 'diego',
    method: 'uploaded',
  },
]

export const ASSIGNED: AssignedSpec[] = [
  {
    key: 'patriciaCredential',
    type: 'credential',
    identifier: 'MED-012',
    permissions: ['central', 'central1', 'central2'],
    personKey: 'patricia',
  },
  {
    key: 'fernandoQr',
    type: 'qr',
    identifier: 'MED-013',
    permissions: ['north', 'north1', 'north2'],
    personKey: 'fernando',
  },
]

export const AVAILABLE: MediaSpec[] = [
  {
    key: 'availableQr',
    type: 'qr',
    identifier: 'MED-014',
    permissions: ['north', 'north1', 'north2'],
  },
  {
    key: 'availableRfid',
    type: 'rfid',
    identifier: 'MED-015',
    permissions: ['central', 'central1'],
  },
  {
    key: 'availableCredential',
    type: 'credential',
    identifier: 'MED-016',
    permissions: ['central', 'central1', 'central2', 'parking'],
  },
  {
    key: 'noFolioCredential',
    type: 'credential',
    identifier: null,
    permissions: ['central', 'central1', 'central2'],
  },
  {
    key: 'replacementRfid',
    type: 'rfid',
    identifier: 'MED-018',
    permissions: ['central', 'central1', 'central2'],
  },
]
