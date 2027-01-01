import { sql } from 'drizzle-orm'
import { afterAll, beforeAll, expect, it } from 'vitest'

import {
  assertStatus,
  cookieHeaders,
  createRole,
  createUser,
  login,
  setupAdmin,
} from './api-helpers.js'
import { prepareTestDatabase, type TestContext } from './helpers.js'

let ctx: TestContext
let adminCookie: string
let adminId: string

type AuditRow = {
  actor_id: string
  action: string
  data: { mode?: string; email?: string }
}

async function deleteAccount(cookie: string, id: string) {
  return ctx.app.inject({
    method: 'DELETE',
    url: `/api/users/${id}`,
    headers: cookieHeaders(cookie),
  })
}

async function listUserIds(search: string): Promise<string[]> {
  const response = await ctx.app.inject({
    method: 'GET',
    url: `/api/users?pageSize=100&search=${encodeURIComponent(search)}`,
    headers: cookieHeaders(adminCookie),
  })
  assertStatus(response, 200, 'list users')
  return response
    .json<{ items: Array<{ id: string }> }>()
    .items.map((item) => item.id)
}

async function auditFor(id: string): Promise<AuditRow[]> {
  const result = await ctx.db.execute(sql`
    select actor_id, action, data
    from public.audit_events
    where entity_type = 'user' and entity_id = ${id} and action = 'deleted'
  `)
  return result.rows as AuditRow[]
}

async function createReusedAccount(roleId: string, email: string) {
  return ctx.app.inject({
    method: 'POST',
    url: '/api/users',
    headers: cookieHeaders(adminCookie),
    payload: {
      email,
      fullName: 'Cuenta Reutilizada',
      password: 'contraseña-reutilizada-1',
      roleId,
      hasGlobalScope: false,
    },
  })
}

async function createHistoricalAccount() {
  const roleId = await createRole(ctx, adminCookie, 'Rol con historial', [
    'roles.manage',
  ])
  const userId = await createUser(ctx, adminCookie, {
    email: 'con.movimientos@example.com',
    fullName: 'Cuenta Histórica',
    password: 'contraseña-con-movimientos-1',
    roleId,
  })
  const actorCookie = await login(
    ctx,
    'con.movimientos@example.com',
    'contraseña-con-movimientos-1',
  )
  const createdRole = await ctx.app.inject({
    method: 'POST',
    url: '/api/roles',
    headers: cookieHeaders(actorCookie),
    payload: { name: 'Rol creado en movimiento', capabilityCodes: [] },
  })
  assertStatus(createdRole, 201, 'create role as user')
  return { roleId, userId, actorCookie }
}

async function expectArchivedUser(userId: string, actorCookie: string) {
  const rows = await ctx.db.execute(sql`
    select deleted_at, is_active, role_id
    from public.users where id = ${userId}
  `)
  expect(rows.rowCount).toBe(1)
  expect(rows.rows[0]).toMatchObject({
    deleted_at: expect.anything(),
    is_active: false,
    role_id: null,
  })
  expect(await listUserIds('con.movimientos@example.com')).not.toContain(userId)

  const detail = await ctx.app.inject({
    method: 'GET',
    url: `/api/users/${userId}`,
    headers: cookieHeaders(adminCookie),
  })
  expect(detail.statusCode).toBe(404)

  const relogin = await ctx.app.inject({
    method: 'POST',
    url: '/api/auth/login',
    payload: {
      email: 'con.movimientos@example.com',
      password: 'contraseña-con-movimientos-1',
    },
  })
  expect(relogin.statusCode).toBe(401)

  const session = await ctx.app.inject({
    method: 'GET',
    url: '/api/auth/me',
    headers: cookieHeaders(actorCookie),
  })
  expect(session.statusCode).toBe(401)

  expect((await deleteAccount(adminCookie, userId)).statusCode).toBe(404)

  const history = await ctx.db.execute(sql`
    select count(*)::int as count from public.audit_events
    where actor_id = ${userId}
  `)
  expect((history.rows[0] as { count: number }).count).toBeGreaterThan(0)

  const audit = await auditFor(userId)
  expect(audit).toHaveLength(1)
  expect(audit[0]).toMatchObject({
    actor_id: adminId,
    data: { mode: 'archived', email: 'con.movimientos@example.com' },
  })
}

beforeAll(async () => {
  ctx = await prepareTestDatabase()
  adminCookie = await setupAdmin(ctx)
  const me = await ctx.app.inject({
    method: 'GET',
    url: '/api/auth/me',
    headers: cookieHeaders(adminCookie),
  })
  adminId = me.json<{ user: { id: string } }>().user.id
})

afterAll(async () => {
  await ctx.close()
})

it('borra físicamente una cuenta sin movimientos y libera el correo', async () => {
  const roleId = await createRole(ctx, adminCookie, 'Rol sin movimientos', [
    'personnel.view',
  ])
  const userId = await createUser(ctx, adminCookie, {
    email: 'sin.movimientos@example.com',
    fullName: 'Cuenta Inactiva',
    password: 'contraseña-sin-movimientos-1',
    roleId,
  })

  const response = await deleteAccount(adminCookie, userId)
  expect(response.statusCode).toBe(204)

  const rows = await ctx.db.execute(
    sql`select id from public.users where id = ${userId}`,
  )
  expect(rows.rowCount).toBe(0)
  expect(await listUserIds('sin.movimientos@example.com')).not.toContain(userId)

  const audit = await auditFor(userId)
  expect(audit).toHaveLength(1)
  expect(audit[0]).toMatchObject({
    actor_id: adminId,
    action: 'deleted',
    data: { mode: 'hard', email: 'sin.movimientos@example.com' },
  })

  expect(
    (await createReusedAccount(roleId, 'sin.movimientos@example.com'))
      .statusCode,
  ).toBe(201)
})

it('conserva como eliminada una cuenta con historial', async () => {
  const { roleId, userId, actorCookie } = await createHistoricalAccount()

  const response = await deleteAccount(adminCookie, userId)
  expect(response.statusCode).toBe(204)

  await expectArchivedUser(userId, actorCookie)

  const deleteRole = await ctx.app.inject({
    method: 'DELETE',
    url: `/api/roles/${roleId}`,
    headers: cookieHeaders(adminCookie),
  })
  expect(deleteRole.statusCode).toBe(204)

  const reuseRoleId = await createRole(ctx, adminCookie, 'Rol reutilizado', [
    'personnel.view',
  ])
  expect(
    (await createReusedAccount(reuseRoleId, 'con.movimientos@example.com'))
      .statusCode,
  ).toBe(201)
})

it('protege contra autoeliminación y última administradora', async () => {
  const self = await deleteAccount(adminCookie, adminId)
  expect(self.statusCode).toBe(409)
  expect(self.json()).toMatchObject({ error: { code: 'self_deletion' } })

  const roleId = await createRole(ctx, adminCookie, 'Gestor de cuentas', [
    'users.manage',
  ])
  await createUser(ctx, adminCookie, {
    email: 'gestor.cuentas@example.com',
    fullName: 'Gestor de Cuentas',
    password: 'contraseña-gestor-cuentas-1',
    roleId,
  })
  const managerCookie = await login(
    ctx,
    'gestor.cuentas@example.com',
    'contraseña-gestor-cuentas-1',
  )
  const lastAdmin = await deleteAccount(managerCookie, adminId)
  expect(lastAdmin.statusCode).toBe(409)
  expect(lastAdmin.json()).toMatchObject({
    error: { code: 'last_admin_protected' },
  })

  const stillThere = await ctx.db.execute(sql`
    select deleted_at, is_active from public.users where id = ${adminId}
  `)
  expect(stillThere.rows[0]).toEqual({
    deleted_at: null,
    is_active: true,
  })
})

it('exige users.manage y responde 404 si la cuenta no existe', async () => {
  const viewerRole = await createRole(ctx, adminCookie, 'Solo ver cuentas', [
    'users.view',
  ])
  const targetRole = await createRole(ctx, adminCookie, 'Rol objetivo', [
    'personnel.view',
  ])
  const targetId = await createUser(ctx, adminCookie, {
    email: 'objetivo@example.com',
    fullName: 'Cuenta Objetivo',
    password: 'contraseña-objetivo-1',
    roleId: targetRole,
  })
  await createUser(ctx, adminCookie, {
    email: 'visor@example.com',
    fullName: 'Visor de Cuentas',
    password: 'contraseña-visor-1',
    roleId: viewerRole,
  })
  const viewerCookie = await login(
    ctx,
    'visor@example.com',
    'contraseña-visor-1',
  )

  const forbidden = await deleteAccount(viewerCookie, targetId)
  expect(forbidden.statusCode).toBe(403)
  const alive = await ctx.db.execute(
    sql`select id from public.users where id = ${targetId}`,
  )
  expect(alive.rowCount).toBe(1)

  const missing = await deleteAccount(
    adminCookie,
    '00000000-0000-4000-8000-000000000000',
  )
  expect(missing.statusCode).toBe(404)
})
