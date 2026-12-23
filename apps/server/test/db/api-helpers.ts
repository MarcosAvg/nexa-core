import type { TestContext } from './helpers.js'
import { admin, cookieFrom } from './helpers.js'

export function cookieHeaders(cookie: string) {
  return { cookie }
}

export function assertStatus(
  response: { statusCode: number; body: string },
  expected: number,
  context: string,
): void {
  if (response.statusCode !== expected) {
    throw new Error(
      `${context}: expected ${expected}, got ${response.statusCode} ${response.body}`,
    )
  }
}

export async function setupAdmin(ctx: TestContext): Promise<string> {
  const response = await ctx.app.inject({
    method: 'POST',
    url: '/api/setup',
    payload: admin,
  })
  assertStatus(response, 201, 'setup')
  return cookieFrom(response)
}

export async function login(
  ctx: TestContext,
  email: string,
  password: string,
): Promise<string> {
  const response = await ctx.app.inject({
    method: 'POST',
    url: '/api/auth/login',
    payload: { email, password },
  })
  assertStatus(response, 200, 'login')
  return cookieFrom(response)
}

export async function createRole(
  ctx: TestContext,
  cookie: string,
  name: string,
  capabilityCodes: string[],
): Promise<string> {
  const response = await ctx.app.inject({
    method: 'POST',
    url: '/api/roles',
    headers: cookieHeaders(cookie),
    payload: { name, capabilityCodes },
  })
  assertStatus(response, 201, 'create role')
  return response.json<{ id: string }>().id
}

type UserInput = {
  email: string
  fullName: string
  password: string
  roleId: string
  hasGlobalScope?: boolean
}

export async function createUser(
  ctx: TestContext,
  cookie: string,
  input: UserInput,
): Promise<string> {
  const response = await ctx.app.inject({
    method: 'POST',
    url: '/api/users',
    headers: cookieHeaders(cookie),
    payload: { ...input, hasGlobalScope: input.hasGlobalScope ?? false },
  })
  assertStatus(response, 201, 'create user')
  return response.json<{ id: string }>().id
}

type ScopedUserInput = {
  email: string
  password: string
  fullName?: string
  roleName: string
  capabilities: string[]
  scopeEntries?: Array<{ kind: 'location' | 'organizational'; id: string }>
}

export async function createScopedUser(
  ctx: TestContext,
  adminCookie: string,
  input: ScopedUserInput,
): Promise<{ id: string; cookie: string }> {
  const roleId = await createRole(
    ctx,
    adminCookie,
    input.roleName,
    input.capabilities,
  )
  const id = await createUser(ctx, adminCookie, {
    email: input.email,
    fullName: input.fullName ?? 'Usuario de prueba',
    password: input.password,
    roleId,
  })
  if (input.scopeEntries && input.scopeEntries.length > 0) {
    const response = await ctx.app.inject({
      method: 'PUT',
      url: `/api/users/${id}/scope`,
      headers: cookieHeaders(adminCookie),
      payload: { entries: input.scopeEntries },
    })
    assertStatus(response, 200, 'set scope')
  }
  const cookie = await login(ctx, input.email, input.password)
  return { id, cookie }
}

export async function createTicket(
  ctx: TestContext,
  cookie: string,
  payload: Record<string, unknown>,
): Promise<{ id: string; status: string; type: string }> {
  const type = String(payload.type)
  const requestData = (payload.requestData ?? {}) as Record<string, unknown>
  let response
  if (type === 'creation') {
    response = await ctx.app.inject({
      method: 'POST',
      url: '/api/personnel',
      headers: cookieHeaders(cookie),
      payload: requestData,
    })
  } else if (type === 'modification') {
    response = await ctx.app.inject({
      method: 'PATCH',
      url: `/api/personnel/${String(payload.targetPersonId)}`,
      headers: cookieHeaders(cookie),
      payload: requestData,
    })
  } else if (type === 'block') {
    response = await ctx.app.inject({
      method: 'POST',
      url: `/api/personnel/${String(payload.targetPersonId)}/block`,
      headers: cookieHeaders(cookie),
    })
  } else if (type === 'termination') {
    response = await ctx.app.inject({
      method: 'POST',
      url: `/api/personnel/${String(payload.targetPersonId)}/terminate`,
      headers: cookieHeaders(cookie),
      payload: {
        mediaAction: requestData.mediaAction ?? 'return',
      },
    })
  } else if (type === 'replacement') {
    response = await ctx.app.inject({
      method: 'POST',
      url: `/api/personnel/${String(payload.targetPersonId)}/replace-media`,
      headers: cookieHeaders(cookie),
      payload: requestData,
    })
  } else {
    response = await ctx.app.inject({
      method: 'POST',
      url: `/api/access-media/${String(payload.targetMediaId)}/failure-report`,
      headers: cookieHeaders(cookie),
      payload: { description: payload.description ?? null },
    })
  }
  assertStatus(response, 202, `create ticket ${type}`)
  return response.json<{
    ticket: { id: string; status: string; type: string }
  }>().ticket
}
