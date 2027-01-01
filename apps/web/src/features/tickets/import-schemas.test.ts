import { expect, it } from 'vitest'

import { importCommitResultSchema, importPreviewSchema } from './import-schemas'

it('parsea un preview completo', () => {
  const preview = {
    requesters: [
      {
        id: 'user-1',
        fullName: 'Sofía Ramírez',
        email: 'solicitante@example.com',
      },
    ],
    rows: [
      {
        key: 'creation:5',
        sheet: 'creation',
        rowNumber: 5,
        status: 'warning',
        summary: 'Pérez, Ana',
        issues: [
          {
            code: 'duplicate_person',
            severity: 'warning',
            message: 'Duplicado',
          },
        ],
        candidates: [
          {
            id: 'person-1',
            fullName: 'Ana Pérez',
            employeeNumber: 'A-1',
            email: 'ana@example.com',
            unitName: 'Dirección',
            buildingName: 'Edificio',
            administrativeStatus: 'active',
          },
        ],
        details: {
          entries: [{ label: 'Edificio', value: 'Edificio Central' }],
          changes: [{ label: 'Puesto', current: 'Guardia', next: 'Jefe' }],
          accessChanges: [
            { label: 'Tarjeta RFID', added: ['Piso 2'], removed: ['Piso 1'] },
          ],
        },
        duplicateTickets: [
          {
            id: 'ticket-1',
            status: 'open',
            createdAt: '2026-12-30T00:00:00.000Z',
          },
        ],
      },
    ],
  }
  const parsed = importPreviewSchema.parse(preview)
  expect(parsed.rows[0]?.status).toBe('warning')
  expect(parsed.rows[0]?.details.accessChanges?.[0]?.added).toEqual(['Piso 2'])
  expect(parsed.requesters[0]?.email).toBe('solicitante@example.com')
})

it('rechaza fila sin key o status', () => {
  expect(() =>
    importPreviewSchema.parse({
      rows: [{ sheet: 'creation', rowNumber: 5 }],
    }),
  ).toThrow()
  expect(() =>
    importPreviewSchema.parse({
      rows: [{ key: 'creation:5', sheet: 'creation', rowNumber: 5 }],
    }),
  ).toThrow()
})

it('parsea resultado de commit con éxitos y fallos', () => {
  const result = importCommitResultSchema.parse({
    created: 1,
    failed: 1,
    rows: [
      {
        key: 'creation:5',
        sheet: 'creation',
        rowNumber: 5,
        status: 'created',
        ticketId: 'ticket-1',
        duplicates: [],
      },
      {
        key: 'creation:6',
        sheet: 'creation',
        rowNumber: 6,
        status: 'failed',
        message: 'Falta Apellidos',
      },
    ],
  })
  expect(result.created).toBe(1)
  expect(result.rows[1]?.message).toBe('Falta Apellidos')
})
