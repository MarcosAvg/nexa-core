# Nexa Core

Plataforma autoalojable y de código abierto para la **gestión de accesos, personal operativo,
medios de acceso, tiquets, acceso provisional, auditoría y exportaciones**. Multiusuario, con
roles y alcances configurables, PWA instalable y sin dependencia obligatoria de servicios
externos.

> **Estado:** funcional y en desarrollo activo. Los módulos de dominio, la API y las pantallas
> están implementados; consulta los límites vigentes en
> [`docs/reference/limitaciones.md`](docs/reference/limitaciones.md).

## Capacidades principales

- **Cuentas, roles y alcance:** sesiones locales, roles sobre un catálogo fijo de capacidades y
  alcance independiente por edificio y unidad organizacional; la autorización vive en el
  servidor.
- **Estructura:** edificios con pisos y accesos especiales, unidades organizacionales con
  jerarquía y catálogo de horarios.
- **Personal:** datos base, accesos autorizados por tipo de medio, estados administrativos,
  situación de acceso derivada, bloqueo, baja y reactivación.
- **Medios y responsivas:** inventario, asignación, programación, entrega con responsiva PDF
  inmutable, devolución, baja y reposición con historial.
- **Tiquets:** altas, modificaciones, bajas, bloqueos, asignación de medio, reposición y
  reportes de falla; atención con responsables, comentarios, resolución e importación XLSX.
- **Acceso provisional:** registro de ingresos sin medio, pases temporales con QR, verificación
  de visitas de Mi Oficina, métricas y exportación XLSX.
- **Auditoría y avisos:** bitácora de solo agregar con purga administrativa, notificaciones
  internas, tablero de inicio y exportaciones XLSX de personal, medios y por entregar.

## Stack

| Capa          | Tecnología                                                             |
| ------------- | ---------------------------------------------------------------------- |
| Frontend      | Vite + React + TypeScript (SPA/PWA), Tailwind CSS 4, shadcn/ui         |
| Datos web     | TanStack Router, TanStack Query, TanStack Table, React Hook Form + Zod |
| Backend       | Fastify 5 + TypeScript, PostgreSQL 17, Drizzle ORM, migraciones SQL    |
| Autenticación | Sesiones opacas en cookie HttpOnly, Argon2id, autorización en servidor |
| Pruebas       | Vitest (unitarias e integración con PostgreSQL real), Playwright       |
| Despliegue    | Docker Compose (PostgreSQL + app) detrás de un proxy HTTPS             |

## Instalación en producción

Requisitos: Linux con Docker Engine y Docker Compose v2, un proxy HTTPS que apunte al puerto de
la app y `openssl` para generar secretos.

```bash
cp .env.example .env
openssl rand -hex 32   # úsalo como POSTGRES_OWNER_PASSWORD
openssl rand -hex 32   # úsalo como NEXA_APP_PASSWORD
docker compose up -d --build
```

Edita `.env` con los dos secretos generados y abre la URL pública para crear la cuenta
administradora inicial. El procedimiento completo, respaldos, restauración y actualización están
en [`deploy/README.md`](deploy/README.md).

## Desarrollo local

Requisitos: Node.js ≥ 22 (recomendado 24, ver `.nvmrc`), pnpm 12.8.1 y Docker Engine con Compose
v2 para PostgreSQL local.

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
| `pnpm test:e2e:smoke` | Flujos críticos de Playwright                        |
| `pnpm db:seed`        | Datos ficticios de prueba en una base vacía          |
| `pnpm db:reset`       | Reconstruir la base local                            |

Más detalle en [`docs/start/desarrollo.md`](docs/start/desarrollo.md).

## Documentación

- [`docs/README.md`](docs/README.md) — índice por tareas.
- [`docs/start/operacion.md`](docs/start/operacion.md) — guía de uso y operación diaria.
- [`deploy/README.md`](deploy/README.md) — instalación autoalojada, respaldos y actualización.
- [`docs/decisions/`](docs/decisions/README.md) — decisiones de arquitectura.
- [`docs/reference/configuracion.md`](docs/reference/configuracion.md) — variables de entorno.

## Contribuir y seguridad

- [`CONTRIBUTING.md`](CONTRIBUTING.md) — flujo de ramas, pruebas y documentación.
- [`SECURITY.md`](SECURITY.md) — cómo reportar vulnerabilidades y principios de seguridad.
- [`AGENTS.md`](AGENTS.md) — guía para asistentes de código.

## Licencia

MIT — consulta [`LICENSE`](LICENSE).
