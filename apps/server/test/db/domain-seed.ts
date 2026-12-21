import type { Client } from 'pg'

import {
  insertLocationNode,
  insertLocationType,
  insertMedia,
  insertMediaType,
  insertOrgType,
  insertOrgUnit,
  insertPersonnel,
  insertUser,
} from './domain-fixtures.js'

export type BaseFixture = {
  buildingTypeId: string
  floorTypeId: string
  areaTypeId: string
  buildingId: string
  floorId: string
  otherBuildingId: string
  otherFloorId: string
  orgUnitId: string
  userId: string
  personId: string
  mediaTypeId: string
  mediaId: string
}

export async function seedDomainBase(owner: Client): Promise<BaseFixture> {
  const buildingTypeId = await insertLocationType(owner, 'building', 'Edificio')
  const floorTypeId = await insertLocationType(owner, 'floor', 'Piso')
  const areaTypeId = await insertLocationType(owner, 'other_area', 'Área')
  const buildingId = await insertLocationNode(owner, {
    typeId: buildingTypeId,
    name: 'Edificio Central',
    hasAccessControl: true,
  })
  const floorId = await insertLocationNode(owner, {
    typeId: floorTypeId,
    name: 'Piso 1',
    parentId: buildingId,
  })
  const otherBuildingId = await insertLocationNode(owner, {
    typeId: buildingTypeId,
    name: 'Edificio Norte',
  })
  const otherFloorId = await insertLocationNode(owner, {
    typeId: floorTypeId,
    name: 'Piso 2',
    parentId: otherBuildingId,
  })
  const orgTypeId = await insertOrgType(owner, 'Dependencia')
  const orgUnitId = await insertOrgUnit(owner, orgTypeId, 'Dirección General')
  const userId = await insertUser(owner, 'base@example.com')
  const personId = await insertPersonnel(owner, {
    firstName: 'Ana',
    lastName: 'Pérez',
    orgUnitId,
    buildingId,
    floorId,
  })
  const mediaTypeId = await insertMediaType(owner, 'Tarjeta RFID')
  const mediaId = await insertMedia(owner, mediaTypeId, 'MED-001')
  return {
    buildingTypeId,
    floorTypeId,
    areaTypeId,
    buildingId,
    floorId,
    otherBuildingId,
    otherFloorId,
    orgUnitId,
    userId,
    personId,
    mediaTypeId,
    mediaId,
  }
}
