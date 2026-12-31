import { afterAll, beforeAll, expect, it } from 'vitest'

import { createScopedUser } from './api-helpers.js'
import { createPerson } from './api-domain-helpers.js'
import {
  getTemplateWorkbook,
  previewWorkbook,
  setTemplateRow,
  setupPreviewFixture,
  type PreviewFixture,
} from './ticket-import-helpers.js'

let fixture: PreviewFixture
let mediaCookie: string

beforeAll(async () => {
  fixture = await setupPreviewFixture()
  const requester = await createScopedUser(fixture.ctx, fixture.adminCookie, {
    email: 'preview-duplicates@example.com',
    password: 'contraseña-preview-dup-1',
    roleName: 'Solicitante importación duplicados',
    capabilities: ['tickets.create'],
    scopeEntries: [{ kind: 'location', id: fixture.base.buildingId }],
  })
  mediaCookie = requester.cookie
})

afterAll(async () => {
  await fixture.ctx.close()
})

it('marca filas duplicadas dentro del archivo', async () => {
  await createPerson(fixture.ctx, fixture.adminCookie, fixture.base, {
    firstName: 'Duplicado',
    lastName: 'Archivo',
    email: 'dupfile@example.com',
    employeeNumber: 'D-100',
    access: {
      floorAccess: [
        {
          mediaTypeId: fixture.base.mediaTypeId,
          floorIds: [fixture.base.floorId],
        },
      ],
      specialAccessIds: [],
    },
  })
  const workbook = await getTemplateWorkbook(fixture.ctx, mediaCookie)
  const values = {
    Apellidos: 'Archivo',
    Nombres: 'Duplicado',
    'Tipo de medio': 'Tarjeta RFID',
  }
  setTemplateRow(workbook, 'assignment', values, 5)
  setTemplateRow(workbook, 'assignment', values, 6)
  const preview = await previewWorkbook(fixture.ctx, mediaCookie, workbook)
  const second = preview.rows.find((row) => row.rowNumber === 6)
  expect(second?.status).toBe('warning')
  expect(
    second?.issues.some(
      (item) => item.code === 'duplicate_in_file' && item.message.includes('5'),
    ),
  ).toBe(true)
})
