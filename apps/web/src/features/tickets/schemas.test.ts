import { describe, expect, it } from 'vitest'

import {
  resolveFormSchema,
  ticketCreateFormSchema,
  ticketDetailSchema,
  ticketOptionsSchema,
  ticketSearchSchema,
} from './schemas'

const baseTicket = {
  id: '6d4f2a2e-8f53-4d68-9e26-b4a2d6a6f001',
  type: 'modification',
  status: 'open',
  requesterId: '6d4f2a2e-8f53-4d68-9e26-b4a2d6a6f002',
  requesterName: 'Administradora Inicial',
  targetName: 'Ana Pérez',
  targetPersonId: '6d4f2a2e-8f53-4d68-9e26-b4a2d6a6f003',
  targetMediaId: null,
  description: 'Cambio de puesto',
  requestData: { changes: { position: 'Supervisor' } },
  resolutionOutcome: null,
  pauseReason: null,
  rejectionReason: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
}

describe('búsqueda y alta de tiquetes', () => {
  it('normaliza filtros inválidos de búsqueda', () => {
    expect(ticketSearchSchema.parse({})).toMatchObject({
      page: 1,
      status: '',
      type: '',
    })
    expect(
      ticketSearchSchema.parse({ page: '2', status: 'open', type: 'block' }),
    ).toMatchObject({ page: 2, status: 'open', type: 'block' })
    expect(ticketSearchSchema.parse({ status: 'inventado' }).status).toBe('')
  })

  it('valida el destino requerido según el tipo al crear', () => {
    expect(
      ticketCreateFormSchema.safeParse({
        type: 'modification',
        targetPersonId: '',
        targetMediaId: '',
        description: '',
      }).success,
    ).toBe(false)
    expect(
      ticketCreateFormSchema.safeParse({
        type: 'failure_report',
        targetPersonId: '',
        targetMediaId: '',
        description: '',
      }).success,
    ).toBe(false)
    expect(
      ticketCreateFormSchema.safeParse({
        type: 'failure_report',
        targetPersonId: '',
        targetMediaId: baseTicket.id,
        description: 'No abre',
      }).success,
    ).toBe(true)
  })
})

describe('resolución y detalle de tiquetes', () => {
  it('valida campos obligatorios para resolver según el tipo', () => {
    expect(
      resolveFormSchema('termination').safeParse({
        outcome: 'terminated',
        mediaAction: '',
        replacementMediaId: '',
      }).success,
    ).toBe(false)
    expect(
      resolveFormSchema('replacement').safeParse({
        outcome: 'replaced',
        mediaAction: '',
        replacementMediaId: '',
      }).success,
    ).toBe(false)
    expect(
      resolveFormSchema('failure_report').safeParse({
        outcome: 'repaired',
        mediaAction: '',
        replacementMediaId: '',
      }).success,
    ).toBe(true)
  })

  it('lee detalle con comentarios y adjuntos', () => {
    const parsed = ticketDetailSchema.parse({
      ...baseTicket,
      comments: [
        {
          id: 'comment-1',
          ticketId: baseTicket.id,
          authorId: baseTicket.requesterId,
          body: 'Listo',
          createdAt: baseTicket.createdAt,
        },
      ],
      attachments: [
        {
          id: 'attachment-1',
          ticketId: baseTicket.id,
          mimeType: 'application/pdf',
          byteSize: 120,
          uploadedBy: baseTicket.requesterId,
          createdAt: baseTicket.createdAt,
        },
      ],
    })
    expect(parsed.comments).toHaveLength(1)
    expect(parsed.attachments[0]?.byteSize).toBe(120)
    expect(parsed.requesterName).toBe('Administradora Inicial')
    expect(parsed.targetName).toBe('Ana Pérez')
  })
})

describe('reposición de tiquetes', () => {
  it('valida medio anterior, reemplazo y destino', () => {
    const base = {
      outcome: 'replaced',
      mediaAction: '',
      oldMediaId: '6d4f2a2e-8f53-4d68-9e26-b4a2d6a6f003',
      oldMediaAction: 'return',
      replacementMediaId: '6d4f2a2e-8f53-4d68-9e26-b4a2d6a6f004',
    }
    expect(resolveFormSchema('replacement').safeParse(base).success).toBe(true)
    expect(
      resolveFormSchema('replacement').safeParse({
        ...base,
        oldMediaAction: '',
      }).success,
    ).toBe(false)
    expect(
      resolveFormSchema('replacement').safeParse({
        ...base,
        oldMediaId: '',
      }).success,
    ).toBe(false)
  })
})

describe('opciones de tiquetes', () => {
  it('lee opciones con estructuras y catálogos acotados', () => {
    const parsed = ticketOptionsSchema.parse({
      people: [
        {
          id: 'person-1',
          fullName: 'Ana Pérez',
          administrativeStatus: 'active',
        },
      ],
      media: [
        {
          id: 'media-1',
          identifier: null,
          mediaTypeId: 'type-1',
          mediaTypeName: 'Tarjeta RFID',
          mediaTypeColor: 'blue',
          status: 'available',
        },
      ],
      locationNodes: [
        {
          id: 'building-1',
          parentId: null,
          nodeTypeId: 'type-1',
          semanticKind: 'building',
          name: 'Edificio Central',
          hasAccessControl: true,
          isActive: true,
        },
      ],
      organizationalUnits: [
        {
          id: 'unit-1',
          parentId: null,
          unitTypeId: 'unit-type-1',
          name: 'Dirección',
          isActive: true,
        },
      ],
      schedules: [
        { id: 'schedule-1', name: 'Lunes a viernes', days: [1, 2, 3, 4, 5] },
      ],
    })
    expect(parsed.people).toHaveLength(1)
    expect(parsed.locationNodes[0]?.name).toBe('Edificio Central')
    expect(parsed.organizationalUnits[0]?.name).toBe('Dirección')
    expect(parsed.schedules[0]?.name).toBe('Lunes a viernes')
  })
})
