# 0001 — Repositorio nuevo y stack self-hosted

---

## Contexto

Nexa se rehace desde cero con un stack distinto. La aplicación anterior (Svelte 5 + Supabase)
sigue disponible como referencia funcional; su modelo de datos y sus patrones no se conservan.
El objetivo es una plataforma autoalojable, moderna y fácil de operar, con reglas de negocio
por definir.

---

## Alternativas

1. Rehacer sobre Supabase self-hosted conservando React/shadcn: menos cambio de backend, pero
   arrastra varios contenedores y la lógica sigue repartida entre RLS, triggers y cliente.
2. Reescribir en el repositorio actual sobre ramas: conserva historia pero mezcla tooling,
   dependencias y tentación de copiar patrones viejos.
3. Crear un repositorio nuevo con API Fastify propia, PostgreSQL 17 y SPA React/PWA (elegida).

---

## Decisión

Repositorio nuevo (`nexa-core`), monorepo pnpm con `apps/web` (Vite + React + TypeScript +
Tailwind + shadcn/ui + TanStack) y `apps/server` (Fastify 5 + Drizzle + PostgreSQL 17 +
migraciones SQL). Autenticación local con sesiones opacas y Argon2id. Despliegue con Docker
Compose detrás de un proxy HTTPS.

---

## Consecuencias

- Historia y tooling limpios; la app anterior queda como referencia y no se modifica.
- No hay dependencia obligatoria de servicios externos ni de una segunda fuente de verdad.
- La web habla solo con `/api` del mismo origen; no hay paquetes compartidos de contratos en la
  base inicial (Zod en la frontera y pruebas de contrato).
- Revertir: al ser un repositorio nuevo, la app anterior sigue siendo el punto de retorno hasta
  que exista dominio implementado.

---

[Volver al índice de ADR](README.md)
