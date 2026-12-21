# Bootstrap de nexa-core

Actúa como ingeniero de software senior. Vas a iniciar un proyecto nuevo en
`/home/marcosv/repos/nexa-core` (repo git ya inicializado) para rehacer Nexa, una plataforma
self-hosted de control de accesos, gestión de personal, inventario de medios de acceso,
solicitudes/tiquets, auditoría y reportes, multiusuario y PWA.

## Referencias (solo lectura)

- `/home/marcosv/repos/nexa`: app actual (Svelte 5 + Supabase). Úsala solo como referencia
  funcional de qué hace hoy la app. No copies código, SQL, componentes ni arrastres su modelo
  de datos.
- `/home/marcosv/repos/axia`: referencia de ingeniería con el stack objetivo. Toma estructura
  de repo, tooling, documentación, estilo de `AGENTS.md` y convenciones, patrones de servidor,
  pruebas, compose y CI. **No** copies su dominio, reglas de negocio, migraciones ni textos.

## Stack aprobado

- Monorepo pnpm: `apps/web`, `apps/server`, `deploy/`, `docs/` (sin paquete compartido de
  contratos; Zod en la frontera HTTP y pruebas de contrato).
- Web: Vite + React + TypeScript (SPA/PWA), Tailwind + shadcn/ui, TanStack Router/Query/Table,
  React Hook Form + Zod, Recharts, Lucide.
- Server: Fastify 5 + TypeScript, PostgreSQL 17, Drizzle para consultas y SQL versionado en
  migraciones como única fuente de verdad del esquema.
- Auth local: sesiones opacas en cookie `HttpOnly`, Argon2id, autorización en servidor (sin
  RLS). Roles/scopes definidos por negocio.
- Tiempo real: SSE. Adjuntos: almacenamiento privado en volumen (TUS/Sharp si aplica). Sin
  servicios externos obligatorios.
- Pruebas: Vitest unitario, Vitest contra PostgreSQL real, Playwright E2E/smoke.
- Calidad: ESLint, Prettier, TypeScript strict, dependency-cruiser, knip, husky, lint-staged,
  commitlint. Node 24 y pnpm.
- Despliegue: Docker Compose (Postgres 17 + app) y proxy inverso existente.

## Reglas de trabajo

- Código, tablas y columnas en inglés; UI y documentación en español es-MX.
- Lógica de negocio en servicios del servidor y funciones puras; los componentes no llaman a
  `/api` directamente.
- No inventes reglas de negocio, permisos ni flujos: si no están documentados, regístralos como
  pregunta abierta en `docs/reference/limitaciones.md`.
- No implementes migración de datos del sistema anterior.
- No implementes todavía el motor de solicitudes/tiquets ni pantallas de dominio; esta fase es
  la base técnica y documental.
- Secretos fuera del repo; nunca los muestres ni registres.
- Actualiza documentación y ADRs en el mismo commit que cambie una decisión.

## Alcance de esta fase (sin lógica de negocio)

1. Inicializar monorepo pnpm con `apps/web` y `apps/server`, scripts raíz y configuración
   compartida (TS, lint, formato, tests, límites de dependencias).
2. Configurar entorno local: `compose.dev.yaml` con PostgreSQL 17, `.env*.example`, scripts de
   arranque/reseteo y base de pruebas aislada.
3. Servidor mínimo: config validada con Zod, logger Fastify, `/api/health`, cliente y runner de
   migraciones SQL (con rol dueño y rol de app limitado), esqueleto de auth local y bootstrap
   del primer administrador. Sin tablas de dominio.
4. Web mínima: app shell, login/logout, manejo de sesión, tema/base visual con shadcn/ui, ruta
   protegida de ejemplo y PWA base. Sin pantallas de dominio.
5. Pruebas base: unitarias de ejemplo, integración del health/migraciones contra Postgres real
   y smoke E2E de login.
6. CI: workflow con install, lint, typecheck, tests, build.
7. Compose de producción y docs de instalación mínimos.
8. Actualizar README, `docs/README.md`, `AGENTS.md` y ADRs con lo construido.

## Definición de terminado

- `pnpm check` en verde y `docker compose` levanta Postgres + app desde cero.
- Clon limpio sigue las instrucciones del README sin pasos ocultos.
- Existen ADRs de: stack, sin migración de datos, SQL como fuente de verdad y autorización en
  servidor.
- No hay tablas, rutas ni textos de negocio inventados.

Al terminar, entrega un resumen con: decisiones tomadas, comandos ejecutados y su resultado
real, estructura creada, y lista de preguntas abiertas para la siguiente fase.
