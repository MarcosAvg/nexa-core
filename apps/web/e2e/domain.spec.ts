import { expect, test, type APIRequestContext } from '@playwright/test'
import { z } from 'zod'

const apiUrl = 'http://127.0.0.1:3101'
const admin = {
  fullName: 'Admin E2E',
  email: 'admin-e2e@example.com',
  password: 'contraseña-e2e-segura',
}

type SeedIds = {
  personId: string
  mediaId: string
  mediaIdentifier: string
}

async function apiPost(
  request: APIRequestContext,
  url: string,
  data: Record<string, unknown>,
): Promise<unknown> {
  const response = await request.post(`${apiUrl}${url}`, { data })
  if (!response.ok()) {
    throw new Error(
      `POST ${url} failed: ${response.status()} ${await response.text()}`,
    )
  }
  return response.json()
}

async function apiPostId(
  request: APIRequestContext,
  url: string,
  data: Record<string, unknown>,
): Promise<string> {
  return z.object({ id: z.string() }).parse(await apiPost(request, url, data))
    .id
}

async function ensureAdmin(request: APIRequestContext): Promise<void> {
  const status = await request.get(`${apiUrl}/api/setup/status`)
  const payload = z.object({ required: z.boolean() }).parse(await status.json())
  if (payload.required) {
    await apiPost(request, '/api/setup', admin)
    return
  }
  const login = await request.post(`${apiUrl}/api/auth/login`, {
    data: { email: admin.email, password: admin.password },
  })
  if (!login.ok()) {
    throw new Error(
      `Admin login failed: ${login.status()} ${await login.text()}`,
    )
  }
}

async function seedDomain(request: APIRequestContext): Promise<SeedIds> {
  const suffix = Date.now().toString()
  const buildingId = await apiPostId(request, '/api/buildings', {
    name: `Edificio E2E ${suffix}`,
  })
  const floorId = await apiPostId(request, '/api/floors', {
    buildingId,
    name: `Piso E2E ${suffix}`,
  })
  const orgUnitId = await apiPostId(request, '/api/organizational-units', {
    name: `Dirección E2E ${suffix}`,
  })
  const scheduleId = await apiPostId(request, '/api/schedules', {
    name: `Horario E2E ${suffix}`,
    days: [1, 2, 3, 4, 5],
  })
  const personId = await apiPostId(request, '/api/personnel', {
    firstName: 'Ana',
    lastName: 'E2E',
    organizationalUnitId: orgUnitId,
    areaTeam: 'Seguridad',
    position: 'Guardia',
    buildingId,
    baseFloorId: floorId,
    scheduleStartTime: '08:00',
    scheduleEndTime: '17:00',
    scheduleId,
  })
  const mediaTypeId = await apiPostId(request, '/api/media-types', {
    name: `Tipo E2E ${suffix}`,
    buildingIds: [buildingId],
  })
  const mediaIdentifier = `MED-E2E-${suffix}`
  const mediaId = await apiPostId(request, '/api/access-media', {
    mediaTypeId,
    identifier: mediaIdentifier,
  })
  return { personId, mediaId, mediaIdentifier }
}

let ids: SeedIds

test.beforeAll(async ({ request }) => {
  await ensureAdmin(request)
  ids = await seedDomain(request)
})

test('@smoke tiquets, notificaciones y auditoría', async ({ page }) => {
  await page.goto('/login')
  await page.getByLabel('Correo').fill(admin.email)
  await page.getByLabel('Contraseña').fill(admin.password)
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page).toHaveURL(/\/$/)

  await page.goto(`/medios?detailId=${ids.mediaId}`)
  await page.getByRole('button', { name: 'Reportar falla' }).click()
  const failureDialog = page.getByRole('dialog')
  await failureDialog
    .getByLabel('¿Qué falla presenta el medio?')
    .fill('Falla E2E')
  await failureDialog.getByRole('button', { name: 'Enviar reporte' }).click()
  await page.getByRole('button', { name: 'Crear tiquet' }).click()
  await expect(
    page.getByRole('heading', { name: 'Reportar falla' }),
  ).toBeHidden()
  await page.goto('/tiquets')
  await expect(page.getByText(ids.mediaIdentifier).first()).toBeVisible()
  await page.getByRole('link', { name: 'Ver' }).first().click()
  await expect(page).toHaveURL(/\/tiquets\//)
  await expect(
    page.getByRole('heading', { name: /Tiquet · Reporte de falla/ }),
  ).toBeVisible()
  await expect(page.getByText('Falla E2E').first()).toBeVisible()

  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('button', { name: 'Atender' }).click()
  await expect(
    page.getByText('En atención', { exact: true }).first(),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Resolver' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  await dialog.getByLabel('Resultado de la falla').selectOption('no_change')
  await dialog.getByRole('button', { name: 'Resolver' }).click()
  await expect(
    page.getByText('Resuelto', { exact: true }).first(),
  ).toBeVisible()
  await page.setViewportSize({ width: 1280, height: 720 })

  await page.goto('/auditoria')
  await expect(page.getByText('Resolvió').first()).toBeVisible()

  await page.goto('/')
  await expect(
    page.getByLabel(/notificaciones no leídas/).first(),
  ).toBeVisible()
  await page.goto('/notificaciones')
  await expect(page.getByText('Tiquet resuelto').first()).toBeVisible()
  await page.getByRole('link', { name: 'Ver tiquet' }).first().click()
  await expect(page).toHaveURL(/\/tiquets\//)
  await expect(
    page.getByLabel('1 notificaciones no leídas').first(),
  ).toBeVisible()
  await page.goto('/notificaciones')
  await page.getByRole('button', { name: 'Marcar todas como leídas' }).click()
  await expect(page.getByLabel(/notificaciones no leídas/)).toHaveCount(0)
})

test('@smoke interfaz móvil responsiva', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/login')
  await page.getByLabel('Correo').fill(admin.email)
  await page.getByLabel('Contraseña').fill(admin.password)
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page).toHaveURL(/\/$/)

  await page.goto('/personal')
  await expect(
    page.locator('article', { hasText: 'Ana E2E' }).first(),
  ).toBeVisible()
  await page.getByRole('button', { name: /^Filtros/ }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.getByRole('button', { name: 'Cerrar' }).click()
  await page.goto('/medios')
  await expect(
    page.getByRole('heading', { name: 'Medios de acceso' }),
  ).toBeVisible()
  await page.goto('/tiquets')
  await expect(page.getByRole('heading', { name: 'Tiquets' })).toBeVisible()
  await page.goto('/administracion/usuarios')
  await expect(page.getByRole('heading', { name: 'Usuarios' })).toBeVisible()
  await page.goto('/administracion/roles')
  await expect(page.getByRole('heading', { name: 'Roles' })).toBeVisible()
  await page.goto('/auditoria')
  await expect(page.getByRole('button', { name: /^Filtros/ })).toBeVisible()

  await page.getByRole('button', { name: 'Buscar módulos' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Buscar módulos').fill('pers')
  await dialog.getByRole('link', { name: 'Personal' }).click()
  await expect(page).toHaveURL(/\/personal(\?|$)/)
})
