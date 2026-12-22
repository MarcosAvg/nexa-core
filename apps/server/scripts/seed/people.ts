import { postId, type SeedClient } from './api-client.js'
import type { SeedAccounts } from './accounts.js'
import type { PersonSeed } from './fixtures.js'
import { PEOPLE } from './people-fixtures.js'
import type { SeedStructure } from './structure.js'

export type SeedPerson = {
  id: string
  firstName: string
  lastName: string
  employeeNumber: string
}

export type SeedPeople = Record<string, SeedPerson>

function personPayload(
  person: PersonSeed,
  structure: SeedStructure,
  accounts: SeedAccounts,
) {
  return {
    firstName: person.firstName,
    lastName: person.lastName,
    employeeNumber: person.employeeNumber,
    organizationalUnitId: structure.orgUnits[person.unit],
    areaTeam: person.areaTeam,
    position: person.position,
    buildingNodeId: structure.buildings[person.building],
    baseFloorNodeId: structure.floors[person.floor],
    scheduleStartTime: '08:00',
    scheduleEndTime: '17:00',
    scheduleDays: person.scheduleDays,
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
