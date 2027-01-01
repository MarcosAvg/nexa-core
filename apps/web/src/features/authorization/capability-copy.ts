import type { Capability } from '@/features/auth'

export const CAPABILITY_COPY: Record<
  Capability,
  { label: string; description: string }
> = {
  'users.view': {
    label: 'Ver cuentas',
    description: 'Consultar la lista y el detalle de las cuentas.',
  },
  'users.manage': {
    label: 'Gestionar cuentas',
    description: 'Crear, editar, activar y desactivar cuentas.',
  },
  'roles.view': {
    label: 'Ver roles',
    description: 'Consultar los roles y las capacidades de cada uno.',
  },
  'roles.manage': {
    label: 'Gestionar roles',
    description: 'Crear, editar y eliminar roles.',
  },
  'catalogs.view': {
    label: 'Ver catálogos',
    description:
      'Consultar horarios, tipos de medio, plantillas y ajustes de la instancia.',
  },
  'catalogs.manage': {
    label: 'Gestionar catálogos',
    description:
      'Crear y editar horarios, tipos de medio, plantillas y ajustes de la instancia.',
  },
  'structure.view': {
    label: 'Ver estructura',
    description:
      'Consultar edificios, pisos, accesos especiales y unidades organizacionales.',
  },
  'structure.manage': {
    label: 'Gestionar estructura',
    description:
      'Crear y editar edificios, pisos, accesos especiales y unidades organizacionales.',
  },
  'personnel.view': {
    label: 'Ver personal',
    description: 'Consultar personas, sus datos y sus medios asignados.',
  },
  'personnel.manage': {
    label: 'Gestionar personal',
    description:
      'Crear y editar personas, sus accesos y sus cambios de estado.',
  },
  'media.view': {
    label: 'Ver medios',
    description: 'Consultar medios, tipos y asignaciones.',
  },
  'media.manage': {
    label: 'Gestionar medios',
    description: 'Crear, asignar, entregar, retirar y dar de baja medios.',
  },
  'responsives.view': {
    label: 'Ver responsivas',
    description: 'Consultar documentos firmados.',
  },
  'responsives.manage': {
    label: 'Gestionar responsivas',
    description: 'Registrar y administrar responsivas.',
  },
  'tickets.view': {
    label: 'Ver tiquets',
    description: 'Consultar tiquets, comentarios y su seguimiento.',
  },
  'tickets.create': {
    label: 'Crear tiquets',
    description: 'Solicitar altas, cambios, bajas y reportes.',
  },
  'tickets.attend': {
    label: 'Atender tiquets',
    description: 'Tomar, pausar, rechazar y resolver tiquets.',
  },
  'audit.view': {
    label: 'Ver auditoría',
    description: 'Consultar el historial de cambios.',
  },
  'audit.purge': {
    label: 'Eliminar auditoría',
    description: 'Borrar eventos de auditoría anteriores a una fecha.',
  },
  'provisional_access.view': {
    label: 'Ver acceso provisional',
    description:
      'Consultar registros, métricas y reportes de acceso provisional.',
  },
  'provisional_access.register': {
    label: 'Registrar acceso provisional',
    description: 'Registrar ingresos sin medio y escanear pases temporales.',
  },
  'provisional_access.manage': {
    label: 'Gestionar acceso provisional',
    description: 'Generar y revocar pases temporales y corregir registros.',
  },
  'legacy_import.manage': {
    label: 'Gestionar migración anterior',
    description:
      'Ejecutar y resolver la importación temporal de datos de la instancia anterior.',
  },
}
