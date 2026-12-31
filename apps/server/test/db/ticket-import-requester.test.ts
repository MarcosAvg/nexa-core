import { sql } from 'drizzle-orm'
import { afterAll, beforeAll, expect, it } from 'vitest'

import {
  HEADER_ROW,
  IMPORT_SHEET_LABELS,
} from '../../src/tickets/import/contract.js'
import type { ImportCommitResult } from '../../src/tickets/import/dto.js'
import { assertStatus, cookieHeaders } from './api-helpers.js'
import { assignMedia, createMedia, createPerson } from './api-domain-helpers.js'
import {
  getTemplateWorkbook,
  previewWorkbook,
  setTemplateRow,
  setupPreviewFixture,
  workbookBase64,
  type PreviewFixture,
} from './ticket-import-helpers.js'

let fixture: PreviewFixture

beforeAll(async () => {
  fixture = await setupPreviewFixture()
})

afterAll(async () => {
  await fixture.ctx.close()
})

function headersOf(workbook: Awaited<ReturnType<typeof getTemplateWorkbook>>) {
  return (sheetKey: 'termination' | 'replacement'): string[] => {
    const sheet = workbook.getWorksheet(IMPORT_SHEET_LABELS[sheetKey])
    if (!sheet) throw new Error(`Missing sheet ${sheetKey}`)
    const headers: string[] = []
    sheet.getRow(HEADER_ROW).eachCell((cell) => {
      headers.push(String(cell.value ?? ''))
    })
    return headers
  }
}

it('deja bajas y reposiciones solo con datos de solicitante', async () => {
  const workbook = await getTemplateWorkbook(
    fixture.ctx,
    fixture.requesterCookie,
  )
  const headers = headersOf(workbook)
  expect(headers('termination')).not.toContain('Destino de medios *')
  expect(headers('replacement')).toEqual(
    expect.arrayContaining(['Motivo *', 'Folio medio anterior *']),
  )
  expect(headers('replacement')).not.toContain('Folio medio de reemplazo *')
  expect(headers('replacement')).not.toContain('Destino del medio anterior *')
})

function replacementValues(): Record<string, string> {
  return {
    Apellidos: 'Reposición',
    Nombres: 'Solicitante',
    'Tipo de medio': 'Tarjeta RFID',
    'Folio medio anterior': 'REQ-OLD-1',
    Motivo: 'Daño',
    Observaciones: 'Se rompió la tarjeta',
  }
}

function terminationValues(): Record<string, string> {
  return {
    Apellidos: 'Reposición',
    Nombres: 'Solicitante',
    Observaciones: 'Fin de contrato',
  }
}

async function previewAndCommit(
  workbook: Awaited<ReturnType<typeof getTemplateWorkbook>>,
) {
  const preview = await previewWorkbook(
    fixture.ctx,
    fixture.requesterCookie,
    workbook,
  )
  expect(preview.rows.map((row) => row.status)).toEqual(['ready', 'ready'])
  const fileBase64 = await workbookBase64(workbook)
  const response = await fixture.ctx.app.inject({
    method: 'POST',
    url: '/api/tickets/import/commit',
    headers: cookieHeaders(fixture.requesterCookie),
    payload: {
      fileName: 'plantilla.xlsx',
      fileBase64,
      selected: preview.rows.map((row) => row.key),
      decisions: {},
    },
  })
  assertStatus(response, 200, 'commit requester')
  return response.json<ImportCommitResult>()
}

it('crea tiquets de reposición y baja con request_data mínimo', async () => {
  const ownerId = await createPerson(
    fixture.ctx,
    fixture.adminCookie,
    fixture.base,
    {
      firstName: 'Solicitante',
      lastName: 'Reposición',
      email: 'solicitante.rep@example.com',
      employeeNumber: 'REQ-1',
    },
  )
  const oldMediaId = await createMedia(
    fixture.ctx,
    fixture.adminCookie,
    fixture.base,
    { identifier: 'REQ-OLD-1' },
  )
  await assignMedia(fixture.ctx, fixture.adminCookie, oldMediaId, ownerId)
  const workbook = await getTemplateWorkbook(
    fixture.ctx,
    fixture.requesterCookie,
  )
  setTemplateRow(workbook, 'replacement', replacementValues(), 5)
  setTemplateRow(workbook, 'termination', terminationValues(), 5)
  const result = await previewAndCommit(workbook)
  expect(result.created).toBe(2)
  const stored = await fixture.ctx.db.execute(sql`
    select type, request_data, description
    from public.tickets
    where requester_id = ${fixture.requesterId}
      and type in ('replacement', 'termination')
    order by type
  `)
  const tickets = stored.rows as Array<{
    type: string
    request_data: Record<string, unknown>
    description: string | null
  }>
  expect(tickets).toHaveLength(2)
  const replacement = tickets.find((item) => item.type === 'replacement')
  const termination = tickets.find((item) => item.type === 'termination')
  expect(replacement?.request_data).toEqual({
    oldMediaId,
    reason: 'damage',
  })
  expect(replacement?.description).toBe('Se rompió la tarjeta')
  expect(termination?.request_data).toEqual({})
  expect(termination?.description).toBe('Fin de contrato')
})
