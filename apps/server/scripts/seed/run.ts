import type { FastifyInstance } from 'fastify'

import { createSeedAccounts, type SeedAccount } from './accounts.js'
import { createSeedAdmin, loginSeedClient } from './api-client.js'
import { ADMIN, DEMO_PASSWORD } from './fixtures.js'
import { createSeedInventory } from './inventory.js'
import { createSeedPeople } from './people.js'
import { createSeedStructure } from './structure.js'
import { createSeedTickets } from './tickets.js'

export type SeedSummary = {
  admin: SeedAccount
  accounts: SeedAccount[]
  peopleCount: number
  mediaCount: number
}

export async function runSeed(app: FastifyInstance): Promise<SeedSummary> {
  const { client: adminClient, user: adminUser } = await createSeedAdmin(
    app,
    ADMIN,
  )
  const structure = await createSeedStructure(adminClient)
  const accounts = await createSeedAccounts(adminClient, adminUser, structure)
  const people = await createSeedPeople(adminClient, structure, accounts)
  const inventory = await createSeedInventory(adminClient, structure, people)
  const operator = await loginSeedClient(
    app,
    accounts.byKey.operator.email,
    DEMO_PASSWORD,
  )
  const requester = await loginSeedClient(
    app,
    accounts.byKey.requester.email,
    DEMO_PASSWORD,
  )
  await createSeedTickets({
    admin: adminClient,
    operator,
    requester,
    structure,
    people,
    inventory,
  })
  return {
    admin: accounts.admin,
    accounts: Object.values(accounts.byKey),
    peopleCount: Object.keys(people).length,
    mediaCount: Object.keys(inventory.media).length,
  }
}
