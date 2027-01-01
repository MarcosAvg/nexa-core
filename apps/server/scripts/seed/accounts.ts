import { postId, type SeedClient, type SeedUser } from './api-client.js'
import {
  DEMO_PASSWORD,
  DEMO_ROLES,
  DEMO_USERS,
  type DemoUserKey,
  type RoleKey,
} from './fixtures.js'
import type { SeedStructure } from './structure.js'

export type SeedAccount = { id: string; email: string; fullName: string }

export type SeedAccounts = {
  admin: SeedAccount
  byKey: Record<DemoUserKey, SeedAccount>
}

type ScopeEntry = { kind: 'location' | 'organizational'; id: string }

type RoleListResponse = {
  items: Array<{ id: string; name: string }>
}

async function createRoles(client: SeedClient) {
  const ids = {} as Record<RoleKey, string>
  const existing = await client.get<RoleListResponse>('/api/roles?pageSize=100')
  const byName = new Map(
    existing.items.map((role) => [role.name.toLowerCase(), role.id]),
  )
  for (const [key, role] of Object.entries(DEMO_ROLES) as Array<
    [RoleKey, (typeof DEMO_ROLES)[RoleKey]]
  >) {
    const existingId = byName.get(role.name.toLowerCase())
    ids[key] =
      existingId ??
      (await postId(client, '/api/roles', {
        name: role.name,
        description: role.description,
        capabilityCodes: role.capabilities,
      }))
  }
  return ids
}

async function createScope(
  client: SeedClient,
  userId: string,
  entries: ScopeEntry[],
): Promise<void> {
  await client.put(`/api/users/${userId}/scope`, { entries })
}

function scopesFor(key: DemoUserKey, structure: SeedStructure): ScopeEntry[] {
  if (key === 'manager') {
    return [{ kind: 'location', id: structure.buildings.central }]
  }
  if (key === 'operator') {
    return [
      { kind: 'location', id: structure.buildings.central },
      { kind: 'location', id: structure.buildings.north },
    ]
  }
  if (key === 'requester') {
    return [
      { kind: 'location', id: structure.buildings.central },
      { kind: 'location', id: structure.buildings.north },
      { kind: 'organizational', id: structure.orgUnits.operations },
    ]
  }
  return []
}

export async function createSeedAccounts(
  client: SeedClient,
  adminUser: SeedUser,
  structure: SeedStructure,
): Promise<SeedAccounts> {
  const roles = await createRoles(client)
  const byKey = {} as Record<DemoUserKey, SeedAccount>
  for (const user of DEMO_USERS) {
    const hasGlobalScope = user.key === 'viewer'
    const id = await postId(client, '/api/users', {
      email: user.email,
      fullName: user.fullName,
      password: DEMO_PASSWORD,
      roleId: roles[user.role],
      hasGlobalScope,
    })
    if (!hasGlobalScope) {
      await createScope(client, id, scopesFor(user.key, structure))
    }
    byKey[user.key] = { id, email: user.email, fullName: user.fullName }
  }
  return {
    admin: {
      id: adminUser.id,
      email: adminUser.email,
      fullName: adminUser.fullName,
    },
    byKey,
  }
}
