# Alta y modificación de persona con accesos Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Crear y modificar personas junto con sus accesos autorizados en una sola operación atómica, directa o por tiquet, manteniendo los medios de acceso separados.

**Architecture:** Los esquemas de alta/modificación de persona aceptan `access` opcional con la forma de `personAccessUpdateSchema`; los servicios y la resolución de tiquets aplican persona y accesos dentro de la misma transacción. En la web, `PersonnelForm` y `TicketCreationResolve` reutilizan un selector de accesos controlado extraído de `PersonAccessForm`, y los resúmenes/resoluciones de tiquet muestran datos y accesos juntos.

**Tech Stack:** Fastify 5, Zod 4, Drizzle/PostgreSQL, React 19, TanStack Query/Router, React Hook Form, Vitest + PostgreSQL.

**Spec:** `docs/superpowers/specs/2026-12-30-alta-modificacion-con-accesos-design.md`

## Global Constraints

- Código, tablas y columnas en inglés; interfaz y documentación en es-MX.
- Mantener archivos <=300 líneas, funciones <=60 líneas, componentes <=150 líneas; sin `any`.
- No debilitar pruebas, lint ni tipos; cambios de permisos llevan pruebas positivas y negativas.
- Sin migración de base de datos; se reutilizan `person_floor_access`, `person_special_access`, `personnel_actions` y `tickets.request_data`.
- `personnel.manage` para cambios directos; sin él, `tickets.create` crea tiquet y se resuelve con `tickets.attend` + `personnel.manage` y alcance.
- Los medios de acceso siguen fuera de este flujo.
- No hacer `git add -A`: hay cambios ajenos sin confirmar en el árbol de trabajo; agregar solo los archivos de cada tarea.

## Review Focus

- Acceso solicitado con edificio fuera del alcance del solicitante o de quien resuelve: debe responder 404/422 y revertir también la persona o los datos base.
- Acceso con piso inexistente o tipo de medio que no aplica al edificio en alta/modificación directa: 422 y sin persona ni cambio de datos persistido.
- Tiquet legado de modificación `{ access }` (sin campos base) sigue validando y resolviéndose por `TicketAccessResolve`/`input.access`.
- Editar solo datos base sin cambiar accesos no debe reescribir ni auditar accesos (la web omite `access` si no cambió; el servidor sin `access` no toca accesos).
- Resolver un tiquet combinado con `changes` sin `access` debe conservar los accesos solicitados; `changes` reemplaza el payload base, no se mezcla campo por campo.

---

### Task 1: Esquemas combinados y alta/modificación directa atómica

**Files:**

- Modify: `apps/server/src/personnel/schemas.ts`, `apps/server/src/personnel/actions.ts`, `apps/server/src/personnel/service.ts`
- Test: `apps/server/test/db/personnel-access-atomic.test.ts`

**Interfaces:**

- Consumes: `personAccessUpdateSchema` (mover antes de `personnelCreateSchema`), `replacePersonAccessInTransaction({ tx, actor, id, input, ticketId? })`.
- Produces: `personnelCreateSchema` y `personnelUpdateSchema` con `access: personAccessUpdateSchema.optional()`; `PersonnelCreateInput`/`PersonnelUpdateInput` incluyen `access?: PersonAccessPayload`.
- `createPersonnelRecord`/`updatePersonnelRecord` registran en `personnel_actions` solo los campos base (excluyen `access` del payload).
- `runMutation` en `service.ts` aplica `replacePersonAccessInTransaction` dentro de la misma transacción cuando `input.access` está presente, tanto en `create` como en `update`.

- [ ] **Step 1: Escribir prueba fallida de alta/modificación directa atómica**

Crear `apps/server/test/db/personnel-access-atomic.test.ts` con `setupAdmin`, `createBaseStructure`, `createPerson`, `personPayload`, `assertStatus`, `cookieHeaders` y un `accessPayload()` local:

```ts
const accessPayload = () => ({
  floorAccess: [{ mediaTypeId: base.mediaTypeId, floorIds: [base.floorId] }],
  specialAccessIds: [base.specialAccessId],
})
```

Probar:

1. `POST /api/personnel` admin con `personPayload(base, { email: 'alta.accesos@example.com' })` + `access` → 201; `GET /api/personnel/:id` devuelve `floorAccess` con `base.floorId` y `specialAccesses` con `base.specialAccessId`.
2. `POST /api/personnel` con `access.floorAccess[0].floorIds = ['00000000-0000-4000-8000-000000000000']` → 422; `GET /api/personnel?search=alta.invalida@example.com&page=1&pageSize=20` devuelve `items: []`.
3. `PATCH /api/personnel/:id` con `{ position: 'Jefa', access: accessPayload() }` → 200 y persona con ambos cambios; otro `PATCH` con `{ position: 'Otro', access: acceso inválido }` → 422 y la persona conserva `position: 'Jefa'` y el acceso anterior.

- [ ] **Step 2: Ejecutar la prueba para verla fallar**

Run: `pnpm --filter @nexa/server exec vitest run test/db/personnel-access-atomic.test.ts`
Expected: FAIL porque Zod rechaza `access` desconocido (`strict`) y el servicio no aplica accesos.

- [ ] **Step 3: Implementar esquemas y transacción**

En `schemas.ts`, declarar `personAccessUpdateSchema` antes de `personnelCreateSchema`; agregar `access: personAccessUpdateSchema.optional()` a ambos esquemas de entrada. En `actions.ts`, desestructurar `access` fuera del payload de auditoría de `createPersonnelRecord`/`updatePersonnelRecord`. En `service.ts`, tras crear/actualizar la persona, si `mutation.input.access` existe llamar `replacePersonAccessInTransaction` con el mismo `tx`, `actor`, `row.id`, `input: mutation.input.access`.

- [ ] **Step 4: Ejecutar prueba y typecheck**

Run: `pnpm --filter @nexa/server exec vitest run test/db/personnel-access-atomic.test.ts && pnpm --filter @nexa/server typecheck`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/server/src/personnel/schemas.ts apps/server/src/personnel/actions.ts apps/server/src/personnel/service.ts apps/server/test/db/personnel-access-atomic.test.ts
git commit -m "feat(personnel): allow atomic personnel and access changes"
```

### Task 2: Tiquets de alta y modificación con accesos

**Files:**

- Modify: `apps/server/src/tickets/schemas.ts`, `apps/server/src/tickets/tickets.ts`, `apps/server/src/tickets/actions.ts`, `apps/server/src/tickets/warnings.ts`
- Test: `apps/server/test/db/personnel-access-tickets.test.ts`, `apps/server/test/db/ticket-warnings.test.ts`

**Interfaces:**

- Consumes: tareas 1 (`personnelCreateSchema`/`personnelUpdateSchema` con `access`) y `validatePersonAccess(tx, scope, floorAccess, specialAccessIds)`.
- Produces: `parseAccessPayload(data: unknown): PersonAccessPayload | null` en `tickets/schemas.ts` (lee `data.access` y lo valida con `personAccessUpdateSchema`).
- El esquema de tiquet de modificación es `personnelUpdateSchema.strict()` (acepta `{ access }` legado y campos base + `access`).
- `resolveCreation` aplica `data.access` (o el de `ticket.request_data` si `changes` no lo trae) en la transacción.
- La modificación resuelve `changes` como payload base completo reemplazante y calcula acceso con precedencia `input.access ?? parsed.access ?? parseAccessPayload(ticket.request_data)`.

- [ ] **Step 1: Escribir pruebas fallidas de tiquets combinados**

En `personnel-access-tickets.test.ts` usando `setupActionTickets`:

1. Solicitante (`requester.cookie`) envía `actionRequest` de tipo `creation` con `personPayload(base, { email: 'tiquet.alta@example.com' })` + `access` → 202, `ticket.requestData.access` igual al enviado; buscando `tiquet.alta@example.com` no hay persona. `personnelManager.cookie` inicia y resuelve con `{ outcome: 'created' }` → 200; la persona creada tiene el acceso solicitado.
2. Alta con ajuste al resolver: resolver con `{ outcome: 'created', changes: { ...personPayload(base, { email: 'tiquet.ajuste@example.com', position: 'Jefa' }), access: accessAjustado } }` crea persona con `position: 'Jefa'` y `accessAjustado`.
3. Modificación combinada por tiquet: solicitante hace `PATCH /api/personnel/:personId` con `{ position: 'Supervisora', access }` → 202 y `ticket.requestData` tiene ambos; resolver con `{ outcome: 'updated' }` aplica ambos. Otro caso: resolver con `{ outcome: 'updated', changes: { position: 'Otra' } }` aplica `position: 'Otra'` y conserva el acceso solicitado (precedencia de respaldo).
4. En `ticket-warnings.test.ts`, agregar caso de modificación combinada ya aplicada (datos y accesos) que devuelve aviso, y caso con datos aplicados pero acceso pendiente que no devuelve el aviso de "ya están aplicados".

- [ ] **Step 2: Ejecutar pruebas para verlas fallar**

Run: `pnpm --filter @nexa/server exec vitest run test/db/personnel-access-tickets.test.ts test/db/ticket-warnings.test.ts`
Expected: FAIL por `access` rechazado en creación/modificación y porque la resolución ignora accesos.

- [ ] **Step 3: Implementar validación, resolución y avisos**

En `tickets.ts`, validar con `parseAccessPayload` y `validatePersonAccess` para `creation` y `modification` en `validateTicketRequestRelations`. En `actions.ts`, implementar la resolución combinada de alta/modificación según Interfaces, conservando `input.access` para tiquets legados y llamando `replacePersonAccessInTransaction` con `ticketId: ticket.id`. En `warnings.ts`, reemplazar `parseAccessModification` por `parseAccessPayload`; avisar solo cuando todas las partes presentes (campos base y accesos) ya están aplicadas; mantener el mensaje actual para accesos solos. Eliminar `accessModificationRequestSchema`/`parseAccessModification` si quedan sin uso.

- [ ] **Step 4: Ejecutar pruebas de tiquets de accesos y resolución**

Run: `pnpm --filter @nexa/server exec vitest run test/db/personnel-access-tickets.test.ts test/db/ticket-warnings.test.ts test/db/access-ticket.test.ts test/db/ticket-modification-resolution.test.ts && pnpm --filter @nexa/server typecheck`
Expected: PASS, incluido el tiquet legado de `access-ticket.test.ts`.

- [ ] **Step 5: Commit**

```bash
git add apps/server/src/tickets/schemas.ts apps/server/src/tickets/tickets.ts apps/server/src/tickets/actions.ts apps/server/src/tickets/warnings.ts apps/server/test/db/personnel-access-tickets.test.ts apps/server/test/db/ticket-warnings.test.ts
git commit -m "feat(tickets): include access in creation and modification tickets"
```

### Task 3: Selector de accesos reutilizable y helpers de payload

**Files:**

- Modify: `apps/web/src/features/personnel/domain/person-access.ts`, `apps/web/src/features/personnel/components/person-access-form.tsx`, `apps/web/src/features/personnel/index.ts`
- Create: `apps/web/src/features/personnel/components/person-access-selector.tsx`
- Test: `apps/web/src/features/personnel/domain/person-access.test.ts`

**Interfaces:**

- `emptyAccessPayload(): PersonAccessPayload` → `{ floorAccess: [], specialAccessIds: [] }`.
- `accessPayloadFromPerson(person: Personnel): PersonAccessPayload` agrupa `floorAccess` por `mediaTypeId` (sin duplicados) y deduplica `specialAccesses`.
- `sameAccessPayload(a: PersonAccessPayload, b: PersonAccessPayload): boolean` compara como conjuntos independientemente del orden.
- `PersonAccessSelector({ options, baseBuildingId, value, onChange })`: selector controlado que reutiliza `AccessBuildingSelector`/`AccessBuildingSection`; edificios activos = seleccionados ∪ abiertos por el usuario; quitar un edificio limpia sus selecciones; cada cambio llama `onChange(payload)`.
- `PersonAccessForm` conserva sus props actuales y envuelve a `PersonAccessSelector`.

- [ ] **Step 1: Escribir pruebas fallidas de helpers**

Agregar a `person-access.test.ts`:

```ts
expect(accessPayloadFromPerson(personaConAccesos)).toEqual({
  floorAccess: [{ mediaTypeId: 'card', floorIds: ['floor-a1'] }],
  specialAccessIds: ['special-a'],
})
expect(
  sameAccessPayload(
    {
      floorAccess: [{ mediaTypeId: 'card', floorIds: ['a', 'b'] }],
      specialAccessIds: ['s1', 's2'],
    },
    {
      floorAccess: [{ mediaTypeId: 'card', floorIds: ['b', 'a'] }],
      specialAccessIds: ['s2', 's1'],
    },
  ),
).toBe(true)
expect(
  sameAccessPayload(emptyAccessPayload(), {
    floorAccess: [{ mediaTypeId: 'card', floorIds: ['a'] }],
    specialAccessIds: [],
  }),
).toBe(false)
```

- [ ] **Step 2: Ejecutar prueba para verla fallar**

Run: `pnpm --filter @nexa/web exec vitest run src/features/personnel/domain/person-access.test.ts`
Expected: FAIL por funciones no definidas.

- [ ] **Step 3: Implementar helpers y selector**

Agregar helpers en `person-access.ts`. Crear `person-access-selector.tsx` extrayendo la lista de edificios/pisos/especiales de `person-access-form.tsx` con valor controlado. Refactorizar `PersonAccessForm` para usar el selector y calcular el resumen desde el payload. Exportar `PersonAccessSelector` en `index.ts`.

- [ ] **Step 4: Ejecutar prueba y typecheck**

Run: `pnpm --filter @nexa/web exec vitest run src/features/personnel/domain/person-access.test.ts && pnpm --filter @nexa/web typecheck`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/features/personnel/domain/person-access.ts apps/web/src/features/personnel/domain/person-access.test.ts apps/web/src/features/personnel/components/person-access-selector.tsx apps/web/src/features/personnel/components/person-access-form.tsx apps/web/src/features/personnel/index.ts
git commit -m "refactor(web): extract reusable person access selector"
```

### Task 4: Formulario de persona con accesos y detalle sin diálogo separado

**Files:**

- Modify: `apps/web/src/features/personnel/components/personnel-form.tsx`, `apps/web/src/features/personnel/components/person-access-card.tsx`, `apps/web/src/features/personnel/api/personnel-api.ts`
- Delete: `apps/web/src/features/personnel/components/person-access-dialog.tsx`
- Test: `apps/web/src/features/personnel/api/personnel-api.test.ts`

**Interfaces:**

- `PersonnelPayload` incluye `access?: PersonAccessPayload`; `formValuesToPayload(values: PersonnelFormValues, access?: PersonAccessPayload): PersonnelPayload` agrega `access` solo si se pasa.
- `PersonnelForm` carga `fetchPersonAccessOptions`, mantiene estado `access` inicial (`emptyAccessPayload()` en alta, `accessPayloadFromPerson(item)` en edición) y muestra la sección "Accesos autorizados" con `PersonAccessSelector` y `baseBuildingId` del campo `buildingId` vigilado.
- Al guardar: en alta siempre envía `access`; en edición envía `access` solo si `!sameAccessPayload(initialAccess, access)`.
- `PersonAccessCard` queda de solo lectura (sin botón/diálogo "Editar accesos"); la edición de accesos se hace desde "Editar persona". Eliminar `PersonAccessDialog` y la función cliente `replacePersonAccess` si queda sin uso; conservar la ruta servidor `PUT /api/personnel/:id/access`.

- [ ] **Step 1: Escribir prueba fallida de payload**

Crear `personnel-api.test.ts`:

```ts
expect(formValuesToPayload(values)).not.toHaveProperty('access')
expect(
  formValuesToPayload(values, {
    floorAccess: [{ mediaTypeId: 't1', floorIds: ['f1'] }],
    specialAccessIds: [],
  }),
).toMatchObject({
  access: {
    floorAccess: [{ mediaTypeId: 't1', floorIds: ['f1'] }],
    specialAccessIds: [],
  },
})
```

- [ ] **Step 2: Ejecutar prueba para verla fallar**

Run: `pnpm --filter @nexa/web exec vitest run src/features/personnel/api/personnel-api.test.ts`
Expected: FAIL porque `formValuesToPayload` no acepta `access`.

- [ ] **Step 3: Implementar formulario, payload y detalle**

Actualizar `personnel-api.ts` y `personnel-form.tsx` según Interfaces; reutilizar `useQuery` con `queryKey: ['personnel', 'access-options']` y mostrar carga/error dentro de la sección. Actualizar descripción del modal: alta registra datos y accesos autorizados; los medios siguen en el detalle. Limpiar `person-access-card.tsx`, eliminar `person-access-dialog.tsx` y ajustar exports/imports.

- [ ] **Step 4: Ejecutar prueba, unitarias web y typecheck**

Run: `pnpm --filter @nexa/web exec vitest run src/features/personnel && pnpm --filter @nexa/web typecheck`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/features/personnel/components/personnel-form.tsx apps/web/src/features/personnel/components/person-access-card.tsx apps/web/src/features/personnel/api/personnel-api.ts apps/web/src/features/personnel/api/personnel-api.test.ts
git rm apps/web/src/features/personnel/components/person-access-dialog.tsx
git commit -m "feat(web): edit person and authorized access together"
```

### Task 5: Resolución y resumen de tiquet de alta con accesos

**Files:**

- Modify: `apps/web/src/features/tickets/components/ticket-creation-resolve.tsx`, `apps/web/src/features/tickets/components/ticket-creation-adjustments.tsx`, `apps/web/src/features/tickets/components/ticket-type-summary.tsx`, `apps/web/src/features/tickets/domain/ticket-data.ts`
- Test: `apps/web/src/features/tickets/domain/ticket-data.test.ts`

**Interfaces:**

- `TicketCreationResolve`: carga `fetchPersonAccessOptions`, estado `access` inicializado desde `ticket.requestData.access` (`personAccessPayloadSchema.safeParse`, si no `emptyAccessPayload()`), renderiza `PersonAccessSelector` con `baseBuildingId` del `buildingId` vigilado, y envía `resolveTicket(ticket.id, { changes: formValuesToPayload(values, access), note })`.
- `TicketCreationAdjustments` recibe `access: PersonAccessPayload`, `accessOptions?: PersonAccessOptions`; si la solicitud trae `access` y `!sameAccessPayload(requested, access)`, muestra una fila "Accesos autorizados" con etiquetas legibles de `requestDataEntries('creation', { access }, { access: accessOptions })` para solicitado y actual; "Restaurar solicitud" restaura también los accesos.
- `requestDataEntries(type, data, labels)` devuelve `[...personnelEntries(data, labels), ...accessEntries(data.access, labels?.access)]` para `creation`/`modification` (así el alta combinada muestra datos y accesos).
- `ticket-type-summary.tsx`: habilita `accessOptions` cuando `requestData.access` existe en `creation` o `modification`; `CreationSummary` pasa `labels` con `access`; `ModificationSummary` muestra `TicketChangesSummary` y `TicketAccessSummary` si hay datos y accesos, o solo `TicketAccessSummary` si es un tiquet legado de solo accesos.

- [ ] **Step 1: Escribir prueba fallida de entradas de alta con accesos**

Agregar a `ticket-data.test.ts` un caso `requestDataEntries('creation', { firstName: 'Ana', lastName: 'Pérez', access: { floorAccess: [...], specialAccessIds: [...] } }, labelsConAccess)` que devuelva `Nombres`, `Apellidos`, `Pisos por tipo de medio` y `Accesos especiales`.

- [ ] **Step 2: Ejecutar prueba para verla fallar**

Run: `pnpm --filter @nexa/web exec vitest run src/features/tickets/domain/ticket-data.test.ts`
Expected: FAIL porque creación solo devuelve entradas de persona.

- [ ] **Step 3: Implementar resolución, ajustes y resumen**

Actualizar `ticket-data.ts`, `ticket-creation-resolve.tsx`, `ticket-creation-adjustments.tsx` y `ticket-type-summary.tsx` según Interfaces, reutilizando `PersonAccessSelector`, `sameAccessPayload` y `requestDataEntries`. Mantener el flujo de duplicados y el botón "Restaurar solicitud" reiniciando datos y accesos.

- [ ] **Step 4: Ejecutar pruebas y typecheck web**

Run: `pnpm --filter @nexa/web exec vitest run src/features/tickets/domain && pnpm --filter @nexa/web typecheck`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/features/tickets/components/ticket-creation-resolve.tsx apps/web/src/features/tickets/components/ticket-creation-adjustments.tsx apps/web/src/features/tickets/components/ticket-type-summary.tsx apps/web/src/features/tickets/domain/ticket-data.ts apps/web/src/features/tickets/domain/ticket-data.test.ts
git commit -m "feat(web): include access in creation ticket resolution and summary"
```

### Task 6: Resolución de modificación combinada en web

**Files:**

- Modify: `apps/web/src/features/tickets/components/ticket-modification-resolve.tsx`, `apps/web/src/features/tickets/components/ticket-modification-compare.tsx`
- Create: `apps/web/src/features/tickets/domain/modification-access.ts`
- Test: `apps/web/src/features/tickets/domain/modification-access.test.ts`

**Interfaces:**

- `isAccessOnlyModification(requestData: Record<string, unknown>): boolean` en `domain/modification-access.ts`: `true` solo si existe `access` y no hay otras claves.
- `TicketModificationResolve`: si `ticketAccessRequest(ticket)` existe y `isAccessOnlyModification(ticket.requestData)` es `true`, renderiza `TicketAccessResolve` (comportamiento legado); en cualquier otro caso renderiza `TicketModificationCompare`.
- `TicketModificationCompare`: cuando `ticketAccessRequest(ticket)` existe, consulta `fetchPersonAccessOptions`, muestra `TicketAccessSummary` debajo de la comparación de datos y envía `resolveTicket(ticket.id, { changes: formValuesToPayload(values, access), note })` con el acceso solicitado (o sin `access` si no hay).
- Sin acceso en la solicitud, el payload y comportamiento quedan iguales a hoy.

- [ ] **Step 1: Escribir prueba fallida del helper de clasificación**

Crear `modification-access.test.ts`:

```ts
expect(
  isAccessOnlyModification({
    access: { floorAccess: [], specialAccessIds: [] },
  }),
).toBe(true)
expect(
  isAccessOnlyModification({
    access: { floorAccess: [], specialAccessIds: [] },
    position: 'Jefa',
  }),
).toBe(false)
expect(isAccessOnlyModification({ position: 'Jefa' })).toBe(false)
```

Run: `pnpm --filter @nexa/web exec vitest run src/features/tickets/domain/modification-access.test.ts` → FAIL por módulo/función no definida.

- [ ] **Step 2: Implementar helper, resolución y comparación combinadas**

Crear `domain/modification-access.ts` con `isAccessOnlyModification` y actualizar `TicketModificationResolve`/`TicketModificationCompare` según Interfaces; usar `TicketAccessSummary` con `labels={{ access: options.data }}` y manejar carga/error de opciones. Mantener `TicketAccessResolve` para tiquets legados.

- [ ] **Step 3: Ejecutar pruebas y typecheck web**

Run: `pnpm --filter @nexa/web exec vitest run src/features/tickets/domain && pnpm --filter @nexa/web typecheck`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/features/tickets/components/ticket-modification-resolve.tsx apps/web/src/features/tickets/components/ticket-modification-compare.tsx apps/web/src/features/tickets/domain/modification-access.ts apps/web/src/features/tickets/domain/modification-access.test.ts
git commit -m "feat(web): resolve combined modification tickets with access"
```

### Task 7: Documentación y verificación completa

**Files:**

- Modify: `docs/concepts/negocio.md`, `docs/reference/permisos.md` (y `docs/reference/limitaciones.md` si aplica)

- [ ] **Step 1: Actualizar documentación**

En `negocio.md`, documentar que alta y modificación de persona incluyen accesos autorizados en la misma operación/tiquet, con validación de alcance y tipo de medio, y que la asignación de medios sigue separada. En `permisos.md`, actualizar los casos de creación/modificación (accesos validados contra alcance al solicitar y al resolver; tiquet legado de solo accesos sigue funcionando).

- [ ] **Step 2: Verificación completa**

Run: `pnpm check`
Expected: lint, typecheck, check:static, test:unit, test:db y build en verde. Si falla algo, corregirlo y volver a ejecutar; reportar salida real.

- [ ] **Step 3: Commit**

```bash
git add docs/concepts/negocio.md docs/reference/permisos.md docs/superpowers/specs/2026-12-30-alta-modificacion-con-accesos-design.md docs/superpowers/plans/2026-12-30-alta-modificacion-con-accesos.md
git commit -m "docs: document atomic person and access changes"
```
