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

export type NavItem = {
  to:
    | '/'
    | '/personal'
    | '/medios'
    | '/tiquetes'
    | '/estructura'
    | '/administracion/usuarios'
    | '/administracion/roles'
    | '/auditoria'
    | '/notificaciones'
  label: string
  icon: LucideIcon
  capability?: Capability
}

const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Inicio', icon: Home },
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
    to: '/tiquetes',
    label: 'Tiquetes',
    icon: Ticket,
    capability: 'tickets.view',
  },
  {
    to: '/estructura',
    label: 'Estructura',
    icon: Building2,
    capability: 'structure.view',
  },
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
  { to: '/notificaciones', label: 'Notificaciones', icon: Bell },
]

export function visibleNavItems(
  can: (capability: Capability) => boolean,
): NavItem[] {
  return NAV_ITEMS.filter((item) => !item.capability || can(item.capability))
}
