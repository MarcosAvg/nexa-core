import { describe, expect, it } from 'vitest'

import type { AuditEvent } from '../schemas'
import {
  auditActivity,
  auditActorName,
  auditDetails,
  auditEntityLabel,
} from './presentation'

const baseEvent: AuditEvent = {
  id: 1,
  actorId: 'user-1',
  actorName: 'Ana Pérez',
  actorEmail: 'ana@example.com',
  entityType: 'personnel',
  entityId: 'person-1',
  entityLabel: 'Juan López',
  action: 'updated',
  data: {
    position: 'Guardia',
    roleId: 'role-1',
    passwordChanged: true,
    status: 'active',
  },
  ticketId: null,
  inventoryActionId: null,
  createdAt: '2026-01-01T00:00:00.000Z',
}

describe('presentación de auditoría', () => {
  it('arma frases legibles de actividad', () => {
    expect(auditActivity(baseEvent)).toBe('Actualizó al personal Juan López')
    expect(
      auditActivity({
        action: 'purged',
        entityType: 'audit_event',
        entityLabel: null,
      }),
    ).toBe('Purgó los eventos de auditoría')
    expect(
      auditActivity({
        action: 'created',
        entityType: 'desconocido',
        entityLabel: null,
      }),
    ).toBe('Creó el registro')
  })

  it('usa el nombre del actor y cae al correo o texto genérico', () => {
    expect(auditActorName(baseEvent)).toBe('Ana Pérez')
    expect(
      auditActorName({ ...baseEvent, actorName: null, actorEmail: 'a@b.c' }),
    ).toBe('a@b.c')
    expect(
      auditActorName({ ...baseEvent, actorName: null, actorEmail: null }),
    ).toBe('Usuario desconocido')
  })

  it('traduce detalles y oculta identificadores técnicos', () => {
    expect(auditDetails(baseEvent)).toEqual([
      { label: 'Puesto', value: 'Guardia' },
      { label: 'Contraseña actualizada', value: 'Sí' },
      { label: 'Estado', value: 'Activo' },
    ])
    expect(
      auditDetails({
        ...baseEvent,
        data: {
          statusAtRegistration: 'delivered',
          capabilityCodes: ['tickets.view', 'media.manage'],
          personId: '00000000-0000-4000-8000-000000000000',
        },
      }),
    ).toEqual([
      { label: 'Estado del medio al registrar', value: 'Entregado' },
      {
        label: 'Capacidades',
        value: 'Ver tiquets, Administrar medios',
      },
    ])
  })

  it('etiqueta módulos conocidos y desconocidos', () => {
    expect(auditEntityLabel('access_media')).toBe('Medios de acceso')
    expect(auditEntityLabel('otro')).toBe('Otros registros')
  })
})

describe('auditoría del directorio de contactos', () => {
  it('etiqueta y frase legibles', () => {
    expect(auditEntityLabel('directory_contact')).toBe(
      'Directorio de contactos',
    )
    expect(
      auditActivity({
        action: 'created',
        entityType: 'directory_contact',
        entityLabel: 'Ana Pérez',
      }),
    ).toBe('Creó el contacto del directorio de Ana Pérez')
  })
})
