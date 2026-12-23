import { Client } from 'pg'
import { afterAll, beforeAll, expect, it } from 'vitest'

import {
  insertBuilding,
  insertFloor,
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

it('valida edificio, piso base y agenda del personal', async () => {
  await expect(
    insertPersonnel(owner, {
      firstName: 'Sin',
      lastName: 'Piso',
      orgUnitId: base.orgUnitId,
      buildingId: base.buildingId,
      floorId: base.buildingId,
    }),
  ).rejects.toThrow(/foreign key|violates/)

  await expect(
    insertPersonnel(owner, {
      firstName: 'Otro',
      lastName: 'Edificio',
      orgUnitId: base.orgUnitId,
      buildingId: base.otherBuildingId,
      floorId: base.floorId,
    }),
  ).rejects.toThrow(/base_floor_building_fkey|violates/)

  await expect(
    owner.query(
      `insert into public.personnel (
         first_name, last_name, organizational_unit_id, area_team, position,
         building_id, base_floor_id, schedule_start_time, schedule_end_time
       ) values ('Turno', 'Invertido', $1, 'Área', 'Puesto', $2, $3, '17:00', '08:00')`,
      [base.orgUnitId, base.buildingId, base.floorId],
    ),
  ).rejects.toThrow(/schedule_time_order/)

  await expect(
    owner.query(
      `insert into public.schedules (name, days) values ('Inválido', array[8]::smallint[])`,
    ),
  ).rejects.toThrow(/schedules_days_valid/)
  await expect(
    owner.query(
      `insert into public.schedules (name, days) values ('Vacío', '{}'::smallint[])`,
    ),
  ).rejects.toThrow(/schedules_days_valid/)
  await expect(
    owner.query(
      `update public.personnel set email = 'no-es-correo' where id = $1`,
      [base.personId],
    ),
  ).rejects.toThrow(/personnel_email_format/)
})

it('impide nombres duplicados dentro del edificio', async () => {
  await expect(insertBuilding(owner, 'edificio central')).rejects.toThrow(
    /duplicate key/,
  )
  await expect(insertFloor(owner, base.buildingId, 'piso 1')).rejects.toThrow(
    /duplicate key/,
  )
})

it('relaciona roles con capacidades y bloquea roles en uso', async () => {
  await expect(
    insertRole(owner, 'Rol inválido', ['no.existe']),
  ).rejects.toThrow(/foreign key|violates/)
  const roleId = await insertRole(owner, 'Operador', [
    'media.view',
    'tickets.create',
  ])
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
    'insert into public.user_scope_assignments (user_id, building_id, organizational_unit_id) values ($1, $2, $3)'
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

it('valida accesos de piso contra el ámbito del tipo', async () => {
  const insertFloorAccess =
    'insert into public.person_floor_access (person_id, floor_id, media_type_id) values ($1, $2, $3)'
  await expect(
    owner.query(insertFloorAccess, [
      base.personId,
      base.otherFloorId,
      base.mediaTypeId,
    ]),
  ).rejects.toThrow(/Media type does not apply/)
  await owner.query(insertFloorAccess, [
    base.personId,
    base.floorId,
    base.mediaTypeId,
  ])
  await expect(
    owner.query(insertFloorAccess, [
      base.personId,
      base.floorId,
      base.mediaTypeId,
    ]),
  ).rejects.toThrow(/duplicate key/)
})
