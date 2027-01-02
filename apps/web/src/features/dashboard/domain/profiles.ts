import type { Capability } from '@/features/auth'

export type DashboardProfile =
  | 'tickets_attendant'
  | 'provisional'
  | 'personnel_media'
  | 'requester'
  | 'overview'

export function resolveDashboardProfile(
  capabilities: readonly Capability[],
): DashboardProfile {
  const can = (capability: Capability) => capabilities.includes(capability)
  if (can('tickets.attend') && can('tickets.view')) {
    return 'tickets_attendant'
  }
  if (can('provisional_access.view')) return 'provisional'
  if (can('personnel.manage') || can('media.manage')) {
    return 'personnel_media'
  }
  if (can('tickets.create')) return 'requester'
  return 'overview'
}

export function dashboardDescription(
  profile: DashboardProfile,
  hasGlobalScope: boolean,
): string {
  const scope = hasGlobalScope ? 'la instancia' : 'tu alcance'
  if (profile === 'requester') {
    return `Consulta tus tiquets, el personal y los medios de ${scope}.`
  }
  if (profile === 'tickets_attendant') {
    return `Operación de tiquets y resumen general de ${scope}.`
  }
  if (profile === 'provisional') {
    return `Registros de acceso provisional y resumen de ${scope}.`
  }
  if (profile === 'personnel_media') {
    return `Resumen de personal, medios y tiquets de ${scope}.`
  }
  return `Resumen de personal, medios y tiquets de ${scope}.`
}
