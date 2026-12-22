import { cookieHeaders, createRole, createUser, login } from './api-helpers.js'
import type { BaseStructure } from './api-domain-helpers.js'
import type { TestContext } from './helpers.js'

export async function mediaManagerScope(
  ctx: TestContext,
  adminCookie: string,
  base: BaseStructure,
) {
  const buildingId = (
    await ctx.app.inject({
      method: 'POST',
      url: '/api/buildings',
      headers: cookieHeaders(adminCookie),
      payload: { name: 'Edificio Sur' },
    })
  ).json<{ id: string }>().id
  const managerRole = await createRole(ctx, adminCookie, 'Gestor medios', [
    'media.view',
    'media.manage',
  ])
  const managerId = await createUser(ctx, adminCookie, {
    email: 'media-manager@example.com',
    fullName: 'Gestor',
    password: 'contraseña-gestor-2',
    roleId: managerRole,
  })
  await ctx.app.inject({
    method: 'PUT',
    url: `/api/users/${managerId}/scope`,
    headers: cookieHeaders(adminCookie),
    payload: { entries: [{ kind: 'location', id: base.buildingId }] },
  })
  const outsideType = await ctx.app.inject({
    method: 'POST',
    url: '/api/media-types',
    headers: cookieHeaders(adminCookie),
    payload: { name: 'Tipo fuera de alcance', buildingIds: [buildingId] },
  })
  return {
    typeId: outsideType.json<{ id: string }>().id,
    managerCookie: await login(
      ctx,
      'media-manager@example.com',
      'contraseña-gestor-2',
    ),
  }
}
