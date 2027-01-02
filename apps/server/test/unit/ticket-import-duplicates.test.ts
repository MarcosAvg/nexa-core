import { expect, it } from 'vitest'

import type { AnalyzedImportRow } from '../../src/tickets/import/analyze-shared.js'
import type { ImportSheet } from '../../src/tickets/import/contract.js'
import { markFileDuplicates } from '../../src/tickets/import/duplicates.js'
import type { TicketCreateInput } from '../../src/tickets/schemas.js'

function row(
  sheet: ImportSheet,
  rowNumber: number,
  input: TicketCreateInput,
): AnalyzedImportRow {
  return {
    dto: {
      key: `${sheet}:${rowNumber}`,
      sheet,
      rowNumber,
      status: 'ready',
      summary: `Fila ${rowNumber}`,
      issues: [],
      candidates: [],
      details: { entries: [] },
      duplicateTickets: [],
    },
    input,
  }
}

it('marca duplicados de creación por correo o nombre normalizado', () => {
  const rows = [
    row('creation', 5, {
      type: 'creation',
      requestData: {
        email: 'ANA@example.com',
        firstName: 'Ana',
        lastName: 'Pérez',
      },
    }),
    row('creation', 6, {
      type: 'creation',
      requestData: {
        email: 'ana@example.com',
        firstName: 'Otra',
        lastName: 'Persona',
      },
    }),
    row('creation', 7, {
      type: 'creation',
      requestData: { firstName: 'ANA', lastName: 'PEREZ' },
    }),
  ]
  markFileDuplicates(rows)
  expect(rows[0]?.dto.issues).toHaveLength(0)
  expect(rows[1]?.dto.status).toBe('warning')
  expect(rows[1]?.dto.issues[0]?.code).toBe('duplicate_in_file')
  expect(rows[1]?.dto.issues[0]?.message).toContain('5')
  expect(rows[2]?.dto.status).toBe('warning')
  expect(rows[2]?.dto.issues[0]?.message).toContain('5')
})

it('marca duplicados de creación con una diferencia de un carácter', () => {
  const rows = [
    row('creation', 5, {
      type: 'creation',
      requestData: { firstName: 'Ana', lastName: 'Pérez' },
    }),
    row('creation', 6, {
      type: 'creation',
      requestData: { firstName: 'Ani', lastName: 'Pérez' },
    }),
  ]
  markFileDuplicates(rows)
  const duplicate = rows[1]?.dto.issues[0]
  expect(rows[1]?.dto.status).toBe('warning')
  expect(duplicate?.code).toBe('duplicate_in_file')
  expect(duplicate?.message).toContain('5')
})

it('marca asignaciones duplicadas solo con misma persona y tipo de medio', () => {
  const rows = [
    row('assignment', 5, {
      type: 'assignment',
      targetPersonId: 'person-1',
      requestData: { mediaTypeId: 'type-1' },
    }),
    row('assignment', 6, {
      type: 'assignment',
      targetPersonId: 'person-1',
      requestData: { mediaTypeId: 'type-1' },
    }),
    row('assignment', 7, {
      type: 'assignment',
      targetPersonId: 'person-1',
      requestData: { mediaTypeId: 'type-2' },
    }),
  ]
  markFileDuplicates(rows)
  expect(rows[1]?.dto.issues[0]?.code).toBe('duplicate_in_file')
  expect(rows[2]?.dto.issues).toHaveLength(0)
})

it('no marca filas de distinto tipo con el mismo destino', () => {
  const rows = [
    row('termination', 5, {
      type: 'termination',
      targetPersonId: 'person-1',
      requestData: {},
    }),
    row('block', 6, {
      type: 'block',
      targetPersonId: 'person-1',
      requestData: {},
    }),
  ]
  markFileDuplicates(rows)
  expect(rows[0]?.dto.issues).toHaveLength(0)
  expect(rows[1]?.dto.issues).toHaveLength(0)
})
