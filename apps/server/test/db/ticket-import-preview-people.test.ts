import { afterAll, beforeAll, expect, it } from 'vitest'

import { assertStatus, cookieHeaders } from './api-helpers.js'
import { createPerson, personPayload } from './api-domain-helpers.js'
import {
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

it('resuelve persona ambigua con decisión', async () => {
  const firstId = await createPerson(
    fixture.ctx,
    fixture.adminCookie,
    fixture.base,
    {
      firstName: 'Luis',
      lastName: 'Gómez',
      position: 'Guardia',
      employeeNumber: 'E-601',
      email: 'luis1@example.com',
    },
  )
  await createPerson(fixture.ctx, fixture.adminCookie, fixture.base, {
    firstName: 'Luis',
    lastName: 'Gómez',
    position: 'Operador',
    employeeNumber: 'E-602',
    email: 'luis2@example.com',
  })
  const values = {
    Apellidos: 'Gómez',
    Nombres: 'Luis',
    'Nuevo puesto o función': 'Jefe',
  }
  const rows = await previewSingleRow(fixture, 'modification', values)
  const row = rowForKey(rows, 'modification')
  expect(row.status).toBe('needs_resolution')
  expect(row.candidates).toHaveLength(2)
  expect(row.candidates.map((candidate) => candidate.id)).toContain(firstId)

  const decisions = { [row.key]: { targetPersonId: firstId } }
  const resolvedRows = await previewSingleRow(
    fixture,
    'modification',
    values,
    decisions,
  )
  const resolved = rowForKey(resolvedRows, 'modification')
  expect(resolved.status).toBe('ready')
  expect(resolved.details.changes?.[0]).toMatchObject({
    current: 'Guardia',
    next: 'Jefe',
  })
})

it('avisa baja y bloqueo ya aplicados', async () => {
  const toTerminate = await createPerson(
    fixture.ctx,
    fixture.adminCookie,
    fixture.base,
    {
      firstName: 'Teresa',
      lastName: 'Baja',
      email: 'teresa@example.com',
      employeeNumber: 'E-700',
    },
  )
  const terminate = await fixture.ctx.app.inject({
    method: 'POST',
    url: `/api/personnel/${toTerminate}/terminate`,
    headers: cookieHeaders(fixture.adminCookie),
    payload: { mediaAction: 'retire' },
  })
  assertStatus(terminate, 200, 'terminate person')
  const terminationRows = await previewSingleRow(fixture, 'termination', {
    Apellidos: 'Baja',
    Nombres: 'Teresa',
    Observaciones: 'Fin de contrato',
  })
  const termination = rowForKey(terminationRows, 'termination')
  expect(termination.status).toBe('warning')
  expect(
    termination.issues.some((item) => item.code === 'already_applied'),
  ).toBe(true)

  const toBlock = await createPerson(
    fixture.ctx,
    fixture.adminCookie,
    fixture.base,
    {
      firstName: 'Bruno',
      lastName: 'Bloqueo',
      email: 'bruno@example.com',
      employeeNumber: 'E-701',
    },
  )
  const block = await fixture.ctx.app.inject({
    method: 'POST',
    url: `/api/personnel/${toBlock}/block`,
    headers: cookieHeaders(fixture.adminCookie),
  })
  assertStatus(block, 200, 'block person')
  const blockRows = await previewSingleRow(fixture, 'block', {
    Apellidos: 'Bloqueo',
    Nombres: 'Bruno',
  })
  const blockRow = rowForKey(blockRows, 'block')
  expect(blockRow.status).toBe('warning')
  expect(blockRow.issues.some((item) => item.code === 'already_applied')).toBe(
    true,
  )
})

it('oculta personas fuera de alcance', async () => {
  const payload = personPayload(fixture.base, {
    firstName: 'Ajeno',
    lastName: 'Exterior',
    email: 'ajeno@example.com',
    employeeNumber: 'E-800',
    buildingId: fixture.secondBuildingId,
    baseFloorId: fixture.secondBuildingFloorId,
  })
  const created = await fixture.ctx.app.inject({
    method: 'POST',
    url: '/api/personnel',
    headers: cookieHeaders(fixture.adminCookie),
    payload,
  })
  assertStatus(created, 201, 'create out of scope person')
  const outOfScopeId = created.json<{ id: string }>().id
  const rows = await previewSingleRow(fixture, 'modification', {
    Apellidos: 'Exterior',
    Nombres: 'Ajeno',
    'Nuevo puesto o función': 'Jefe',
  })
  const row = rowForKey(rows, 'modification')
  expect(row.status).toBe('error')
  expect(row.issues.some((item) => item.code === 'person_not_found')).toBe(true)
  expect(row.candidates).toHaveLength(0)

  await createPerson(fixture.ctx, fixture.adminCookie, fixture.base, {
    firstName: 'Propio',
    lastName: 'Alcance',
    email: 'propio@example.com',
    employeeNumber: 'E-801',
  })
  const manipulated = await previewSingleRow(
    fixture,
    'modification',
    {
      Apellidos: 'Alcance',
      Nombres: 'Propio',
      'Nuevo puesto o función': 'Jefe',
    },
    { 'modification:5': { targetPersonId: outOfScopeId } },
  )
  const manipulatedRow = rowForKey(manipulated, 'modification')
  expect(manipulatedRow.status).toBe('error')
  expect(
    manipulatedRow.issues.some((item) => item.code === 'invalid_decision'),
  ).toBe(true)
})

it('rechaza una persona seleccionada que no coincide con la fila', async () => {
  await createPerson(fixture.ctx, fixture.adminCookie, fixture.base, {
    firstName: 'Real',
    lastName: 'Coincide',
    email: 'real@example.com',
    employeeNumber: 'E-900',
  })
  const otherId = await createPerson(
    fixture.ctx,
    fixture.adminCookie,
    fixture.base,
    {
      firstName: 'Otra',
      lastName: 'Persona',
      email: 'otra@example.com',
      employeeNumber: 'E-901',
    },
  )
  const rows = await previewSingleRow(
    fixture,
    'modification',
    {
      Apellidos: 'Coincide',
      Nombres: 'Real',
      'Nuevo puesto o función': 'Jefe',
    },
    { 'modification:5': { targetPersonId: otherId } },
  )
  const row = rowForKey(rows, 'modification')
  expect(row.status).toBe('error')
  expect(row.issues.some((item) => item.code === 'invalid_decision')).toBe(true)
})
