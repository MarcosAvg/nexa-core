import { afterAll, beforeAll, expect, it } from 'vitest'

import {
  assertStatus,
  cookieHeaders,
  createScopedUser,
  setupAdmin,
} from './api-helpers.js'
import { addDirectoryContact, directoryGet } from './directory-test-helpers.js'
import {
  loadWorkbook,
  seedFixture,
  sheetValues,
} from './filters-exports-fixtures.js'
import { prepareTestDatabase, type TestContext } from './helpers.js'

let ctx: TestContext
let adminCookie: string
let f: Awaited<ReturnType<typeof seedFixture>>

beforeAll(async () => {
  ctx = await prepareTestDatabase()
  adminCookie = await setupAdmin(ctx)
  f = await seedFixture(ctx, adminCookie)
  const phone = await ctx.app.inject({
    method: 'PATCH',
    url: `/api/personnel/${f.anaId}`,
    headers: cookieHeaders(adminCookie),
    payload: { phone: '812 020 1182' },
  })
  assertStatus(phone, 200, 'set Ana phone')
  assertStatus(
    await addDirectoryContact(ctx, adminCookie, f.anaId),
    201,
    'add Ana',
  )
  assertStatus(
    await addDirectoryContact(ctx, adminCookie, f.betoId),
    201,
    'add Beto',
  )
})

afterAll(async () => {
  await ctx.close()
})

async function exportSheet(url: string, cookie = adminCookie) {
  const response = await directoryGet(ctx, cookie, url)
  assertStatus(response, 200, `GET ${url}`)
  const workbook = await loadWorkbook(response.rawPayload)
  const sheet = workbook.getWorksheet('Directorio de contactos')
  if (!sheet) throw new Error('Expected directorio worksheet')
  return { response, values: sheetValues(sheet) }
}

it('exporta el directorio filtrado, con encabezados y respetando alcance', async () => {
  const { response, values } = await exportSheet(
    `/api/directory-contacts/export?buildingId=${f.base.buildingId}`,
  )
  expect(response.headers['content-type']).toContain(
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  )
  expect(response.headers['content-disposition']).toContain(
    'Directorio_Contactos_',
  )
  expect(values[1]?.join(' ')).toContain('Filtros: Edificio')
  expect(values[1]?.join(' ')).toContain('1 contacto')
  expect(values[2]).toEqual(
    expect.arrayContaining([
      'IDENTIFICACIÓN',
      'ADSCRIPCIÓN',
      'UBICACIÓN',
      'CONTACTO',
    ]),
  )
  expect(values[3]).toEqual(
    expect.arrayContaining([
      'Nombre(s)',
      'Unidad organizacional',
      'Edificio',
      'Piso base',
      'Teléfono',
      'Correo',
    ]),
  )
  const dataText = values
    .slice(4)
    .map((row) => row.join(' '))
    .join(' | ')
  expect(dataText).toContain('Ana')
  expect(dataText).toContain('812 020 1182')
  expect(dataText).toContain('Edificio Central')
  expect(dataText).not.toContain('Beto')

  const viewer = await createScopedUser(ctx, adminCookie, {
    email: 'viewer.directory.export@example.com',
    password: 'contraseña-directorio-3',
    roleName: 'Visor exportación directorio',
    capabilities: ['personnel.view'],
    scopeEntries: [{ kind: 'location', id: f.base.buildingId }],
  })
  const scoped = await exportSheet(
    '/api/directory-contacts/export',
    viewer.cookie,
  )
  const scopedText = scoped.values
    .slice(4)
    .map((row) => row.join(' '))
    .join(' | ')
  expect(scopedText).toContain('Ana')
  expect(scopedText).not.toContain('Beto')
})
