import { expect, test } from '@playwright/test'

const admin = {
  fullName: 'Admin E2E',
  email: 'admin-e2e@example.com',
  password: 'contraseña-e2e-segura',
}

test('@smoke primer arranque, acceso y cierre de sesión', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveURL(/\/login$/)
  await expect(
    page.getByRole('heading', { name: 'Primer arranque' }),
  ).toBeVisible()

  await page.getByLabel('Nombre completo').fill(admin.fullName)
  await page.getByLabel('Correo').fill(admin.email)
  await page.getByLabel('Contraseña', { exact: true }).fill(admin.password)
  await page.getByLabel('Confirmar contraseña').fill(admin.password)
  await page.getByRole('button', { name: 'Crear administrador' }).click()

  await expect(page).toHaveURL(/\/$/)
  await expect(
    page.getByRole('heading', { name: `Hola, ${admin.fullName}` }),
  ).toBeVisible()

  await page.getByRole('button', { name: 'Menú de usuario' }).click()
  await page.getByRole('menuitem', { name: 'Salir' }).click()
  await expect(page).toHaveURL(/\/login$/)
  await expect(
    page.getByRole('heading', { name: 'Iniciar sesión' }),
  ).toBeVisible()

  await page.getByLabel('Correo').fill(admin.email)
  await page.getByLabel('Contraseña').fill(admin.password)
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page).toHaveURL(/\/$/)
  await expect(
    page.getByRole('heading', { name: `Hola, ${admin.fullName}` }),
  ).toBeVisible()

  await page.setViewportSize({ width: 390, height: 844 })
  await expect(
    page.getByRole('navigation', { name: 'Navegación principal' }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Más' }).click()
  await expect(
    page.getByRole('dialog').getByRole('link', { name: 'Usuarios' }),
  ).toBeVisible()
})
