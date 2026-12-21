#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

export NODE_ENV=test
export LOG_LEVEL=silent
export HOST=127.0.0.1
export PORT=3101
export NEXA_ENV_FILE=/dev/null
export MIGRATION_DATABASE_URL="${MIGRATION_DATABASE_URL:-postgres://nexa_test_owner:test-owner-password@127.0.0.1:55433/nexa_test}"
export NEXA_APP_PASSWORD="${NEXA_APP_PASSWORD:-test-app-password}"
export DATABASE_URL="${DATABASE_URL:-postgres://nexa_app:test-app-password@127.0.0.1:55433/nexa_test}"

pnpm --filter @nexa/server db:reset >/dev/null
exec pnpm --filter @nexa/server exec tsx src/server.ts
