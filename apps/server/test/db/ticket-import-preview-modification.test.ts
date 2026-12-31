import { afterAll, beforeAll, expect, it } from 'vitest'

import { createPerson } from './api-domain-helpers.js'
import {
  adminPost,
  previewSingleRow,
  rowForKey,
  setupPreviewFixture,
  type PreviewFixture,
} from './ticket-import-helpers.js'

let fixture: PreviewFixture

beforeAll(async () => {
  fixture = await setupPreviewFixture()
})

afterAll(async () => {
  await fixture.ctx.close()
})

it('aplica Agregar y Reemplazar pisos conservando el resto del perfil', async () => {
  await createPerson(fixture.ctx, fixture.adminCookie, fixture.base, {
    firstName: 'Acciones',
    lastName: 'Accesos',
    email: 'acciones@example.com',
    employeeNumber: 'AC-1',
    access: {
      floorAccess: [
        {
          mediaTypeId: fixture.base.mediaTypeId,
          floorIds: [fixture.base.floorId],
        },
      ],
      specialAccess: [
        {
          mediaTypeId: fixture.base.mediaTypeId,
          specialAccessIds: [fixture.base.specialAccessId],
        },
      ],
    },
  })
  const added = await previewSingleRow(fixture, 'modification', {
    Apellidos: 'Accesos',
    Nombres: 'Acciones',
    'Acción Tarjeta RFID': 'Agregar',
    'Pisos Tarjeta RFID · Edificio Central': 'Piso 2',
  })
  const addedRow = rowForKey(added, 'modification')
  expect(addedRow.status).toBe('ready')
  expect(addedRow.details.accessChanges).toEqual([
    {
      label: 'Tarjeta RFID · Edificio Central',
      added: ['Piso 2'],
      removed: [],
    },
  ])

  const replaced = await previewSingleRow(fixture, 'modification', {
    Apellidos: 'Accesos',
    Nombres: 'Acciones',
    'Acción Tarjeta RFID': 'Reemplazar',
    'Pisos Tarjeta RFID · Edificio Central': 'Piso 2',
  })
  const replacedRow = rowForKey(replaced, 'modification')
  expect(replacedRow.status).toBe('ready')
  expect(replacedRow.details.accessChanges).toEqual([
    {
      label: 'Tarjeta RFID · Edificio Central',
      added: ['Piso 2'],
      removed: ['Piso 1'],
    },
  ])
})

it('rechaza accesos especiales desconocidos o de otro edificio', async () => {
  await createPerson(fixture.ctx, fixture.adminCookie, fixture.base, {
    firstName: 'Especiales',
    lastName: 'Ajenos',
    email: 'especiales@example.com',
    employeeNumber: 'AC-2',
  })
  const unknown = await previewSingleRow(fixture, 'modification', {
    Apellidos: 'Ajenos',
    Nombres: 'Especiales',
    'Acción accesos especiales Tarjeta RFID': 'Agregar',
    'Accesos especiales Tarjeta RFID · Edificio Central': 'No Existe',
  })
  const unknownRow = rowForKey(unknown, 'modification')
  expect(unknownRow.status).toBe('error')
  expect(
    unknownRow.issues.some((item) => item.message.includes('No Existe')),
  ).toBe(true)

  await adminPost(fixture.ctx, fixture.adminCookie, '/api/special-accesses', {
    buildingId: fixture.secondBuildingId,
    name: 'Especial Ajeno',
  })
  const foreignSpecial = await previewSingleRow(fixture, 'modification', {
    Apellidos: 'Ajenos',
    Nombres: 'Especiales',
    'Acción accesos especiales Tarjeta RFID': 'Agregar',
    'Accesos especiales Tarjeta RFID · Edificio Central': 'Especial Ajeno',
  })
  const foreignRow = rowForKey(foreignSpecial, 'modification')
  expect(foreignRow.status).toBe('error')
  expect(
    foreignRow.issues.some((item) => item.message.includes('Especial Ajeno')),
  ).toBe(true)

  const foreignFloor = await previewSingleRow(fixture, 'modification', {
    Apellidos: 'Ajenos',
    Nombres: 'Especiales',
    'Acción Tarjeta RFID': 'Agregar',
    'Pisos Tarjeta RFID · Edificio Central': 'Piso A',
  })
  expect(rowForKey(foreignFloor, 'modification').status).toBe('error')
})
