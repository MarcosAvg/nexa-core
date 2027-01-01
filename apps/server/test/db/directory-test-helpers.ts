import { assertStatus, cookieHeaders } from './api-helpers.js'
import type { TestContext } from './helpers.js'

export type DirectoryContactJson = {
  personId: string
  firstName: string
  lastName: string
  employeeNumber: string | null
  email: string | null
  phone: string | null
  organizationalUnitId: string
  organizationalUnitName: string
  buildingId: string
  buildingName: string
  baseFloorId: string
  baseFloorName: string
  createdAt: string
}

export type DirectoryListJson = {
  total: number
  items: DirectoryContactJson[]
}

export function directoryGet(ctx: TestContext, cookie: string, url: string) {
  return ctx.app.inject({
    method: 'GET',
    url,
    headers: cookieHeaders(cookie),
  })
}

export function directoryPost(
  ctx: TestContext,
  cookie: string,
  payload: Record<string, unknown>,
) {
  return ctx.app.inject({
    method: 'POST',
    url: '/api/directory-contacts',
    headers: cookieHeaders(cookie),
    payload,
  })
}

export function directoryDelete(
  ctx: TestContext,
  cookie: string,
  personId: string,
) {
  return ctx.app.inject({
    method: 'DELETE',
    url: `/api/directory-contacts/${personId}`,
    headers: cookieHeaders(cookie),
  })
}

export function addDirectoryContact(
  ctx: TestContext,
  cookie: string,
  personId: string,
) {
  return directoryPost(ctx, cookie, { personId })
}

export async function listDirectory(
  ctx: TestContext,
  cookie: string,
  params = '?pageSize=20',
): Promise<DirectoryListJson> {
  const response = await directoryGet(
    ctx,
    cookie,
    `/api/directory-contacts${params}`,
  )
  assertStatus(response, 200, 'list directory contacts')
  return response.json<DirectoryListJson>()
}

export async function clearDirectory(ctx: TestContext, cookie: string) {
  const data = await listDirectory(ctx, cookie, '?pageSize=100')
  for (const item of data.items) {
    const removed = await directoryDelete(ctx, cookie, item.personId)
    assertStatus(removed, 204, 'remove directory contact')
  }
}
