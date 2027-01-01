# Alta y modificación de persona con accesos autorizados — diseño

**Fecha:** 2026-12-30

## Intención y por qué

Hoy los datos base de una persona y sus accesos autorizados viven en flujos separados: el alta
directa o por tiquet solo crea los datos base y los accesos se asignan después desde el detalle
(`PUT /api/personnel/:id/access`) o en otro tiquet de modificación. Una persona recién dada de
alta queda sin accesos hasta un segundo paso, y quien solicita el alta no puede incluir los
accesos en la misma solicitud.

La asignación de medios de acceso se mantiene separada: sigue su propio flujo y capacidad
(`media.manage`). Datos base y accesos autorizados comparten `personnel.manage`, así que se
pueden unir sin agregar permisos ni tipos de tiquet.

## Objetivos

- Crear una persona y sus accesos autorizados en una sola transacción, tanto en modo directo
  como al resolver un tiquet de alta.
- Modificar datos base y accesos autorizados en una sola operación, tanto directo como en un
  solo tiquet de modificación.
- Permitir que quien solicita un alta o modificación incluya los accesos en la misma solicitud,
  con las mismas validaciones de alcance y tipo de medio que hoy tiene `PUT /:id/access`.
- Editar accesos de una persona existente desde el formulario de edición ("Editar persona"),
  sin un diálogo separado.
- Mantener compatibilidad con tiquets de modificación existentes que solo piden accesos
  (`{ access: ... }`).

## No objetivos

- Incluir asignación de medios (tarjetas u otros) en el alta o la modificación de persona.
- Cambiar el flujo de tiquets de asignación, reposición, entrega o responsivas.
- Crear tipos de tiquet nuevos, capacidades nuevas o cadenas de aprobación.
- Migrar datos: las tablas `person_floor_access` y `person_special_access` no cambian.

## Anti-objetivos

- Personas creadas "a medias" si los accesos fallan: la creación y los accesos deben ser
  atómicos.
- Que editar un dato base reescriba o audite accesos sin que hayan cambiado.
- Duplicar el selector de accesos entre formulario de alta, edición y resolución de tiquets.

## Restricciones

- La autorización vive en el servidor: `personnel.manage` para cambios directos; sin ella,
  `tickets.create` crea tiquet y se resuelve con `tickets.attend` + `personnel.manage` y alcance
  sobre el recurso.
- Los accesos se validan con `validatePersonAccess` (tipo de medio aplicable al edificio del
  piso y alcance sobre los nodos); la persona creada se valida contra el alcance del actor que
  crea o resuelve.
- Código, tablas y columnas en inglés; interfaz y documentación en es-MX.
- Sin migración de base de datos.

## Alternativas consideradas

|                 | Enfoque                                                                                                                 | Decisión                                                             |
| --------------- | ----------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| A               | Alta atómica con accesos; modificación sigue separada.                                                                  | Se descartó por decisión de producto: unificar también modificación. |
| **B (elegida)** | Alta y modificación atómicas con accesos, directo y por tiquet; el formulario de edición absorbe el diálogo de accesos. | —                                                                    |
| C               | Orquestar desde el cliente (crear persona y luego llamar a accesos).                                                    | Descartada: no es atómica.                                           |

## Diseño elegido

### Contrato de API y esquemas

- `personnelCreateSchema` acepta `access?: personAccessUpdateSchema` (misma forma que
  `PUT /:id/access`: `floorAccess`, `specialAccessIds`).
- `personnelUpdateSchema` acepta los campos base opcionales actuales más
  `access?: personAccessUpdateSchema`.
- El esquema de tiquet de modificación se simplifica al esquema combinado (los campos base y
  `access` son opcionales); un tiquet legado `{ access }` sigue validando. Se conserva un
  helper para extraer/validar la parte de accesos de un payload.
- `POST /api/personnel` y `PATCH /api/personnel/:id` aceptan el esquema combinado. `PUT
/api/personnel/:id/access` se conserva como API de accesos para compatibilidad, aunque la web
  deja de usarlo.
- No hay cambios de base de datos.

### Servidor

- Alta directa: en la misma transacción, crear la persona y, si viene `access`, reemplazar sus
  accesos con `replacePersonAccessInTransaction`. Si los accesos son inválidos o fuera de
  alcance, se revierte también la persona.
- Modificación directa: en la misma transacción, actualizar los campos presentes y, si viene
  `access`, reemplazar los accesos. Si algo falla, no se aplica ninguna de las dos partes.
- Tiquet de alta: al crearlo se valida el alcance de la persona solicitada y los accesos
  solicitados con el alcance del solicitante. Al resolverlo se crea la persona y se aplican los
  accesos en la misma transacción, usando los datos/accesos ajustados por quien resuelve
  (`changes`), con su alcance.
- Tiquet de modificación: al crearlo se valida el alcance de la persona y, si hay accesos, los
  nodos solicitados. Al resolverlo se actualizan los campos presentes y se aplican los accesos
  presentes (o `input.access` para tiquets legados de solo accesos) en la misma transacción.
- Auditoría y acciones de inventario existentes: la acción de persona registra solo los campos
  de persona; los accesos se registran con `access_updated` (o el evento existente) y ambos
  llevan el `ticket_id` cuando corresponde. Sin eventos nuevos salvo los ya existentes.
- Avisos de tiquet: los de modificación advierten cuando **todo** lo solicitado (todos los
  campos base presentes y los accesos presentes) ya está aplicado; con solo una parte presente
  se comporta como hoy. El aviso de duplicado de alta no cambia.

Forma del `resolveTicket` combinado: `changes` puede traer campos base y `access`; se mantiene
`access` en la raíz para compatibilidad con el flujo actual de solo accesos. Precedencia: el
acceso de `input.access` (si viene), luego `changes.access`, luego el de la solicitud. Como hoy,
si viene `changes` reemplaza el payload base solicitado (no se mezcla campo por campo); la web
envía siempre el payload completo de datos más los accesos.

### Web

- Extraer de `PersonAccessForm` un selector controlado reutilizable (edificios, pisos por tipo
  de medio, accesos especiales) que reciba las opciones, el edificio base actual para marcar
  la estrella y un valor/`onChange`. `PersonAccessForm` lo envuelve para el diálogo existente.
- `PersonnelForm` (alta y edición) agrega la sección "Accesos autorizados" con ese selector,
  debajo de adscripción y ubicación. En alta parte vacío; en edición parte de los accesos
  actuales de la persona. El edificio base resaltado sigue al `buildingId` elegido en el
  formulario.
- El payload de alta incluye `access`. En edición se incluye `access` solo si cambió respecto a
  los accesos iniciales, para no reescribir accesos en cada edición de datos.
- `PersonAccessCard` queda como vista de solo lectura; se elimina el botón/diálogo "Editar
  accesos" del detalle. Editar persona es el punto para cambiar datos y accesos.
- Resolución de tiquet de alta: incluye el selector de accesos precargado desde
  `requestData.access` (o vacío para tiquets antiguos) y envía el resultado en `changes`.
- Resolución de tiquet de modificación: muestra la comparación de datos y, si hay accesos en la
  solicitud, el diff de accesos; al resolver aplica ambos en una llamada.
- Resumen/detalle de tiquet: el alta muestra los accesos solicitados; la modificación combina
  datos y accesos cuando ambos existen. El resumen de creación carga las opciones de accesos
  igual que hoy lo hace la modificación.
- Los ajustes de la solicitud en resolución de alta muestran también cambios de accesos
  respecto a lo solicitado.
- La asignación de medios (paneles, diálogos y tiquets de asignación) no se toca.

## Flujo de usuario

```
Nueva persona (admin/gestor con personnel.manage)
  Datos personales → Adscripción y ubicación → Accesos autorizados → Jornada → Cuenta
  Guardar → POST /api/personnel { ...datos, access } → persona + accesos en una transacción

Solicitante (solo tickets.create)
  Misma pantalla → Crear tiquet de alta con datos + accesos
  Quien atiende → Resuelve ajustando datos/accesos → persona + accesos en una transacción

Editar persona
  Mismo formulario con accesos actuales → PATCH { ...datos, access? } (directo o tiquet)
```

## Archivos a tocar

- Servidor: `apps/server/src/personnel/{schemas,actions,access-actions,service,routes}.ts`,
  `apps/server/src/tickets/{schemas,tickets,actions,warnings}.ts`.
- Web: `apps/web/src/features/personnel/{schemas,api,components,domain}` (formulario, selector
  extraído, tarjeta de accesos, payload), `apps/web/src/features/tickets/{components,domain}`
  (resolución y resúmenes de alta/modificación, `ticket-data`, ajustes).
- Pruebas de servidor en `apps/server/test/db/` (alta/modificación con accesos, tiquets,
  permisos y alcance, atomicidad y compatibilidad legada) y unitarias web/dominio en
  `apps/web/src/features/{personnel,tickets}`.
- Documentación: `docs/concepts/negocio.md`, `docs/reference/permisos.md` y
  `docs/reference/limitaciones.md` si cambia algún límite vigente.

## Riesgos y bordes

- Tiquets abiertos de modificación con solo `{ access }` deben seguir resolviéndose.
- El alcance de quien resuelve puede diferir del solicitante: la validación al resolver manda
  y un acceso fuera de alcance revierte toda la operación.
- Si el formulario envía `access` vacío en edición, se interpreta como quitar todos los accesos;
  por eso solo se envía cuando cambió.
- Evitar que la lógica de comparación de campos base (`PersonnelFormValues`) se contamine con
  accesos: el estado de accesos se maneja aparte en los formularios.
