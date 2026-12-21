import { existsSync } from 'node:fs'
import { resolve } from 'node:path'

const envFile = resolve(import.meta.dirname, '../../../.env.test')
if (process.env.NEXA_ENV_FILE !== '/dev/null' && existsSync(envFile)) {
  process.loadEnvFile(envFile)
}

process.env.NODE_ENV ??= 'test'
process.env.LOG_LEVEL ??= 'silent'
process.env.MIGRATION_DATABASE_URL ??=
  'postgres://nexa_test_owner:test-owner-password@127.0.0.1:55433/nexa_test'
process.env.NEXA_APP_PASSWORD ??= 'test-app-password'
process.env.DATABASE_URL ??=
  'postgres://nexa_app:test-app-password@127.0.0.1:55433/nexa_test'
