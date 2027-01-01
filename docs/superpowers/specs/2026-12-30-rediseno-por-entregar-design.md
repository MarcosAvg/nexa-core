# Rediseño de la tarjeta «Por entregar» — diseño

**Fecha:** 2026-12-30

## Intención y por qué

En la vista «Por entregar» cada persona es una tarjeta con dos bloques apilados: sus datos y la lista de medios pendientes. Hoy ambos bloques pesan igual y los datos de la persona son escasos (solo nombre, número de empleado y unidad). El objetivo es que los datos de la persona tengan más detalle y más peso visual, sin dejar de ver de un vistazo los medios que faltan por entregar.

## Objetivos

- Mostrar en la tarjeta: puesto, número de empleado, unidad, área/equipo, ubicación (edificio · piso), correo y horario, además del nombre.
- Dar al bloque de la persona un peso visual claramente mayor que a la lista de medios.
- Mantener la vista de tarjetas apiladas y las acciones existentes («Ver persona», «Ver medio»).

## No objetivos

- No cambiar la estructura de la página (filtros, paginación, lista de tarjetas).
- No crear endpoints nuevos ni tocar permisos: los datos viajan en la respuesta existente de `GET /api/pending-deliveries`.
- No mostrar aquí la situación de accesos ni el perfil completo de la persona.

## Anti-objetivos

- Que la tarjeta se alargue de más o esconda los medios.
- Que los datos extra queden como texto secundario apagado: son la información más importante.

## Restricciones

- Código, tablas y columnas en inglés; interfaz y docs en es-MX.
- Componentes y tokens existentes (`bg-card`, `text-muted-foreground`, `StatusBadge`, etc.); nada de colores nuevos hardcodeados.
- Los campos ya existen en `public.personnel`, `public.buildings` y `public.floors`; no hace falta migración.

## Alternativas consideradas

|                 | Enfoque                                                                                                     | Por qué no                                                                                   |
| --------------- | ----------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| **A (elegida)** | Una columna: bloque de persona destacado arriba con todos los datos; medios debajo en un bloque más ligero. | —                                                                                            |
| B               | En escritorio, tarjeta en dos columnas: perfil a la izquierda y medios a la derecha.                        | La usuaria prefirió A; B reduce el ancho disponible para los medios y añade otro breakpoint. |
| C               | Página convertida en lista compacta + panel lateral con el detalle de la persona seleccionada.              | Cambio de página demasiado grande y se pierde la vista de varias personas a la vez.          |

## Diseño elegido (A)

### Servidor

Ampliar `PendingDeliveryPerson` en `apps/server/src/deliveries/pending-deliveries.ts`:

`position`, `areaTeam`, `email`, `buildingName`, `floorName`, `scheduleStartTime`, `scheduleEndTime`.

- En `listPersonPage`, agregar los `left join` a `public.buildings` (`p.building_id`) y `public.floors` (`p.base_floor_id`) y seleccionar `p.position`, `p.area_team`, `p.email`, `p.building_id`, `p.base_floor_id`, `p.schedule_start_time::text`, `p.schedule_end_time::text`.
- Formatear horas con `shortTime` (HH:MM), igual que el resto del personal; devolver los nombres ya resueltos en el DTO.
- Actualizar el tipo de salida y las pruebas de `apps/server/test/db/pending-deliveries.test.ts`.

### Web

- Extender `pendingDeliveryPersonSchema` en `apps/web/src/features/deliveries/schemas.ts` con los nuevos campos.
- En `pending-delivery-person-card.tsx`:
  - **Bloque de persona** (superficie tenue, p. ej. `bg-muted/40`, con borde inferior): avatar de iniciales, nombre (título), puesto, badge de pendientes; debajo una `<dl>` de dos columnas (una en móvil) con Número de empleado, Unidad, Área / equipo, Ubicación, Correo y Horario; y el botón «Ver persona». Tipografía más grande/pesada que la lista de medios.
  - **Lista de medios**: encabezado «Medios pendientes (N)» y las filas existentes (`DeliveryRow`) sin cambios funcionales.
  - Valores nulos: número de empleado → «Sin número»; correo, unidad, edificio, piso → «—». Si no hay medios, la lista ya no se muestra vacía (se omite la sección o se muestra vacía; decidir en el plan: omitir).
- Mantener accesibilidad: `dl/dt/dd`, `overflow-wrap: anywhere` para correos largos, botones con `min-h-11` existentes.

## Archivos a tocar

- `apps/server/src/deliveries/pending-deliveries.ts`
- `apps/server/test/db/pending-deliveries.test.ts`
- `apps/web/src/features/deliveries/schemas.ts`
- `apps/web/src/features/deliveries/components/pending-delivery-person-card.tsx`
- Pruebas de componente/dominio si aplican en `apps/web/src/features/deliveries/`.
