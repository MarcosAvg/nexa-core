# Dashboard metrics implementation plan

**Goal:** exponer métricas agregadas de personal, medios y tiquets en el tablero, respetando capacidades y alcance.

**Architecture:** tres endpoints GET en `apps/server/src/dashboard` (`/api/dashboard/personnel`, `/media`, `/tickets`) con agregados SQL por alcance; la web los consume con TanStack Query y muestra tarjetas con conteos y barras CSS (sin gráficas nuevas).

**Tech Stack:** Fastify, Drizzle SQL, Zod, React + TanStack Query, Vitest/PostgreSQL.

## Global Constraints

- Toda consulta aplica alcance y capacidad; sin RLS.
- Indicadores derivados (situación de acceso, en proceso) replican la regla de `access-situation.ts`.
- Español es-MX en UI; código en inglés.

## Tasks

1. Agregados de personal y estructura + pruebas DB (permisos, alcance, situación).
2. Agregados de medios (stock, cobertura por tipo, pendientes) + pruebas DB.
3. Agregados de tiquets (estado, tipo, resultado, antigüedad, tiempos) + pruebas DB.
4. Cliente web: esquemas, API, hooks, tarjetas del tablero y pruebas de dominio.

## Review Focus

- Personal fuera de alcance no aparece en conteos ni nombres de edificios/unidades.
- Personal sin accesos autorizados cuenta como `without_access`.
- Medio entregado con tipo que exige programación no cuenta como listo sin `programmed_at`.
