import type { Client } from 'pg'

import {
  insertBuilding,
  insertFloor,
  insertMedia,
  insertMediaType,
  insertOrgUnit,
  insertPersonnel,
  insertSpecialAccess,
  insertUser,
} from './domain-fixtures.js'

export type BaseFixture = {
  buildingId: string
  floorId: string
  otherBuildingId: string
  otherFloorId: string
  specialAccessId: string
  orgUnitId: string
  userId: string
  personId: string
  mediaTypeId: string
  mediaId: string
}

export async function seedDomainBase(owner: Client): Promise<BaseFixture> {
  const buildingId = await insertBuilding(owner, 'Edificio Central')
  const floorId = await insertFloor(owner, buildingId, 'Piso 1')
  const otherBuildingId = await insertBuilding(owner, 'Edificio Norte')
  const otherFloorId = await insertFloor(owner, otherBuildingId, 'Piso 2')
  const specialAccessId = await insertSpecialAccess(
    owner,
    buildingId,
    'Estacionamiento',
  )
  const orgUnitId = await insertOrgUnit(owner, 'Dirección General')
  const userId = await insertUser(owner, 'base@example.com')
  const personId = await insertPersonnel(owner, {
    firstName: 'Ana',
    lastName: 'Pérez',
    orgUnitId,
    buildingId,
    floorId,
  })
  const mediaTypeId = await insertMediaType(owner, 'Tarjeta RFID')
  await owner.query(
    `insert into public.media_type_buildings (media_type_id, building_id)
     values ($1, $2)`,
    [mediaTypeId, buildingId],
  )
  await owner.query(
    `insert into public.media_type_floors (media_type_id, floor_id)
     values ($1, $2)`,
    [mediaTypeId, floorId],
  )
  const mediaId = await insertMedia(owner, mediaTypeId, 'MED-001')
  return {
    buildingId,
    floorId,
    otherBuildingId,
    otherFloorId,
    specialAccessId,
    orgUnitId,
    userId,
    personId,
    mediaTypeId,
    mediaId,
  }
}
