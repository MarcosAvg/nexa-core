# 0012 — Las acciones generan tiquets según la capacidad

---

## Contexto

Los tiquets se capturaban manualmente en el módulo de Tiquets y las acciones de personal y
medios exigían directamente la capacidad de gestión. Se requiere que la solicitud nazca en el
lugar donde el usuario intenta el cambio, sin duplicar formularios ni permitir que la UI
decida la autorización.

---

## Alternativas

1. Reutilizar `POST /api/tickets` con contratos por tipo y que la web elija directo o tiquet.
2. Un solo endpoint por acción que decide directo o tiquet en el servidor (elegida).
3. Rutas dedicadas de solicitud separadas de las directas.

La opción 2 concentra la decisión de permisos y validación en el servidor, evita duplicar
contratos y deja una sola llamada por formulario. La opción 1 deja la elección en la UI y la 3
duplica endpoints y validaciones.

---

## Decisión

- Cada acción con tipo de tiquet existente usa su endpoint de siempre (`POST /api/personnel`,
  `PATCH /api/personnel/:id`, `block`, `terminate`, `replace-media` y el nuevo
  `POST /api/access-media/:id/failure-report`). El servidor ejecuta directo si la cuenta tiene
  la capacidad del módulo y crea el tiquet si solo tiene `tickets.create`; el reporte de falla
  siempre crea tiquet y acepta `tickets.create` o `media.manage`.
- Los endpoints de doble modo responden con `{ result: 'direct', ... }` o
  `{ result: 'ticket', ticket }`; la creación de tiquet responde 202.
- Se retira `POST /api/tickets` como creación manual.
- `request_data` se valida con el contrato estricto de cada tipo.
- Todas las transiciones y la resolución exigen `tickets.attend` más la capacidad del módulo y
  alcance; las altas se evalúan contra los datos solicitados.
- Editar o retirar medios, asignar, programar, entregar, devolver, responsivas, catálogos,
  estructura, cuentas y roles siguen siendo acciones directas solo con su capacidad. La
  edición de accesos autorizados puede solicitarse como tiquet de modificación.
- Las asignaciones exigen alcance sobre el medio y la persona; los comentarios se limitan a
  solicitante y personal que puede atender.

---

## Consecuencias

- Sin migración de base de datos: se reutilizan `tickets`, `request_data` e
  `inventory_actions`.
- Las respuestas de los endpoints de acción cambian a una unión discriminada; los clientes
  deben revisar `result`.
- No se pueden crear tiquets arbitrarios por API; siempre provienen de una acción validada.

---

## Forma de revertir

Restaurar `POST /api/tickets` y la creación manual en la web, quitar la validación estricta de
`request_data` y retirar la exigencia de capacidad de módulo en las transiciones. Los datos
existentes de tiquets siguen siendo compatibles.

---

[Volver al índice de ADR](README.md)
