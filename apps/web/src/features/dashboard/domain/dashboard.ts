import type { Capability } from '@/features/auth'

export type DashboardLinkKey =
  'personnel' | 'media' | 'tickets' | 'structure' | 'audit' | 'users' | 'roles'

export type DashboardLink = {
  key: DashboardLinkKey
  label: string
  to:
    | '/personal'
    | '/medios'
    | '/tiquetes'
    | '/estructura'
    | '/auditoria'
    | '/administracion/usuarios'
    | '/administracion/roles'
  capability: Capability
}

const LINKS: DashboardLink[] = [
  {
    key: 'personnel',
    label: 'Personal',
    to: '/personal',
    capability: 'personnel.view',
  },
  { key: 'media', label: 'Medios', to: '/medios', capability: 'media.view' },
  {
    key: 'tickets',
    label: 'Tiquetes',
    to: '/tiquetes',
    capability: 'tickets.view',
  },
  {
    key: 'structure',
    label: 'Estructura',
    to: '/estructura',
    capability: 'structure.view',
  },
  {
    key: 'audit',
    label: 'Auditoría',
    to: '/auditoria',
    capability: 'audit.view',
  },
  {
    key: 'users',
    label: 'Usuarios',
    to: '/administracion/usuarios',
    capability: 'users.view',
  },
  {
    key: 'roles',
    label: 'Roles',
    to: '/administracion/roles',
    capability: 'roles.view',
  },
]

export function dashboardLinks(
  can: (capability: Capability) => boolean,
): DashboardLink[] {
  return LINKS.filter((link) => can(link.capability))
}
