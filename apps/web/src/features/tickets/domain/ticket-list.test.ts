import { describe, expect, it } from 'vitest'

import { formatDateTime } from './labels'
import {
  ticketClosure,
  ticketStatusDetail,
  ticketTargetKind,
  ticketTargetLabel,
} from './ticket-list'

const now = Date.parse('2026-01-02T12:00:00.000Z')

describe('destino en lista de tiquets', () => {
  it('resuelve la etiqueta y el tipo de destino', () => {
    expect(ticketTargetLabel({ type: 'creation', targetName: null })).toBe(
      'Nuevo registro',
    )
    expect(
      ticketTargetLabel({ type: 'modification', targetName: 'Ana Pérez' }),
    ).toBe('Ana Pérez')
    expect(ticketTargetLabel({ type: 'modification', targetName: null })).toBe(
      '—',
    )
    expect(
      ticketTargetKind({
        type: 'creation',
        targetPersonId: null,
        targetMediaId: null,
      }),
    ).toBeNull()
    expect(
      ticketTargetKind({
        type: 'modification',
        targetPersonId: 'person-1',
        targetMediaId: null,
      }),
    ).toBe('Persona')
    expect(
      ticketTargetKind({
        type: 'failure_report',
        targetPersonId: null,
        targetMediaId: 'media-1',
      }),
    ).toBe('Medio')
  })
})

describe('estado en lista de tiquets', () => {
  it('muestra antigüedad en activos y actualización en cerrados', () => {
    expect(
      ticketStatusDetail(
        {
          status: 'open',
          createdAt: '2026-01-02T10:00:00.000Z',
          updatedAt: '2026-01-02T11:50:00.000Z',
        },
        now,
      ),
    ).toBe('Abierto hace 2 h')
    const closed = {
      status: 'resolved' as const,
      createdAt: '2026-01-01T10:00:00.000Z',
      updatedAt: '2026-01-02T11:00:00.000Z',
    }
    expect(ticketStatusDetail(closed, now)).toBe(
      `Actualizado ${formatDateTime(closed.updatedAt)}`,
    )
  })
})

describe('cierre en lista de tiquets', () => {
  it('prioriza resultado, pausa y rechazo', () => {
    expect(
      ticketClosure({
        resolutionOutcome: 'created',
        pauseReason: null,
        rejectionReason: null,
      }),
    ).toEqual({ kind: 'outcome', text: 'Persona creada' })
    expect(
      ticketClosure({
        resolutionOutcome: null,
        pauseReason: 'Falta responsiva',
        rejectionReason: null,
      }),
    ).toEqual({ kind: 'reason', text: 'Pausa: Falta responsiva' })
    expect(
      ticketClosure({
        resolutionOutcome: null,
        pauseReason: null,
        rejectionReason: 'No procede',
      }),
    ).toEqual({ kind: 'reason', text: 'Rechazo: No procede' })
    expect(
      ticketClosure({
        resolutionOutcome: null,
        pauseReason: null,
        rejectionReason: null,
      }),
    ).toBeNull()
  })
})
