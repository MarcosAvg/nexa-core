export const DEMO_PASSWORD = 'NexaDemo2026!'

export const ADMIN = {
  email: 'admin@nexa.example.com',
  fullName: 'Administración Demo',
  password: DEMO_PASSWORD,
}

export const DEMO_USERS = [
  {
    key: 'manager',
    email: 'gestor@nexa.example.com',
    fullName: 'Patricia Gómez',
    role: 'manager',
  },
  {
    key: 'operator',
    email: 'operador@nexa.example.com',
    fullName: 'Carlos Mendoza',
    role: 'operator',
  },
  {
    key: 'viewer',
    email: 'consulta@nexa.example.com',
    fullName: 'Elena Vargas',
    role: 'viewer',
  },
  {
    key: 'requester',
    email: 'solicitante@nexa.example.com',
    fullName: 'Sofía Ramírez',
    role: 'requester',
  },
] as const

export type RoleKey = 'manager' | 'operator' | 'viewer' | 'requester'
export type DemoUserKey = (typeof DEMO_USERS)[number]['key']

export const DEMO_ROLES: Record<
  RoleKey,
  { name: string; description: string; capabilities: string[] }
> = {
  manager: {
    name: 'Gestor de accesos',
    description: 'Gestiona personal, medios y tiquets de su alcance.',
    capabilities: [
      'catalogs.view',
      'structure.view',
      'personnel.view',
      'personnel.manage',
      'media.view',
      'media.manage',
      'responsives.view',
      'responsives.manage',
      'tickets.view',
      'tickets.create',
      'tickets.attend',
    ],
  },
  operator: {
    name: 'Operador de tiquets',
    description: 'Atiende tiquets y gestiona personal y medios de su alcance.',
    capabilities: [
      'structure.view',
      'personnel.view',
      'personnel.manage',
      'media.view',
      'media.manage',
      'tickets.view',
      'tickets.create',
      'tickets.attend',
    ],
  },
  viewer: {
    name: 'Consulta',
    description: 'Solo lectura de inventario, tiquets y auditoría.',
    capabilities: [
      'catalogs.view',
      'structure.view',
      'personnel.view',
      'media.view',
      'responsives.view',
      'tickets.view',
      'audit.view',
    ],
  },
  requester: {
    name: 'Solicitante',
    description: 'Crea y da seguimiento a sus tiquets.',
    capabilities: [
      'structure.view',
      'personnel.view',
      'media.view',
      'tickets.view',
      'tickets.create',
    ],
  },
}

type UnitKey = 'general' | 'operations' | 'security' | 'administration' | 'hr'
type BuildingKey = 'central' | 'north'
type FloorKey = 'central1' | 'central2' | 'north1' | 'north2'

export type PersonSeed = {
  key: string
  firstName: string
  lastName: string
  employeeNumber: string
  unit: UnitKey
  areaTeam: string
  position: string
  building: BuildingKey
  floor: FloorKey
  scheduleDays: number[]
  userId?: DemoUserKey
}
