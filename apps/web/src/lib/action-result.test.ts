import { describe, expect, it } from 'vitest'
import { z } from 'zod'

import { parseActionOutcome, parseTicketResponseId } from './action-result'

describe('resultado de acciones', () => {
  it('devuelve los datos directos cuando la acción no crea tiquet', () => {
    const outcome = parseActionOutcome(
      { result: 'direct', id: 'person-1', firstName: 'Ana' },
      (value) =>
        z.object({ id: z.string(), firstName: z.string() }).parse(value),
    )
    expect(outcome).toEqual({
      kind: 'direct',
      data: { id: 'person-1', firstName: 'Ana' },
    })
  })

  it('devuelve el identificador del tiquet cuando la acción lo crea', () => {
    const outcome = parseActionOutcome(
      { result: 'ticket', ticket: { id: 'ticket-1', type: 'creation' } },
      () => {
        throw new Error('No debe parsear como directo')
      },
    )
    expect(outcome).toEqual({ kind: 'ticket', ticketId: 'ticket-1' })
  })

  it('lee el identificador de una respuesta de solo tiquet', () => {
    expect(
      parseTicketResponseId({ result: 'ticket', ticket: { id: 'ticket-2' } }),
    ).toBe('ticket-2')
  })
})
