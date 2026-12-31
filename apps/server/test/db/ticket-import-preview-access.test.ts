import { afterAll, beforeAll, expect, it } from 'vitest'

import { createScopedUser } from './api-helpers.js'
import { createPerson } from './api-domain-helpers.js'
import {
  previewRowForCookie,
  previewSingleRow,
  rowForKey,
  setupPreviewFixture,
  type PreviewFixture,
} from './ticket-import-helpers.js'

let fixture: PreviewFixture
let mediaCookie: string

beforeAll(async () => {
  fixture = await setupPreviewFixture()
  const requester = await createScopedUser(fixture.ctx, fixture.adminCookie, {
    email: 'preview-assignment-access@example.com',
    password: 'contraseña-preview-access-1',
    roleName: 'Solicitante importación accesos',
    capabilities: ['tickets.create'],
    scopeEntries: [{ kind: 'location', id: fixture.base.buildingId }],
  })
  mediaCookie = requester.cookie
})

afterAll(async () => {
  await fixture.ctx.close()
})

function mediaPreview(
  values: Record<string, string>,
  decisions: Parameters<typeof previewSingleRow>[3] = {},
) {
  return previewRowForCookie({
    fixture,
    cookie: mediaCookie,
    sheet: 'assignment',
    values,
    decisions,
  })
}

it('rechaza asignaciones sin accesos del tipo de medio', async () => {
  await createPerson(fixture.ctx, fixture.adminCookie, fixture.base, {
    firstName: 'Asignación',
    lastName: 'Válida',
    email: 'asignacion.valida@example.com',
    employeeNumber: 'A-200',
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
  await createPerson(fixture.ctx, fixture.adminCookie, fixture.base, {
    firstName: 'Asignación',
    lastName: 'Sin Accesos',
    email: 'sin.accesos.import@example.com',
    employeeNumber: 'A-202',
  })
  const noAccess = await mediaPreview({
    Apellidos: 'Sin Accesos',
    Nombres: 'Asignación',
    'Tipo de medio': 'Tarjeta RFID',
  })
  const noAccessRow = rowForKey(noAccess, 'assignment')
  expect(noAccessRow.status).toBe('error')
  expect(
    noAccessRow.issues.some((item) => item.code === 'access_required'),
  ).toBe(true)

  const otherType = await mediaPreview({
    Apellidos: 'Válida',
    Nombres: 'Asignación',
    'Tipo de medio': 'Tarjeta KONE',
  })
  expect(
    rowForKey(otherType, 'assignment').issues.some(
      (item) => item.code === 'access_required',
    ),
  ).toBe(true)
})

it('permite asignación cuando la persona ya tiene accesos del tipo', async () => {
  const rows = await mediaPreview({
    Apellidos: 'Válida',
    Nombres: 'Asignación',
    'Tipo de medio': 'Tarjeta RFID',
  })
  expect(rowForKey(rows, 'assignment').status).toBe('ready')
})
