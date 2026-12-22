import { describe, expect, it } from 'vitest'

import {
  resolveFormSchema,
  ticketCreateFormSchema,
  ticketDetailSchema,
  ticketSearchSchema,
} from './schemas'

const baseTicket = {
  id: '6d4f2a2e-8f53-4d68-9e26-b4a2d6a6f001',
  type: 'modification',
  status: 'open',
  requesterId: '6d4f2a2e-8f53-4d68-9e26-b4a2d6a6f002',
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
  })
})
