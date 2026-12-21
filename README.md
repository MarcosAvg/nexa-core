# Nexa Core

Plataforma self-hosted para la **gestión general de accesos, personal operativo, medios de
acceso, solicitudes internas, auditoría y reportes**. Multiusuario, con roles y alcances, PWA y
open source.

> **Estado:** esqueleto técnico inicial (fundamentos de plataforma y entorno profesional).
> Los flujos y reglas de negocio están por definir; consulta
> [`docs/concepts/negocio.md`](docs/concepts/negocio.md) y
> [`docs/reference/limitaciones.md`](docs/reference/limitaciones.md).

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
# Genera secretos propios para las contraseñas de .env.dev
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
| `pnpm test:db`        | Pruebas de integración contra PostgreSQL de pruebas  |
| `pnpm db:reset`       | Reconstruir la base local                            |
| `pnpm test:e2e:smoke` | Flujos críticos de Playwright                        |

Más detalle en [`docs/start/desarrollo.md`](docs/start/desarrollo.md).

## Documentación

- [`docs/README.md`](docs/README.md) — índice por tareas.
- [`AGENTS.md`](AGENTS.md) — guía para asistentes de código.
- [`deploy/README.md`](deploy/README.md) — instalación self-hosted.
- [`docs/decisions/`](docs/decisions/README.md) — decisiones de arquitectura.

## Licencia

MIT — consulta [`LICENSE`](LICENSE).
