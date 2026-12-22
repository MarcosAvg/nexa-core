import {
  Bell,
  Building2,
  CreditCard,
  Home,
  ScrollText,
  ShieldCheck,
  Ticket,
  UserCog,
  Users,
  type LucideIcon,
} from 'lucide-react'

import type { Capability } from '@/features/auth'

type NavPath =
  | '/'
  | '/personal'
  | '/medios'
  | '/tiquetes'
  | '/estructura'
  | '/administracion/usuarios'
  | '/administracion/roles'
  | '/auditoria'
  | '/notificaciones'

export type NavItem = {
  to: NavPath
  label: string
  icon: LucideIcon
  capability?: Capability
}

export type NavSection = {
  id: 'operacion' | 'administracion' | 'cuenta'
  label: string
  items: NavItem[]
}

export interface BreadcrumbItem {
  label: string
  to?: NavPath
}

const NAV_SECTIONS: NavSection[] = [
  {
    id: 'operacion',
    label: 'Operación',
    items: [
      { to: '/', label: 'Inicio', icon: Home },
      {
        to: '/tiquetes',
        label: 'Tiquetes',
        icon: Ticket,
        capability: 'tickets.view',
      },
      {
        to: '/personal',
        label: 'Personal',
        icon: Users,
        capability: 'personnel.view',
      },
      {
        to: '/medios',
        label: 'Medios',
        icon: CreditCard,
        capability: 'media.view',
      },
      {
        to: '/estructura',
        label: 'Estructura',
        icon: Building2,
        capability: 'structure.view',
      },
    ],
  },
  {
    id: 'administracion',
    label: 'Administración',
    items: [
      {
        to: '/administracion/usuarios',
        label: 'Usuarios',
        icon: UserCog,
        capability: 'users.view',
      },
      {
        to: '/administracion/roles',
        label: 'Roles',
        icon: ShieldCheck,
        capability: 'roles.view',
      },
      {
        to: '/auditoria',
        label: 'Auditoría',
        icon: ScrollText,
        capability: 'audit.view',
      },
    ],
  },
  {
    id: 'cuenta',
    label: 'Cuenta',
    items: [{ to: '/notificaciones', label: 'Notificaciones', icon: Bell }],
  },
]

const MOBILE_TAB_PATHS: NavPath[] = [
  '/',
  '/tiquetes',
  '/personal',
  '/medios',
  '/estructura',
]

const DETAIL_ROUTES: Record<
  string,
  { section: string; to: NavPath; title: string }
> = {
  tiquetes: { section: 'Tiquetes', to: '/tiquetes', title: 'Tiquete' },
  personal: { section: 'Personal', to: '/personal', title: 'Persona' },
  medios: { section: 'Medios', to: '/medios', title: 'Medio' },
}

const ADMIN_LABELS: Record<string, string> = {
  usuarios: 'Usuarios',
  roles: 'Roles',
}

function isVisible(
  item: NavItem,
  can: (capability: Capability) => boolean,
): boolean {
  return !item.capability || can(item.capability)
}

export function visibleNavSections(
  can: (capability: Capability) => boolean,
): NavSection[] {
  return NAV_SECTIONS.map((section) => ({
    ...section,
    items: section.items.filter((item) => isVisible(item, can)),
  })).filter((section) => section.items.length > 0)
}

export function visibleNavItems(
  can: (capability: Capability) => boolean,
): NavItem[] {
  return visibleNavSections(can).flatMap((section) => section.items)
}

/** Tres destinos primarios de la barra móvil, en orden de preferencia. */
export function searchNavItems(
  can: (capability: Capability) => boolean,
  term: string,
): NavItem[] {
  const items = visibleNavItems(can)
  const needle = term.trim().toLocaleLowerCase('es-MX')
  if (!needle) return items
  return items.filter((item) =>
    item.label.toLocaleLowerCase('es-MX').includes(needle),
  )
}

export function mobileTabs(
  can: (capability: Capability) => boolean,
): NavItem[] {
  const items = visibleNavItems(can)
  return MOBILE_TAB_PATHS.flatMap((path) =>
    items.filter((item) => item.to === path),
  ).slice(0, 3)
}

function detailMatch(pathname: string): (typeof DETAIL_ROUTES)[string] | null {
  const segments = pathname.split('/').filter(Boolean)
  if (segments.length !== 2) return null
  const [first] = segments
  if (!first) return null
  return DETAIL_ROUTES[first] ?? null
}

export function isDetailRoute(pathname: string): boolean {
  return detailMatch(pathname) !== null
}

export function mobileHeaderTitle(pathname: string): string {
  return detailMatch(pathname)?.title ?? 'Nexa'
}

export function breadcrumbTrail(pathname: string): BreadcrumbItem[] {
  if (pathname === '/') return [{ label: 'Inicio' }]
  const segments = pathname.split('/').filter(Boolean)
  const [first, second] = segments
  if (!first) return []
  if (first === 'administracion' && second) {
    return [
      { label: 'Administración' },
      { label: ADMIN_LABELS[second] ?? second },
    ]
  }
  const detail = detailMatch(pathname)
  if (detail) {
    return [{ label: detail.section, to: detail.to }, { label: 'Detalle' }]
  }
  const item = visibleNavItems(() => true).find(
    (entry) => entry.to === `/${first}`,
  )
  return [{ label: item?.label ?? first }]
}
