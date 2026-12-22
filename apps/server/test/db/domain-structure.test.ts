import { Client } from 'pg'
import { afterAll, beforeAll, expect, it } from 'vitest'

import {
  insertLocationNode,
  insertPersonnel,
  insertRole,
  insertUser,
} from './domain-fixtures.js'
import type { BaseFixture } from './domain-seed.js'
import { seedDomainBase } from './domain-seed.js'
import { resetTestDatabase } from './helpers.js'

let owner: Client
let base: BaseFixture

beforeAll(async () => {
  await resetTestDatabase()
  const url = process.env.MIGRATION_DATABASE_URL
  if (!url) throw new Error('MIGRATION_DATABASE_URL is required')
  owner = new Client({ connectionString: url })
  await owner.connect()
  base = await seedDomainBase(owner)
})

afterAll(async () => {
  await owner.end()
})

it('rechaza nodos raíz inválidos y ciclos en la estructura física', async () => {
  await expect(
    insertLocationNode(owner, {
      typeId: base.buildingTypeId,
      name: 'Edificio inválido',
      parentId: base.buildingId,
    }),
  ).rejects.toThrow(/Building nodes cannot have a parent/)

  await expect(
    insertLocationNode(owner, {
      typeId: base.floorTypeId,
      name: 'Piso suelto',
    }),
  ).rejects.toThrow(/Only building nodes can be root nodes/)

  const areaA = await insertLocationNode(owner, {
    typeId: base.areaTypeId,
    name: 'Área A',
    parentId: base.buildingId,
  })
  const areaB = await insertLocationNode(owner, {
    typeId: base.areaTypeId,
    name: 'Área B',
    parentId: areaA,
  })
  await expect(
    owner.query(
      'update public.location_nodes set parent_id = $1 where id = $2',
      [areaB, areaA],
    ),
  ).rejects.toThrow(/cycles/)
})

it('valida la ubicación del personal y su horario', async () => {
  await expect(
    insertPersonnel(owner, {
      firstName: 'Sin',
      lastName: 'Piso',
      orgUnitId: base.orgUnitId,
      buildingId: base.buildingId,
      floorId: base.buildingId,
    }),
  ).rejects.toThrow(/base floor must be a floor node/)

  await expect(
    insertPersonnel(owner, {
      firstName: 'Otro',
      lastName: 'Edificio',
      orgUnitId: base.orgUnitId,
      buildingId: base.otherBuildingId,
      floorId: base.floorId,
    }),
  ).rejects.toThrow(/must belong to the building/)

  await expect(
    owner.query(
      `insert into public.personnel (
         first_name, last_name, organizational_unit_id, area_team, position,
         building_node_id, base_floor_node_id, schedule_start_time, schedule_end_time
       ) values ('Turno', 'Invertido', $1, 'Área', 'Puesto', $2, $3, '17:00', '08:00')`,
      [base.orgUnitId, base.buildingId, base.floorId],
    ),
  ).rejects.toThrow(/schedule_time_order/)

  await expect(
    owner.query(
      'insert into public.personnel_schedule_days (personnel_id, day_of_week) values ($1, 8)',
      [base.personId],
    ),
  ).rejects.toThrow(/day_check/)
})

it('relaciona roles con capacidades y bloquea roles en uso', async () => {
  await expect(
    insertRole(owner, 'Rol inválido', ['no.existe']),
  ).rejects.toThrow(/foreign key|violates/)

  const roleId = await insertRole(owner, 'Operador', [
    'media.view',
    'tickets.create',
  ])
  await expect(
    owner.query("insert into public.roles (name) values ('operador')"),
  ).rejects.toThrow(/duplicate key/)

  const userId = await insertUser(owner, 'operator@example.com')
  await owner.query('update public.users set role_id = $1 where id = $2', [
    roleId,
    userId,
  ])
  await expect(
    owner.query('delete from public.roles where id = $1', [roleId]),
  ).rejects.toThrow(/foreign key|violates/)
})

it('exige un solo destino por asignación de alcance', async () => {
  const insertScope =
    'insert into public.user_scope_assignments (user_id, location_node_id, organizational_unit_id) values ($1, $2, $3)'

  await expect(
    owner.query(insertScope, [base.userId, null, null]),
  ).rejects.toThrow(/one_target/)
  await expect(
    owner.query(insertScope, [base.userId, base.buildingId, base.orgUnitId]),
  ).rejects.toThrow(/one_target/)

  await owner.query(insertScope, [base.userId, base.buildingId, null])
  await expect(
    owner.query(insertScope, [base.userId, base.buildingId, null]),
  ).rejects.toThrow(/duplicate key/)
  await owner.query(insertScope, [base.userId, null, base.orgUnitId])
})

it('rechaza accesos en nodos sin control y protege el control existente', async () => {
  const insertTypeScope =
    'insert into public.media_type_access_nodes (media_type_id, location_node_id) values ($1, $2)'
  const insertPersonAccess =
    'insert into public.person_access_nodes (person_id, location_node_id) values ($1, $2)'

  await expect(
    owner.query(insertTypeScope, [base.mediaTypeId, base.floorId]),
  ).rejects.toThrow(/Access requires a node with access control/)
  await expect(
    owner.query(insertPersonAccess, [base.personId, base.floorId]),
  ).rejects.toThrow(/Access requires a node with access control/)

  await owner.query(insertTypeScope, [base.mediaTypeId, base.buildingId])
  await expect(
    owner.query(insertTypeScope, [base.mediaTypeId, base.buildingId]),
  ).rejects.toThrow(/duplicate key/)
  await owner.query(insertPersonAccess, [base.personId, base.buildingId])
  await expect(
    owner.query(
      'update public.location_nodes set has_access_control = false where id = $1',
      [base.buildingId],
    ),
  ).rejects.toThrow(/Cannot disable access control/)
})
