# Desarrollo

---

## Requisitos

- Node.js ≥ 22 (recomendado 24, ver `.nvmrc`).
- pnpm 12 (`corepack enable` o el binario de pnpm).
- Docker Engine con Compose v2 para PostgreSQL local y pruebas de integración.

---

## Primera vez

```bash
pnpm install
cp .env.dev.example .env.dev
pnpm db:start
pnpm dev
```

Los valores de `.env.dev.example` funcionan tal cual en local. Si cambias
`POSTGRES_OWNER_PASSWORD` o `NEXA_APP_PASSWORD`, las URLs de base de desarrollo se derivan
automáticamente de esas mismas variables y de `DB_PORT`.

`pnpm dev` aplica las migraciones pendientes y levanta el API en `http://127.0.0.1:${PORT}` y
la web en `http://localhost:5173` (con proxy de `/api` al mismo `PORT`). La web pedirá crear el
primer administrador cuando la base no tenga cuentas.

---

## Base de datos local

- `pnpm db:start` inicia el PostgreSQL de `compose.dev.yaml` en `127.0.0.1:5433`.
- El servidor aplica las migraciones pendientes al arrancar (o con `pnpm --filter @nexa/server db:migrate`).
- `pnpm db:reset` reconstruye la base de desarrollo con las migraciones actuales.
- `pnpm db:seed` llena una base vacía con datos ficticios de prueba (estructura, personal,
  medios, responsivas, tiquets, notificaciones y auditoría). Se niega si la base ya tiene
  usuarios o si `NODE_ENV=production`; para empezar de nuevo usa
  `pnpm db:reset && pnpm db:seed`. La siembra escribe responsivas en `FILES_DIR`;
  reconstruir la base no borra esos archivos.
- `pnpm db:stop` detiene la base local.

Las cuentas de la seed comparten la contraseña `NexaDemo2026!`:

| Cuenta                         | Rol                 | Alcance                  |
| ------------------------------ | ------------------- | ------------------------ |
| `admin@nexa.example.com`       | Administrador       | Global                   |
| `gestor@nexa.example.com`      | Gestor de accesos   | Edificio Central         |
| `operador@nexa.example.com`    | Operador de tiquets | Edificio Central y Norte |
| `consulta@nexa.example.com`    | Consulta            | Global, solo lectura     |
| `solicitante@nexa.example.com` | Solicitante         | Dirección de Operaciones |

---

## Pruebas

| Comando               | Qué hace                                                                               |
| --------------------- | -------------------------------------------------------------------------------------- |
| `pnpm check:fast`     | Lint + tipos + pruebas unitarias (rápido, sin base).                                   |
| `pnpm test:db:start`  | Levanta el PostgreSQL desechable de pruebas en `127.0.0.1:55433`.                      |
| `pnpm test:db`        | Integración del servidor contra PostgreSQL real (usa `.env.test`/valores por defecto). |
| `pnpm test:e2e`       | Playwright completo (levanta API y web de prueba).                                     |
| `pnpm test:e2e:smoke` | Playwright sobre los flujos críticos `@smoke`.                                         |
| `pnpm check`          | Compuerta completa antes de integrar a `main`.                                         |

Las pruebas de integración crean las tablas aplicando las migraciones reales; nunca usan una
base con datos reales. `compose.test.yaml` usa `tmpfs`, por lo que la base de pruebas se
descarta al detenerse.

---

## Estructura

```
apps/
  server/   Fastify + PostgreSQL + migraciones SQL + Drizzle
  web/      Vite + React + TanStack + shadcn/ui + PWA
deploy/     Compose y guía de instalación
docs/       Documentación canónica y ADRs
prompts/    Prompts de trabajo para asistentes
scripts/    Utilidades del monorepo
```

---

## Solución de problemas

- **`DATABASE_URL is required`**: falta `.env.dev` o no contiene la variable; `pnpm dev` carga
  `.env.dev` por defecto.
- **`role nexa_app does not exist`**: el runner de migraciones necesita `MIGRATION_DATABASE_URL`
  y `NEXA_APP_PASSWORD` la primera vez.
- **Puerto ocupado**: ajusta `PORT`/`WEB_PORT`/`DB_PORT` en el entorno o `.env.dev`.
- **Playwright sin navegador**: ejecuta `pnpm --filter @nexa/web exec playwright install chromium`.

---

[Volver al índice de documentación](../README.md)
