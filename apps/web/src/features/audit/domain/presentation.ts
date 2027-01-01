import type { AuditEvent } from '../schemas'
import { auditActionLabel } from './labels'

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const ENTITY_LABELS: Record<string, string> = {
  personnel: 'Personal',
  access_media: 'Medios de acceso',
  media_type: 'Tipos de medio',
  media_assignment: 'Asignaciones de medios',
  ticket: 'Tiquets',
  building: 'Edificios',
  floor: 'Pisos',
  special_access: 'Accesos especiales',
  organizational_unit: 'Unidades organizacionales',
  schedule: 'Horarios',
  user: 'Cuentas',
  role: 'Roles',
  document_template: 'Plantillas de responsiva',
  signed_document: 'Responsivas',
  instance_settings: 'Configuración',
  provisional_access_entry: 'Acceso provisional',
  temporary_access_pass: 'Pases temporales',
  provisional_access_reason: 'Motivos de acceso provisional',
  directory_contact: 'Directorio de contactos',
  legacy_import: 'Migración de datos',
  audit_event: 'Auditoría',
}

export const auditEntityLabel = (entityType: string): string =>
  ENTITY_LABELS[entityType] ?? 'Otros registros'

export function auditActorName(event: AuditEvent): string {
  const name = event.actorName?.trim()
  if (name) return name
  const email = event.actorEmail?.trim()
  return email || 'Usuario desconocido'
}

function withName(noun: string, name: string | null): string {
  return name ? `${noun} ${name}` : noun
}

function withDe(noun: string, name: string | null): string {
  return name ? `${noun} de ${name}` : noun
}

const ENTITY_PHRASES: Record<string, (name: string | null) => string> = {
  personnel: (name) => withName('al personal', name),
  access_media: (name) => withName('el medio', name),
  media_type: (name) => withName('el tipo de medio', name),
  media_assignment: (name) => withDe('la asignación', name),
  ticket: () => 'el tiquet',
  building: (name) => withName('el edificio', name),
  floor: (name) => withName('el piso', name),
  special_access: (name) => withName('el acceso especial', name),
  organizational_unit: (name) => withName('la unidad organizacional', name),
  schedule: (name) => withName('el horario', name),
  user: (name) => withName('la cuenta', name),
  role: (name) => withName('el rol', name),
  signed_document: (name) => withDe('la responsiva', name),
  document_template: (name) => withName('la plantilla', name),
  instance_settings: () => 'la configuración de la instancia',
  provisional_access_entry: (name) => withDe('el acceso provisional', name),
  temporary_access_pass: (name) => withDe('el pase temporal', name),
  provisional_access_reason: (name) => withName('el motivo', name),
  directory_contact: (name) => withDe('el contacto del directorio', name),
  legacy_import: () => 'la migración de datos',
  audit_event: () => 'los eventos de auditoría',
}

function entityPhrase(entityType: string, label: string | null): string {
  const name = label?.trim() || null
  return ENTITY_PHRASES[entityType]?.(name) ?? 'el registro'
}

export function auditEntityPhrase(
  event: Pick<AuditEvent, 'entityType' | 'entityLabel'>,
): string {
  return entityPhrase(event.entityType, event.entityLabel)
}

export function auditActivity(
  event: Pick<AuditEvent, 'action' | 'entityType' | 'entityLabel'>,
): string {
  return `${auditActionLabel(event.action)} ${auditEntityPhrase(event)}`
}

export type AuditDetail = {
  label: string
  value: string
}

const FIELD_LABELS: Record<string, string> = {
  name: 'Nombre',
  fullName: 'Nombre completo',
  firstName: 'Nombre',
  lastName: 'Apellidos',
  email: 'Correo',
  phone: 'Teléfono',
  employeeNumber: 'Número de empleado',
  areaTeam: 'Área o equipo',
  position: 'Puesto',
  roleName: 'Rol',
  isActive: 'Activo',
  hasGlobalScope: 'Alcance global',
  passwordChanged: 'Contraseña actualizada',
  capabilityCodes: 'Capacidades',
  description: 'Descripción',
  color: 'Color',
  requiresProgramming: 'Requiere programación',
  requiresResponsiva: 'Requiere responsiva',
  requiresIdentifier: 'Requiere identificador',
  identifier: 'Folio',
  status: 'Estado',
  statusAtRegistration: 'Estado del medio al registrar',
  reason: 'Motivo',
  cutoffAt: 'Fecha de corte',
  deletedCount: 'Eventos eliminados',
  outcome: 'Resultado',
  oldMediaAction: 'Destino del medio anterior',
  mediaAction: 'Destino de los medios',
  sortOrder: 'Orden',
  backgroundChanged: 'Fondo actualizado',
  mode: 'Forma de eliminación',
  setup: 'Configuración inicial',
  days: 'Días laborables',
  organizationName: 'Organización',
  city: 'Ciudad o lugar',
  replacementCost: 'Monto de reposición',
  timezone: 'Zona horaria',
  qrEmailSubject: 'Asunto del pase',
  qrEmailBody: 'Cuerpo del pase',
  responsivaEmailSubject: 'Asunto de responsiva',
  responsivaEmailBody: 'Cuerpo de responsiva',
  version: 'Versión',
  kind: 'Tipo de documento',
  comments: 'Comentarios',
}

const SKIPPED_FIELDS = new Set([
  'entries',
  'fileSha256',
  'assignmentId',
  'mediaTypeId',
  'oldMediaId',
  'replacementMediaId',
  'commentId',
  'passId',
  'personId',
  'reasonId',
  'buildingId',
  'roleId',
  'signedDocumentId',
  'targetPersonId',
  'targetMediaId',
  'requesterId',
  'attendingBy',
])

const CAPABILITY_LABELS: Record<string, string> = {
  'users.view': 'Ver cuentas',
  'users.manage': 'Administrar cuentas',
  'roles.view': 'Ver roles',
  'roles.manage': 'Administrar roles',
  'catalogs.view': 'Ver catálogos',
  'catalogs.manage': 'Administrar catálogos',
  'structure.view': 'Ver estructura',
  'structure.manage': 'Administrar estructura',
  'personnel.view': 'Ver personal',
  'personnel.manage': 'Administrar personal',
  'media.view': 'Ver medios',
  'media.manage': 'Administrar medios',
  'responsives.view': 'Ver responsivas',
  'responsives.manage': 'Administrar responsivas',
  'tickets.view': 'Ver tiquets',
  'tickets.create': 'Crear tiquets',
  'tickets.attend': 'Atender tiquets',
  'audit.view': 'Ver auditoría',
  'audit.purge': 'Purgar auditoría',
  'provisional_access.view': 'Ver acceso provisional',
  'provisional_access.register': 'Registrar acceso provisional',
  'provisional_access.manage': 'Administrar acceso provisional',
  'legacy_import.manage': 'Administrar migración',
}

const DAY_LABELS: Record<string, string> = {
  '1': 'Lunes',
  '2': 'Martes',
  '3': 'Miércoles',
  '4': 'Jueves',
  '5': 'Viernes',
  '6': 'Sábado',
  '7': 'Domingo',
}

const VALUE_LABELS: Record<string, Record<string, string>> = {
  statusAtRegistration: {
    without_media: 'Sin medio',
    in_process: 'En proceso',
    pending_delivery: 'Pendiente de entrega',
    delivered: 'Entregado',
    blocked: 'Bloqueado',
  },
  mode: {
    archived: 'Conservada con historial',
    hard: 'Eliminada definitivamente',
  },
  oldMediaAction: {
    return: 'Devuelto a disponible',
    retire: 'Dado de baja',
  },
  mediaAction: {
    return: 'Devueltos a disponible',
    retire: 'Dados de baja',
  },
  outcome: {
    created: 'Persona creada',
    updated: 'Información actualizada',
    blocked: 'Persona bloqueada',
    terminated: 'Persona dada de baja',
    replaced: 'Medio repuesto',
    assigned: 'Medio asignado',
    repaired: 'Falla reparada',
    no_change: 'Sin cambio',
  },
  reason: {
    media_assigned: 'Se asignó un medio del mismo tipo',
    person_blocked: 'La persona fue bloqueada',
    person_terminated: 'La persona fue dada de baja',
  },
  kind: {
    generated: 'Generada en la aplicación',
    uploaded: 'Adjuntada como PDF',
    legacy: 'Histórica sin archivo',
  },
  status: {
    active: 'Activo',
    terminated: 'Baja',
    available: 'Disponible',
    assigned: 'Asignado',
    delivered: 'Entregado',
    blocked: 'Bloqueado',
    retired: 'Baja',
    open: 'Abierto',
    in_progress: 'En atención',
    paused: 'Pausado',
    resolved: 'Resuelto',
    rejected: 'Rechazado',
    cancelled: 'Cancelado',
  },
}

function formatArray(key: string, value: unknown[]): string | null {
  if (key === 'capabilityCodes') {
    return value
      .map((item) =>
        typeof item === 'string'
          ? (CAPABILITY_LABELS[item] ?? item)
          : String(item),
      )
      .join(', ')
  }
  if (key === 'days') {
    return value
      .map((item) => DAY_LABELS[String(item)] ?? String(item))
      .join(', ')
  }
  return null
}

function formatScalar(value: unknown): string | null {
  if (typeof value === 'boolean') return value ? 'Sí' : 'No'
  if (typeof value === 'number') return String(value)
  if (typeof value !== 'string' || UUID_RE.test(value)) return null
  return value
}

function formatValue(key: string, value: unknown): string | null {
  if (value == null || value === '') return null
  if (Array.isArray(value)) return formatArray(key, value)
  const scalar = formatScalar(value)
  if (scalar == null) return null
  return typeof value === 'string'
    ? (VALUE_LABELS[key]?.[value] ?? scalar)
    : scalar
}

export function auditDetails(event: AuditEvent): AuditDetail[] {
  const details: AuditDetail[] = []
  for (const [key, value] of Object.entries(event.data)) {
    if (SKIPPED_FIELDS.has(key)) continue
    if (key.endsWith('Id') || key.endsWith('Ids')) continue
    const label = FIELD_LABELS[key]
    if (!label) continue
    const formatted = formatValue(key, value)
    if (!formatted) continue
    details.push({ label, value: formatted })
  }
  return details
}
