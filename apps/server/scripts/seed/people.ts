import { postId, type SeedClient } from './api-client.js'
import type { SeedAccounts } from './accounts.js'
import type { PersonSeed } from './fixtures.js'
import { ASSIGNED, DELIVERED, floorIdsFor } from './media-fixtures.js'
import { PEOPLE } from './people-fixtures.js'
import type { SeedStructure } from './structure.js'

export type SeedPerson = {
  id: string
  firstName: string
  lastName: string
  employeeNumber: string
}

export type SeedPeople = Record<string, SeedPerson>

function scheduleIdFor(days: number[], structure: SeedStructure): string {
  const match = structure.schedules.find(
    (schedule) => schedule.days.join(',') === days.join(','),
  )
  if (!match) throw new Error('No seed schedule matches the requested days')
  return match.id
}

function accessForPerson(personKey: string, structure: SeedStructure) {
  const specs = [...DELIVERED, ...ASSIGNED].filter(
    (spec) => spec.personKey === personKey,
  )
  const floorsByType = new Map<string, string[]>()
  const specialsByType = new Map<string, string[]>()
  for (const spec of specs) {
    const mediaTypeId = structure.mediaTypes[spec.type]
    const floorIds = floorIdsFor(structure, spec.permissions)
    floorsByType.set(mediaTypeId, [
      ...new Set([...(floorsByType.get(mediaTypeId) ?? []), ...floorIds]),
    ])
    if (spec.permissions.includes('parking')) {
      specialsByType.set(mediaTypeId, [
        ...new Set([
          ...(specialsByType.get(mediaTypeId) ?? []),
          structure.parking,
        ]),
      ])
    }
  }
  return {
    floorAccess: [...floorsByType.entries()]
      .filter(([, floorIds]) => floorIds.length > 0)
      .map(([mediaTypeId, floorIds]) => ({ mediaTypeId, floorIds })),
    specialAccess: [...specialsByType.entries()]
      .filter(([, ids]) => ids.length > 0)
      .map(([mediaTypeId, specialAccessIds]) => ({
        mediaTypeId,
        specialAccessIds,
      })),
  }
}

function personPayload(
  person: PersonSeed,
  structure: SeedStructure,
  accounts: SeedAccounts,
) {
  return {
    access: accessForPerson(person.key, structure),
    firstName: person.firstName,
    lastName: person.lastName,
    employeeNumber: person.employeeNumber,
    email: `${person.key}@nexa.example.com`,
    organizationalUnitId: structure.orgUnits[person.unit],
    areaTeam: person.areaTeam,
    position: person.position,
    buildingId: structure.buildings[person.building],
    baseFloorId: structure.floors[person.floor],
    scheduleStartTime: '08:00',
    scheduleEndTime: '17:00',
    scheduleId: scheduleIdFor(person.scheduleDays, structure),
    userId: person.userId ? accounts.byKey[person.userId].id : null,
  }
}

export async function createSeedPeople(
  client: SeedClient,
  structure: SeedStructure,
  accounts: SeedAccounts,
): Promise<SeedPeople> {
  const people: SeedPeople = {}
  for (const person of PEOPLE) {
    const id = await postId(
      client,
      '/api/personnel',
      personPayload(person, structure, accounts),
    )
    people[person.key] = {
      id,
      firstName: person.firstName,
      lastName: person.lastName,
      employeeNumber: person.employeeNumber,
    }
  }
  return people
}
