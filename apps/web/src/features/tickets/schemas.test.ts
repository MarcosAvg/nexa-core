import { describe, expect, it } from 'vitest'

import {
  resolveFormSchema,
  ticketDetailSchema,
  ticketMediaOptionsSchema,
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
  resolutionData: {},
  attendingById: null,
  attendingByName: null,
  resolutionOutcome: null,
  pauseReason: null,
  rejectionReason: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  attendingOwnerEligible: true,
}

describe('búsqueda de tiquets', () => {
  it('normaliza filtros inválidos de búsqueda', () => {
    expect(ticketSearchSchema.parse({})).toMatchObject({
      page: 1,
      status: [],
      type: [],
    })
    expect(
      ticketSearchSchema.parse({
        page: '2',
        status: 'open,paused',
        type: 'block,assignment',
        search: 'TAR-1',
      }),
    ).toMatchObject({
      page: 2,
      status: ['open', 'paused'],
      type: ['block', 'assignment'],
      search: 'TAR-1',
    })
    expect(ticketSearchSchema.parse({ status: 'inventado' }).status).toEqual([])
  })
})

describe('formulario de resolución de tiquets', () => {
  it('valida campos obligatorios para resolver según el tipo', () => {
    expect(
      resolveFormSchema('termination').safeParse({
        mediaAction: '',
        replacementMediaId: '',
      }).success,
    ).toBe(false)
    expect(
      resolveFormSchema('termination').safeParse({
        mediaAction: 'return',
        replacementMediaId: '',
      }).success,
    ).toBe(true)
    expect(
      resolveFormSchema('replacement').safeParse({
        mediaAction: '',
        replacementMediaId: '',
      }).success,
    ).toBe(false)
  })

  it('exige un resultado coherente en reportes de falla', () => {
    expect(
      resolveFormSchema('failure_report').safeParse({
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
    expect(
      resolveFormSchema('failure_report').safeParse({
        outcome: 'replaced',
        mediaAction: '',
        replacementMediaId: '',
      }).success,
    ).toBe(false)
    expect(
      resolveFormSchema('failure_report').safeParse({
        outcome: 'no_change',
        mediaAction: '',
        replacementMediaId: '6d4f2a2e-8f53-4d68-9e26-b4a2d6a6f004',
      }).success,
    ).toBe(false)
  })
})

describe('detalle de tiquets', () => {
  it('lee detalle con comentarios', () => {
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
      timeline: [
        {
          id: 1,
          action: 'created',
          actorId: baseTicket.requesterId,
          actorName: baseTicket.requesterName,
          entityType: 'ticket',
          data: { type: 'modification' },
          createdAt: baseTicket.createdAt,
        },
      ],
      warnings: [],
    })
    expect(parsed.comments).toHaveLength(1)
    expect(parsed.timeline).toHaveLength(1)
    expect(parsed.requesterName).toBe('Administradora Inicial')
    expect(parsed.targetName).toBe('Ana Pérez')
  })
})

describe('reposición de tiquets', () => {
  it('valida medio anterior, reemplazo y destino', () => {
    const base = {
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

const ticketMediaTypes = [
  {
    id: 'type-1',
    name: 'Tarjeta RFID',
    color: 'blue',
    isActive: true,
    requiresProgramming: false,
    requiresResponsiva: true,
    requiresIdentifier: false,
  },
]

describe('opciones de tiquets', () => {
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
          name: 'Dirección',
          isActive: true,
        },
      ],
      schedules: [
        { id: 'schedule-1', name: 'Lunes a viernes', days: [1, 2, 3, 4, 5] },
      ],
      mediaTypes: ticketMediaTypes,
    })
    expect(parsed.people).toHaveLength(1)
    expect(parsed.locationNodes[0]?.name).toBe('Edificio Central')
    expect(parsed.organizationalUnits[0]?.name).toBe('Dirección')
    expect(parsed.schedules[0]?.name).toBe('Lunes a viernes')
    expect(parsed.mediaTypes[0]?.name).toBe('Tarjeta RFID')
  })
})

describe('medios asignables de tiquets', () => {
  it('lee medios asignables con sus banderas funcionales', () => {
    const parsed = ticketMediaOptionsSchema.parse({
      items: [
        {
          id: 'media-1',
          identifier: 'TAR-001',
          mediaTypeId: 'type-1',
          mediaTypeName: 'Tarjeta RFID',
          mediaTypeColor: 'blue',
          status: 'available',
          typeBuildingIds: ['building-1'],
          requiresProgramming: false,
          requiresResponsiva: true,
        },
      ],
    })
    expect(parsed.items[0]?.typeBuildingIds).toEqual(['building-1'])
    expect(parsed.items[0]?.requiresResponsiva).toBe(true)
  })
})
