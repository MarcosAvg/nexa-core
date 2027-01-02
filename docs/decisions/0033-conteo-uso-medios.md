# 0033 — Conteo de uso de medios

---

## Contexto

La instancia anterior tenía un módulo de conteo de uso que cruzaba un reporte XLSX de folios y
conteos con el inventario de medios. La operación necesita seguir cruzando archivos externos
(una fila por folio y conteo, con columnas de fecha opcionales) contra los medios del inventario
sin persistir el archivo ni los resultados. El cruce debe respetar el tipo de medio configurado,
la asignación activa de la persona y el alcance del actor, y debe permitir exportar el análisis.

---

## Alternativas

1. Persistir importaciones y resultados de uso en tablas nuevas: permitiría historial y
   comparación entre cargas, pero agrega esquema, retención de archivos y datos personales, y
   obliga a versionar o limpiar cargas; no hay requisito de historial.
2. Procesar al momento en el servidor (elegida): parsea el XLSX en memoria, cruza contra la base
   con el alcance del actor y devuelve la vista previa o el archivo exportado sin guardar nada.
3. Configuración en una tabla propia de módulos frente a columnas en `instance_settings`: los
   ajustes ya viven en `instance_settings` con lectura y escritura auditadas; solo se necesitan
   dos valores (tipo de medio y umbral), así que se agregan dos columnas en `0042`.
4. Cruzar por todos los tipos de medio frente a solo el tipo configurado: un folio puede repetirse
   entre tipos y el resultado sería ambiguo; se configura un tipo activo a la vez y el folio se
   busca solo dentro de ese tipo.
5. Cruzar contra cualquier medio del tipo frente a solo asignaciones activas: el conteo operativo
   busca al responsable del medio; se limita a medios del tipo con asignación activa
   (`media_assignments.ended_at is null`), aplicando alcance de personal y de medios.
6. Parsear en el cliente frente a servidor (elegida servidor): el navegador no tiene el catálogo
   ni el alcance vigente; validar y calcular en el servidor reutiliza ExcelJS, los límites de
   archivo y los helpers de exportación existentes.
7. Exportaciones XLSX/ZIP propias frente a reutilizar los helpers existentes: se reutilizan
   `buildExportWorkbookMany`, filtros, estilos y `zipBuffers` para conservar apariencia, nombres
   y comportamiento de descarga.

---

## Decisión

- El módulo `media-usage` del servidor no agrega tablas: expone `GET /api/media-usage/options` y
  `GET /api/media-usage/template`, y `POST /api/media-usage/preview`, `/export` y `/export/zip`.
  La migración `0042` agrega a `instance_settings` las columnas `usage_media_type_id` (FK
  opcional a `media_types`, `on delete set null`) y `usage_threshold` (entero no nulo,
  predeterminado 10, check entre 0 y 10000).
- La configuración del tipo de medio activo y el umbral de bajo uso se edita con
  `catalogs.manage` en **Estructura → Ajustes → Conteo de uso** y se consulta con
  `catalogs.view`; los cambios se auditan como el resto de ajustes de instancia.
- El cruce exige `media.view` y `personnel.view`, aplica ambos alcances y solo considera medios
  del tipo configurado con asignación activa. Los folios se comparan sin distinguir mayúsculas;
  los desconocidos o fuera de alcance quedan como no encontrados sin revelar datos. Los folios
  repetidos en el archivo suman sus conteos y se informan como duplicados.
- Los niveles de uso son: sin uso (conteo 0), bajo (mayor a 0 y menor al umbral), moderado
  (mayor o igual al umbral y menor a 50) y alto (50 o más). El umbral puede sobrescribirse en la
  vista previa y aplica al conteo mostrado y a las exportaciones.
- El archivo debe ser `.xlsx` de hasta 2 MiB y 5000 filas; se procesa en memoria en cada
  petición y no se escribe archivo, fila ni historial. Los límites opcionales de fecha excluyen
  filas modificadas después del límite de creación/modificación y calculan los días de
  inactividad desde el último registro hasta el límite de inactividad.
- Las exportaciones reutilizan los helpers comunes: XLSX con hojas `Resumen`,
  `Directorio con conteo`, `Bajo uso` y `No encontrados`, con filtro opcional por unidad
  organizacional; ZIP con un libro por unidad con coincidencias y error 422 si no hay
  coincidencias.
- La web agrega el botón **Conteo de uso** en **Medios** solo con `media.view` +
  `personnel.view` y un modal de carga y resultados con plantilla, duplicados, no encontrados,
  ajuste de umbral, filtro de unidad y exportaciones, con estados de carga, vacío y error.

---

## Consecuencias

- No hay historial ni comparación entre cargas: cada vista previa, cambio de umbral o exportación
  reparsea el archivo y recalcula al momento. El archivo no queda almacenado en el servidor.
- Solo opera un tipo de medio configurado a la vez; si no hay tipo configurado o está inactivo,
  las operaciones de conteo responden `usage_not_configured` (422).
- Los límites de 2 MiB y 5000 filas cubren el uso previsto; archivos mayores requerirían
  multipart/streaming y otro límite de cuerpo.
- Los resultados reflejan el inventario y el alcance en el momento de la consulta y no crean ni
  modifican personas, medios, asignaciones, tiquets ni eventos de auditoría.
- Guardar los ajustes de tipo y umbral comparte el flujo y la auditoría de `instance_settings`;
  no requiere una capacidad nueva.

---

## Forma de revertir

Retirar `apps/server/src/media-usage`, `apps/web/src/features/media-usage`, el botón en **Medios**
y el registro de rutas en `app.ts`, y agregar una migración nueva que elimine
`usage_media_type_id`, `usage_threshold` y su restricción de `instance_settings` (con los campos
correspondientes en ajustes de servidor y web). No hay tablas ni datos históricos que conservar.

---

[Volver al índice de ADR](README.md)
