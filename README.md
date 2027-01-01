# Nexa Core

Plataforma self-hosted para la **gestión general de accesos, personal operativo, medios de
acceso, solicitudes internas, auditoría y reportes**. Multiusuario, con roles y alcances, PWA y
open source.

> **Estado:** esquema SQL, API de servidor y pantallas de dominio implementados. Consulta
> [`docs/concepts/negocio.md`](docs/concepts/negocio.md) y
> [`docs/reference/limitaciones.md`](docs/reference/limitaciones.md) para los límites vigentes.

## Stack

| Capa          | Tecnología                                                             |
| ------------- | ---------------------------------------------------------------------- |
| Frontend      | Vite + React + TypeScript (SPA/PWA), Tailwind CSS 4, shadcn/ui         |
| Datos web     | TanStack Router, TanStack Query, TanStack Table, React Hook Form + Zod |
| Backend       | Fastify 5 + TypeScript, PostgreSQL 17, Drizzle ORM, migraciones SQL    |
| Autenticación | Sesiones opacas en cookie HttpOnly, Argon2id, autorización en servidor |
| Pruebas       | Vitest (unitarias e integración con PostgreSQL real), Playwright       |
| Despliegue    | Docker Compose (PostgreSQL + app) detrás de un proxy HTTPS             |

## Inicio rápido

Requisitos: Node.js ≥ 22, pnpm 12 y Docker (para PostgreSQL local).

```bash
pnpm install
cp .env.dev.example .env.dev
# Los valores de ejemplo funcionan en local; para una instancia real usa secretos propios
pnpm db:start
pnpm dev
```

Abre `http://localhost:5173`. La aplicación pedirá crear el primer administrador cuando la base
no tenga usuarios.

Comandos frecuentes:

| Comando               | Descripción                                          |
| --------------------- | ---------------------------------------------------- |
| `pnpm dev`            | Servidor de desarrollo (web + API)                   |
| `pnpm check:fast`     | Lint + tipos + pruebas unitarias                     |
| `pnpm check`          | Compuerta completa (incluye PostgreSQL real y build) |
| `pnpm test:db:start`  | Levanta el PostgreSQL desechable de pruebas          |
| `pnpm test:db`        | Pruebas de integración contra PostgreSQL de pruebas  |
| `pnpm db:reset`       | Reconstruir la base local                            |
| `pnpm test:e2e:smoke` | Flujos críticos de Playwright                        |

Más detalle en [`docs/start/desarrollo.md`](docs/start/desarrollo.md).

## Documentación

- [`docs/README.md`](docs/README.md) — índice por tareas.
- [`docs/start/operacion.md`](docs/start/operacion.md) — guía de uso y operación diaria.
- [`deploy/README.md`](deploy/README.md) — instalación self-hosted, respaldos y actualización.
- [`docs/decisions/`](docs/decisions/README.md) — decisiones de arquitectura.
- [`AGENTS.md`](AGENTS.md) — guía para asistentes de código.

## Licencia

MIT — consulta [`LICENSE`](LICENSE).
