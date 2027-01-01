# 0004 — Monorepo pnpm y documentación por tareas

---

## Contexto

El proyecto tiene dos aplicaciones (web y servidor), documentación de producto y guías de
operación. Se necesita una estructura predecible para agentes y personas, inspirada en la
experiencia de un proyecto hermano (Axia) sin heredar su dominio.

---

## Decisión

- Monorepo pnpm con `apps/web`, `apps/server`, `deploy/`, `docs/`, `scripts/` y `prompts/`.
- Documentación agrupada por tarea: `docs/concepts/`, `docs/reference/`, `docs/start/`,
  `docs/decisions/`. `opencode.json` carga como instrucciones las referencias canónicas.
- `AGENTS.md` fija modo de trabajo, stack, comandos, reglas de oro y límites que requieren
  confirmación.
- Reglas de calidad ejecutables: ESLint con límites de tamaño/complejidad, dependency-cruiser,
  knip, Prettier, lint-staged, commitlint, Vitest y Playwright.

---

## Consecuencias

- Un clon nuevo se orienta con README, `AGENTS.md` y `docs/README.md`.
- La documentación de dominio empieza como borrador; no se hereda la especificación de Axia.
- Revertir: la estructura es independiente de la app anterior.

---

[Volver al índice de ADR](README.md)
