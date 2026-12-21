# Contribuir a Nexa Core

Antes de empezar, lee [`AGENTS.md`](AGENTS.md),
[`docs/reference/convenciones-codigo.md`](docs/reference/convenciones-codigo.md) y
[`docs/start/desarrollo.md`](docs/start/desarrollo.md).

## Flujo

1. Crea una rama desde `main` (`feat/...`, `fix/...`, `docs/...`, `refactor/...`,
   `chore/...`).
2. Haz cambios pequeños con commits en Conventional Commits.
3. Escribe o actualiza pruebas para cada cambio de comportamiento.
4. Actualiza la documentación canónica en el mismo commit.
5. Antes de integrar, ejecuta `pnpm check` completo y asegúrate de que quede en verde.

No debilites pruebas, reglas de lint o de tipos para conseguir un resultado verde. No incluyas
secretos, `.env` ni datos reales.

## Límites de negocio

El dominio de Nexa está en definición. No inventes roles, permisos, estados ni flujos: si una
regla no está documentada en [`docs/concepts/negocio.md`](docs/concepts/negocio.md), pregunta o
regístrala en [`docs/reference/limitaciones.md`](docs/reference/limitaciones.md).
