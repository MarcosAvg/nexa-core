import { existsSync } from 'node:fs'
import { resolve } from 'node:path'

function deriveDevelopmentUrls(): void {
  const port = process.env.DB_PORT ?? '5433'
  const ownerPassword = process.env.POSTGRES_OWNER_PASSWORD
  const appPassword = process.env.NEXA_APP_PASSWORD

  if (!process.env.MIGRATION_DATABASE_URL && ownerPassword) {
    process.env.MIGRATION_DATABASE_URL =
      `postgres://nexa_owner:${encodeURIComponent(ownerPassword)}` +
      `@127.0.0.1:${port}/nexa_dev`
  }
  if (!process.env.DATABASE_URL && appPassword) {
    process.env.DATABASE_URL =
      `postgres://nexa_app:${encodeURIComponent(appPassword)}` +
      `@127.0.0.1:${port}/nexa_dev`
  }
}

/**
 * Loads the repository development env file for local scripts and derives the
 * database URLs from the same passwords used by compose.dev.yaml.
 * Production and container processes receive variables from their environment.
 */
export function loadRootEnv(): void {
  if (process.env.NODE_ENV === 'production') return
  if (process.env.NEXA_ENV_FILE === '/dev/null') return

  const file =
    process.env.NEXA_ENV_FILE ??
    resolve(import.meta.dirname, '../../../.env.dev')
  if (existsSync(file)) process.loadEnvFile(file)
  if (process.env.NODE_ENV !== 'test') deriveDevelopmentUrls()
}
